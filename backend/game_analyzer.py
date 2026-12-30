"""Full Chess.com-Style Game & PGN Analyzer powered by Stockfish 19 NNUE."""
from __future__ import annotations

import io
import math
from typing import Any, Dict, List, Optional
import chess
import chess.pgn

from .engine_service import PIECE_VAL, StockfishService, classify_move
from .i18n import localize_classification, norm_lang
from .move_insights import extract_move_insight
from .openings import detect_opening


def _interp(val: float, points: List[tuple[float, float]]) -> float:
    """Piecewise linear interpolation over sorted (x, y) control points."""
    if val <= points[0][0]:
        return points[0][1]
    if val >= points[-1][0]:
        return points[-1][1]
    for i in range(len(points) - 1):
        x0, y0 = points[i]
        x1, y1 = points[i + 1]
        if x0 <= val <= x1:
            t = (val - x0) / max(1e-9, x1 - x0)
            return y0 + t * (y1 - y0)
    return points[-1][1]


def _rating_tier(elo: int, lang: str = "ru") -> str:
    l = norm_lang(lang)
    tiers = [
        (700, {"ru": "Новичок", "en": "Beginner", "he": "מתחיל"}),
        (1050, {"ru": "Любитель", "en": "Casual Player", "he": "חובבן"}),
        (1400, {"ru": "Клубный уровень", "en": "Club Player", "he": "שחקן מועדון"}),
        (1750, {"ru": "Уверенный разрядник", "en": "Intermediate+", "he": "מתקדם"}),
        (2050, {"ru": "Сильный разрядник", "en": "Advanced", "he": "חזק מאוד"}),
        (2300, {"ru": "КМС", "en": "Candidate Master", "he": "מועמד לאמן"}),
        (2550, {"ru": "Мастер", "en": "Master Level", "he": "רמת אמן"}),
        (9999, {"ru": "Гроссмейстер", "en": "Grandmaster", "he": "רב-אמן"}),
    ]
    for upper, labels in tiers:
        if elo < upper:
            return labels[l]
    return tiers[-1][1][l]


def _compute_caps2_accuracy(move_items: List[Dict[str, float]]) -> float:
    """
    Calibrated Chess.com CAPS2-style aggregate game accuracy:
    Uses a gentler weighted/harmonic blend (0.68 / 0.32, floor 10.0) so a single
    suboptimal move in a short game does not unfairly tank accuracy below 90%.
    """
    if not move_items:
        return 0.0
    w_sum = 0.0
    val_sum = 0.0
    harm_denom = 0.0
    for item in move_items:
        a = max(10.0, min(100.0, float(item["acc"])))
        wl = float(item.get("win_loss", 0.0))
        w = 1.0 + min(1.8, wl / 12.0)
        w_sum += w
        val_sum += a * w
        harm_denom += 1.0 / a
    w_mean = val_sum / max(1e-6, w_sum)
    h_mean = len(move_items) / max(1e-6, harm_denom)
    return round(max(5.0, min(99.5, 0.68 * w_mean + 0.32 * h_mean)), 1)


def _estimate_game_elo(
    accuracy: float,
    acpl: float,
    counts: Dict[str, int],
    non_book_moves: int,
    sharp_solved: int = 0,
    sharp_total: int = 0,
    result_for_side: float = 0.5,  # 1.0 win, 0.5 draw, 0.0 loss
    both_rated_anchor_elo: Optional[int] = None,
) -> int:
    """
    Calibrated Game Rating (100..2900 ELO):
    Combines expected-points accuracy curve + capped ACPL curve, normalized error rates,
    tactical complexity solved, short-game confidence damping, outcome adjustment, and
    dual-rated PGN anchor (only when BOTH players have real PGN ratings).
    """
    acc_pts = [
        (30.0, 150.0), (45.0, 350.0), (55.0, 550.0), (65.0, 800.0),
        (75.0, 1150.0), (82.0, 1450.0), (88.0, 1800.0), (93.0, 2150.0),
        (97.0, 2550.0), (99.5, 2850.0),
    ]
    acpl_pts = [
        (0.0, 2750.0), (12.0, 2550.0), (25.0, 2200.0), (45.0, 1800.0),
        (70.0, 1450.0), (105.0, 1100.0), (155.0, 750.0), (225.0, 450.0),
        (350.0, 200.0),
    ]
    acc_elo = _interp(max(20.0, min(99.5, accuracy)), acc_pts)
    acpl_elo = _interp(max(0.0, min(400.0, acpl)), acpl_pts)
    base = 0.65 * acc_elo + 0.35 * acpl_elo

    rate = 20.0 / max(10, non_book_moves)
    blunders = counts.get("blunder", 0)
    mistakes = counts.get("mistake", 0)
    misses = counts.get("miss", 0)
    inacc = counts.get("inaccuracy", 0)
    greats = counts.get("great", 0)
    brilliants = counts.get("brilliant", 0)

    penalty = (blunders * 145 + mistakes * 60 + misses * 50 + inacc * 16) * min(1.25, rate)
    avg_sharpness = (sharp_solved / sharp_total) if sharp_total > 0 else 0.0
    bonus = min(220.0, brilliants * 115 + greats * 55 + avg_sharpness * 100.0)

    perf = base - penalty + bonus

    # Short-game confidence damping: avoid extreme GM ratings on 6-move wins
    if non_book_moves < 12 and perf > 1650.0:
        damp = 0.55 + 0.45 * (non_book_moves / 12.0)
        perf = 1650.0 + (perf - 1650.0) * damp

    outcome_adj = 85.0 if result_for_side == 1.0 else (-85.0 if result_for_side == 0.0 else 0.0)
    perf += outcome_adj

    # Only blend anchor when BOTH players have real PGN ratings
    if both_rated_anchor_elo is not None and both_rated_anchor_elo > 0:
        perf = 0.78 * perf + 0.22 * both_rated_anchor_elo

    clamped = max(100.0, min(2900.0, perf))
    return int(round(clamped / 50.0) * 50)


def _eval_cp_for_loss(ev: Dict[str, Any]) -> int:
    if ev.get("mate") is not None:
        return 10000 if ev["mate"] > 0 else -10000
    return int(ev.get("cp") or 0)


def _non_king_material(board: chess.Board) -> int:
    total = 0
    for pt, val in PIECE_VAL.items():
        if pt == chess.KING:
            continue
        total += (len(board.pieces(pt, chess.WHITE)) + len(board.pieces(pt, chess.BLACK))) * val
    return total


def _detect_phase(board: chess.Board, ply: int) -> str:
    mat = _non_king_material(board)
    total_pieces = len(board.piece_map())
    if mat <= 24 or total_pieces <= 12:
        return "endgame"
    both_queens = bool(board.pieces(chess.QUEEN, chess.WHITE)) and bool(board.pieces(chess.QUEEN, chess.BLACK))
    if ply <= 20 and mat >= 58 and (both_queens or ply <= 14):
        return "opening"
    return "middlegame"


def _phase_grade(acc: Optional[float]) -> str:
    if acc is None:
        return "none"
    if acc >= 90.0:
        return "star"
    if acc >= 78.0:
        return "check"
    if acc >= 62.0:
        return "inacc"
    if acc >= 45.0:
        return "mistake"
    return "blunder"


def analyze_moves_uci(
    engine_service: StockfishService,
    moves_uci: List[str],
    initial_fen: str = chess.STARTING_FEN,
    depth: int = 12,
    lang: str = "ru",
    white_elo_hint: Optional[int] = None,
    black_elo_hint: Optional[int] = None,
    result_str: str = "*",
) -> Dict[str, Any]:
    """
    Analyze a complete game move-by-move with Stockfish, returning:
    - Full per-ply timeline with board-aware human move insights
    - White & Black accuracy %, ACPL, estimated rating, tier, phase grades, move breakdown
    - Overall game_rating (combined ELO + tier + avg accuracy)
    - Key critical moments (strictly brilliant/blunder/miss/mistake/great)
    - Detected opening name & ECO
    """
    l = norm_lang(lang)
    board = chess.Board(initial_fen)
    valid_moves: List[chess.Move] = []
    for uci in moves_uci:
        try:
            mv = chess.Move.from_uci(uci)
            if mv in board.legal_moves:
                valid_moves.append(mv)
                board.push(mv)
            else:
                break
        except ValueError:
            break

    # Reset and evaluate position by position (reusing eval[i+1] as next move's before_eval!)
    board = chess.Board(initial_fen)
    cur_eval = engine_service.analyze_position(
        board, depth=depth, time_limit=0.14, multipv=3, include_null_threat=False
    )

    init_comment = (
        "Starting position." if l == "en"
        else ("עמדת הפתיחה של המשחק." if l == "he" else "Начальная позиция партии.")
    )
    timeline: List[Dict[str, Any]] = [
        {
            "ply": 0,
            "san": None,
            "uci": None,
            "from": None,
            "to": None,
            "fen": board.fen(),
            "side": None,
            "phase": "opening",
            "eval": {
                "cp": cur_eval["cp"],
                "mate": cur_eval["mate"],
                "eval_text": cur_eval["eval_text"],
                "win_percent": cur_eval["win_percent"],
            },
            "best_move_uci": cur_eval.get("best_move_uci"),
            "best_move_san": cur_eval.get("best_move_san"),
            "classification": None,
            "cp_loss": 0,
            "comment": init_comment,
            "tip": "",
            "insight": {"voice_bucket": "book", "fact_text": init_comment, "tip_text": ""},
        }
    ]

    empty_counts = lambda: {
        "brilliant": 0, "great": 0, "best": 0, "excellent": 0, "good": 0,
        "book": 0, "inaccuracy": 0, "mistake": 0, "miss": 0, "blunder": 0,
    }
    counts = {"white": empty_counts(), "black": empty_counts()}
    accs: Dict[str, List[Dict[str, float]]] = {"white": [], "black": []}
    acpl_samples: Dict[str, List[int]] = {"white": [], "black": []}
    sharp_stats = {"white": [0, 0], "black": [0, 0]}  # [solved, total]
    phase_accs: Dict[str, Dict[str, List[Dict[str, float]]]] = {
        "white": {"opening": [], "middlegame": [], "endgame": []},
        "black": {"opening": [], "middlegame": [], "endgame": []},
    }
    non_book_count = {"white": 0, "black": 0}
    critical_moments: List[Dict[str, Any]] = []
    played_uci_prefix: List[str] = []

    for idx, mv in enumerate(valid_moves):
        ply = idx + 1
        mover_color = board.turn
        side_str = "white" if mover_color == chess.WHITE else "black"
        board_before = board.copy()
        phase = _detect_phase(board_before, ply)
        before_eval = cur_eval
        best_before_uci = before_eval.get("best_move_uci")
        best_before_san = before_eval.get("best_move_san")
        lines_before = before_eval.get("lines") or []
        second_win = lines_before[1]["win_percent"] if len(lines_before) >= 2 else None

        # Lookup same-depth MultiPV score for the played move (dampens horizon jitter)
        same_depth_win_pct: Optional[float] = None
        for ln in lines_before:
            if ln.get("uci") == mv.uci():
                same_depth_win_pct = ln.get("win_percent")
                break

        legal_cnt = board_before.legal_moves.count()

        san = board.san(mv)
        board.push(mv)
        played_uci_prefix.append(mv.uci())
        op_now = detect_opening(played_uci_prefix)

        after_eval = engine_service.analyze_position(
            board, depth=depth, time_limit=0.14, multipv=3, include_null_threat=False
        )

        # Compute centipawn loss from mover's perspective
        cp_before = _eval_cp_for_loss(before_eval)
        cp_after = _eval_cp_for_loss(after_eval)
        if mover_color == chess.WHITE:
            cp_loss = max(0, cp_before - cp_after)
            after_win_mover = after_eval["win_percent"]
            before_win_mover = before_eval["win_percent"]
        else:
            cp_loss = max(0, cp_after - cp_before)
            after_win_mover = 100.0 - after_eval["win_percent"]
            before_win_mover = 100.0 - before_eval["win_percent"]

        cls = classify_move(
            board_before=board_before,
            move=mv,
            board_after=board,
            before_win_pct=before_eval["win_percent"],
            after_win_pct=after_eval["win_percent"],
            mover_color=mover_color,
            best_uci=best_before_uci,
            second_best_win_pct=second_win,
            in_book=op_now.get("in_book", False) and ply <= 14,
            opponent_capture_still_winning=after_win_mover >= 55.0,
            cp_loss=cp_loss,
            before_mate=before_eval.get("mate"),
            after_mate=after_eval.get("mate"),
            same_depth_win_pct=same_depth_win_pct,
        )
        cls = localize_classification(cls, l)
        cls_key = cls["key"]

        counts[side_str][cls_key] = counts[side_str].get(cls_key, 0) + 1
        item = {"acc": cls["accuracy"], "win_loss": cls.get("win_loss", 0.0)}
        accs[side_str].append(item)
        phase_accs[side_str][phase].append(item)

        if cls_key != "book":
            non_book_count[side_str] += 1
        if legal_cnt >= 2 and cls_key != "book":
            acpl_samples[side_str].append(min(500, cp_loss))

        # Track tactical complexity solved (sharp positions where #1 beats #2 by >= 10%)
        if second_win is not None and legal_cnt >= 3 and cls_key != "book":
            second_mover = second_win if mover_color == chess.WHITE else (100.0 - second_win)
            if (before_win_mover - second_mover) >= 10.0:
                sharp_stats[side_str][1] += 1
                if cls_key in ("brilliant", "great", "best", "excellent"):
                    sharp_stats[side_str][0] += 1

        is_error_cls = cls_key in ("inaccuracy", "mistake", "miss", "blunder")
        refutation_uci = after_eval.get("best_move_uci") if is_error_cls else None
        refutation_san = after_eval.get("best_move_san") if is_error_cls else None

        insight = extract_move_insight(
            board_before=board_before,
            played_move=mv,
            board_after=board,
            played_san=san,
            best_uci=best_before_uci,
            best_san=best_before_san,
            refutation_uci=refutation_uci,
            refutation_san=refutation_san,
            cls=cls,
            cp_loss=cp_loss,
            before_eval=before_eval,
            after_eval=after_eval,
            opening_info=op_now,
            lang=l,
        )

        entry = {
            "ply": ply,
            "move_number": (ply + 1) // 2,
            "san": san,
            "uci": mv.uci(),
            "from": chess.square_name(mv.from_square),
            "to": chess.square_name(mv.to_square),
            "fen_before": board_before.fen(),
            "fen": board.fen(),
            "side": side_str,
            "phase": phase,
            "eval": {
                "cp": after_eval["cp"],
                "mate": after_eval["mate"],
                "eval_text": after_eval["eval_text"],
                "win_percent": after_eval["win_percent"],
            },
            "best_move_before_uci": best_before_uci,
            "best_move_before_san": best_before_san,
            "refutation_uci": refutation_uci,
            "refutation_san": refutation_san,
            "classification": cls,
            "cp_loss": cp_loss,
            "comment": insight["fact_text"],
            "tip": insight["tip_text"],
            "insight": insight,
        }
        timeline.append(entry)

        if cls_key in ("brilliant", "blunder", "miss", "mistake", "great"):
            critical_moments.append({
                "ply": ply,
                "move_number": (ply + 1) // 2,
                "side": side_str,
                "san": san,
                "classification": cls,
                "cp_loss": cp_loss,
                "win_loss": cls.get("win_loss", 0.0),
                "best_san": best_before_san,
                "comment": insight["fact_text"],
                "insight": insight,
            })

        cur_eval = after_eval

    w_acc = _compute_caps2_accuracy(accs["white"])
    b_acc = _compute_caps2_accuracy(accs["black"])
    w_acpl = round(sum(acpl_samples["white"]) / len(acpl_samples["white"]), 1) if acpl_samples["white"] else 0.0
    b_acpl = round(sum(acpl_samples["black"]) / len(acpl_samples["black"]), 1) if acpl_samples["black"] else 0.0
    final_op = detect_opening(played_uci_prefix)

    # Determine outcome for ELO calibration
    w_res, b_res = 0.5, 0.5
    if result_str == "1-0":
        w_res, b_res = 1.0, 0.0
    elif result_str == "0-1":
        w_res, b_res = 0.0, 1.0
    elif board.is_checkmate():
        if board.turn == chess.BLACK:
            w_res, b_res = 1.0, 0.0
        else:
            w_res, b_res = 0.0, 1.0

    # Anchor ONLY when BOTH players have real PGN ratings!
    both_anchor = (
        int((white_elo_hint + black_elo_hint) / 2)
        if (white_elo_hint and black_elo_hint and white_elo_hint > 0 and black_elo_hint > 0)
        else None
    )

    w_elo = (
        _estimate_game_elo(
            w_acc, w_acpl, counts["white"], non_book_count["white"],
            sharp_stats["white"][0], sharp_stats["white"][1], w_res, both_anchor,
        )
        if accs["white"]
        else None
    )
    b_elo = (
        _estimate_game_elo(
            b_acc, b_acpl, counts["black"], non_book_count["black"],
            sharp_stats["black"][0], sharp_stats["black"][1], b_res, both_anchor,
        )
        if accs["black"]
        else None
    )

    valid_elos = [e for e in (w_elo, b_elo) if e is not None]
    overall_elo = int(round((sum(valid_elos) / len(valid_elos)) / 50.0) * 50) if valid_elos else 1000

    # Per-phase grades for White and Black
    phases_out: Dict[str, Dict[str, Any]] = {}
    for ph in ("opening", "middlegame", "endgame"):
        wa = _compute_caps2_accuracy(phase_accs["white"][ph]) if phase_accs["white"][ph] else None
        ba = _compute_caps2_accuracy(phase_accs["black"][ph]) if phase_accs["black"][ph] else None
        phases_out[ph] = {
            "white_accuracy": wa,
            "black_accuracy": ba,
            "white_grade": _phase_grade(wa),
            "black_grade": _phase_grade(ba),
            "moves_white": len(phase_accs["white"][ph]),
            "moves_black": len(phase_accs["black"][ph]),
        }

    # Sort critical moments strictly by severity, cap top 8
    severity_order = {"brilliant": 0, "blunder": 1, "miss": 2, "mistake": 3, "great": 4}
    critical_moments.sort(
        key=lambda m: (
            severity_order.get(m["classification"]["key"], 9),
            -float(m.get("win_loss", 0.0)),
            -int(m.get("cp_loss", 0)),
        )
    )

    return {
        "total_plies": len(valid_moves),
        "opening": {
            "eco": final_op.get("eco", "A00"),
            "name": final_op.get("name", "Партия"),
        },
        "game_rating": {
            "elo": overall_elo,
            "tier": _rating_tier(overall_elo, l),
            "avg_accuracy": round((w_acc + b_acc) / 2.0, 1) if (accs["white"] and accs["black"]) else max(w_acc, b_acc),
            "white_acpl": w_acpl,
            "black_acpl": b_acpl,
        },
        "phases": phases_out,
        "white": {
            "accuracy": w_acc,
            "estimated_elo": w_elo,
            "actual_elo": white_elo_hint,
            "rating_delta": (w_elo - white_elo_hint) if (w_elo is not None and white_elo_hint) else None,
            "tier": _rating_tier(w_elo, l) if w_elo is not None else "",
            "acpl": w_acpl,
            "counts": counts["white"],
        },
        "black": {
            "accuracy": b_acc,
            "estimated_elo": b_elo,
            "actual_elo": black_elo_hint,
            "rating_delta": (b_elo - black_elo_hint) if (b_elo is not None and black_elo_hint) else None,
            "tier": _rating_tier(b_elo, l) if b_elo is not None else "",
            "acpl": b_acpl,
            "counts": counts["black"],
        },
        "critical_moments": critical_moments[:8],
        "timeline": timeline,
    }


def parse_pgn_to_uci(pgn_text: str) -> Dict[str, Any]:
    """Parse pasted PGN (from Chess.com / Lichess / SAN text) into UCI move list + headers."""
    text = (pgn_text or "").strip()
    if not text:
        raise ValueError("Пустой PGN")

    game = chess.pgn.read_game(io.StringIO(text))
    if game is None:
        raise ValueError("Не удалось распознать формат PGN")

    initial_fen = game.headers.get("FEN", chess.STARTING_FEN)
    moves_uci = [mv.uci() for mv in game.mainline_moves()]
    if not moves_uci:
        raise ValueError("В PGN не найдено ходов")

    return {
        "initial_fen": initial_fen,
        "moves_uci": moves_uci,
        "headers": {
            "white": game.headers.get("White", "Белые"),
            "black": game.headers.get("Black", "Чёрные"),
            "white_elo": game.headers.get("WhiteElo", ""),
            "black_elo": game.headers.get("BlackElo", ""),
            "result": game.headers.get("Result", "*"),
        },
    }


def parse_multi_pgn(pgn_text: str, max_games: int = 100) -> List[Dict[str, Any]]:
    """
    Parse a multi-game PGN file (e.g. Chess.com archive export .pgn / .txt)
    into a clean list of game summaries + raw move lists ready for 1-click Stockfish analysis!
    """
    text = (pgn_text or "").strip()
    if not text:
        return []

    stream = io.StringIO(text)
    games: List[Dict[str, Any]] = []

    while len(games) < max_games:
        game = chess.pgn.read_game(stream)
        if game is None:
            break
        moves_uci = [mv.uci() for mv in game.mainline_moves()]
        if not moves_uci:
            continue

        h = game.headers
        op = detect_opening(moves_uci)
        games.append({
            "index": len(games),
            "white": h.get("White", "Белые"),
            "black": h.get("Black", "Чёрные"),
            "white_elo": h.get("WhiteElo", ""),
            "black_elo": h.get("BlackElo", ""),
            "result": h.get("Result", "*"),
            "date": h.get("Date", h.get("UTCDate", "")),
            "time_control": h.get("TimeControl", ""),
            "opening": op.get("name", h.get("ECO", "Партия")),
            "eco": op.get("eco", h.get("ECO", "")),
            "plies": len(moves_uci),
            "initial_fen": h.get("FEN", chess.STARTING_FEN),
            "moves_uci": moves_uci,
        })

    return games
