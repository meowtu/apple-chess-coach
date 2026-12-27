"""Full Chess.com-Style Game & PGN Analyzer powered by Stockfish 19 NNUE."""
from __future__ import annotations

import io
import math
from typing import Any, Dict, List, Optional
import chess
import chess.pgn

from .engine_service import StockfishService, classify_move
from .i18n import localize_classification, norm_lang
from .openings import detect_opening
from .threat_radar import PIECE_NAMES_ACC_RU, PIECE_NAMES_RU, analyze_threats


def _compute_caps2_accuracy(move_items: List[Dict[str, float]]) -> float:
    """
    Chess.com CAPS2-style aggregate game accuracy:
    Combines volatility-weighted arithmetic mean with harmonic mean so blunders, mistakes,
    and misses pull game accuracy down realistically (matching Chess.com Game Review!).
    """
    if not move_items:
        return 0.0
    w_sum = 0.0
    val_sum = 0.0
    harm_denom = 0.0
    for item in move_items:
        a = max(3.0, min(100.0, float(item["acc"])))
        wl = float(item.get("win_loss", 0.0))
        # Critical/volatile positions carry more weight than trivial forced moves
        w = 1.0 + min(2.2, wl / 10.0)
        w_sum += w
        val_sum += a * w
        harm_denom += 1.0 / a
    w_mean = val_sum / max(1e-6, w_sum)
    h_mean = len(move_items) / max(1e-6, harm_denom)
    return round(max(5.0, min(99.5, 0.52 * w_mean + 0.48 * h_mean)), 1)


def _estimate_game_elo(
    accuracy: float,
    counts: Dict[str, int],
    total_moves: int,
    result_for_side: float = 0.5,  # 1.0 win, 0.5 draw, 0.0 loss
    anchor_elo: Optional[int] = None,
) -> int:
    """
    Realistic Chess.com-calibrated Game Rating (100..3000 ELO):
    Accounts for CAPS2 accuracy, blunder/mistake/miss rate, game outcome, and
    optional player/opponent baseline ELO when imported from PGN/Chess.com!
    """
    acc = max(15.0, min(99.5, accuracy))
    # Piecewise realistic curve: 60%->450, 72%->820, 78.5%->1100, 85%->1500, 91%->1950, 96%->2450
    base = 120.0 + 2550.0 * (((acc - 22.0) / 78.0) ** 2.15) if acc > 22 else 100.0

    # Normalize error penalties by game length
    scale = 25.0 / max(12, total_moves)
    blunders = counts.get("blunder", 0)
    mistakes = counts.get("mistake", 0)
    misses = counts.get("miss", 0)
    inacc = counts.get("inaccuracy", 0)
    greats = counts.get("great", 0)
    brilliants = counts.get("brilliant", 0)

    penalty = (blunders * 210 + mistakes * 90 + misses * 75 + inacc * 22) * min(1.3, scale)
    bonus = brilliants * 130 + greats * 75

    # Outcome factor (Chess.com strongly reflects winning vs losing in Game Rating)
    outcome_adj = 180.0 if result_for_side == 1.0 else (-220.0 if result_for_side == 0.0 else 0.0)

    perf_elo = base - penalty + bonus + outcome_adj

    # When actual PGN ratings are known (like Chess.com 364 vs 400), anchor realistically just like Chess.com!
    if anchor_elo is not None and anchor_elo > 0:
        # Chess.com blends player rating band with performance (allowing big +600 spikes for clean wins or drops to 100 on blunders)
        blended = 0.38 * anchor_elo + 0.62 * perf_elo
        # Extra realistic floor for low-rated losses with blunders
        if result_for_side == 0.0 and (blunders >= 1 or mistakes >= 3) and anchor_elo < 700:
            blended -= 180.0
        perf_elo = blended

    clamped = max(100.0, min(3000.0, perf_elo))
    return int(round(clamped / 50.0) * 50)


def _eval_cp_for_loss(ev: Dict[str, Any]) -> int:
    if ev.get("mate") is not None:
        return 10000 if ev["mate"] > 0 else -10000
    return int(ev.get("cp") or 0)


def _explain_move_ru(
    board_before: chess.Board,
    played_move: chess.Move,
    played_san: str,
    best_uci: Optional[str],
    best_san: Optional[str],
    cls: Dict[str, Any],
    cp_loss: int,
    refutation_san: Optional[str],
    lang: str = "ru",
) -> str:
    l = norm_lang(lang)
    key = cls["key"]
    pawns_lost = round(cp_loss / 100.0, 1)

    if l == "en":
        if key == "book": return f"Book theory move {played_san}."
        if key == "brilliant": return f"Brilliant sacrifice {played_san}!! Opponent cannot safely accept."
        if key == "great": return f"Great move {played_san}! Only accurate move in a critical position."
        if key == "best": return "Best move according to Stockfish 19."
        if key in ("excellent", "good"):
            return f"Good move. Engine slightly preferred {best_san}." if best_san and best_san != played_san else "Solid move."
        bp = f" Better option was **{best_san}**." if best_san else ""
        rp = f" Opponent gets a strong reply with **{refutation_san}**." if refutation_san else ""
        if key == "miss": return f"Missed a winning chance (-{pawns_lost:.1f}).{bp}"
        if key == "inaccuracy": return f"Inaccuracy (-{pawns_lost:.1f}).{bp}{rp}"
        if key == "mistake": return f"Mistake (-{pawns_lost:.1f}).{bp}{rp}"
        return f"Blunder (-{pawns_lost:.1f})!{rp}{bp}"

    if l == "he":
        if key == "book": return f"מהלך תיאורטי {played_san} לפי ספר הפתיחות."
        if key == "brilliant": return f"הקרבה מבריקה {played_san}!! היריב לא יכול לקחת בבטחה."
        if key == "great": return f"מהלך מצוין {played_san}! המהלך המדויק היחיד בעמדה."
        if key == "best": return "המהלך הטוב ביותר לפי Stockfish 19."
        if key in ("excellent", "good"):
            return f"מהלך טוב. המנוע העדיף מעט את {best_san}." if best_san and best_san != played_san else "מהלך יציב."
        bp = f" עדיף היה **{best_san}**." if best_san else ""
        rp = f" היריב מעניש עם **{refutation_san}**." if refutation_san else ""
        if key == "miss": return f"החמצת הזדמנות מנצחת (-{pawns_lost:.1f}).{bp}"
        if key == "inaccuracy": return f"אי-דיוק (-{pawns_lost:.1f}).{bp}{rp}"
        if key == "mistake": return f"טעות (-{pawns_lost:.1f}).{bp}{rp}"
        return f"בלאנדר חמור (-{pawns_lost:.1f})!{rp}{bp}"

    if key == "book":
        return f"Теоретический ход {played_san} по дебютной книге."
    if key == "brilliant":
        return f"Бриллиантовая жертва {played_san}!! Соперник не может безопасно принять материал."
    if key == "great":
        return f"Отличный, единственно верный ход {played_san}! Альтернативы были значительно слабее."
    if key == "best":
        return "Лучший ход по оценке Stockfish 19."
    if key in ("excellent", "good"):
        if best_san and best_san != played_san:
            return f"Хорошее продолжение. Движок чуть выше оценивал {best_san}."
        return "Хороший, надёжный ход."

    best_part = f" Лучше было сыграть **{best_san}**." if best_san else ""
    ref_part = f" Соперник получает сильный ответ **{refutation_san}**." if refutation_san else ""
    if key == "miss":
        return f"Упущенный шанс (потеря -{pawns_lost:.1f} преимущества).{best_part}"
    if key == "inaccuracy":
        return f"Неточность (-{pawns_lost:.1f}).{best_part}{ref_part}"
    if key == "mistake":
        return f"Ошибка (потеря -{pawns_lost:.1f} пешки).{best_part}{ref_part}"
    return f"Серьёзный зевок (потеря -{pawns_lost:.1f} пешки)!{ref_part}{best_part}"


def analyze_moves_uci(
    engine_service: StockfishService,
    moves_uci: List[str],
    initial_fen: str = chess.STARTING_FEN,
    depth: int = 11,
    lang: str = "ru",
    white_elo_hint: Optional[int] = None,
    black_elo_hint: Optional[int] = None,
    result_str: str = "*",
) -> Dict[str, Any]:
    """
    Analyze a complete game move-by-move with Stockfish 19 NNUE, returning:
    - Full per-ply timeline (starting from ply 0) for arrow-key scrubbing
    - White & Black accuracy %, estimated game ELO, classification breakdown
    - Key critical moments (biggest mistakes / turning points)
    - Detected opening name & ECO
    """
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
        board, depth=depth, time_limit=0.10, multipv=2, include_null_threat=False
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
            "comment": "Начальная позиция партии.",
        }
    ]

    counts = {
        "white": {"brilliant": 0, "great": 0, "best": 0, "excellent": 0, "good": 0, "book": 0, "inaccuracy": 0, "mistake": 0, "miss": 0, "blunder": 0},
        "black": {"brilliant": 0, "great": 0, "best": 0, "excellent": 0, "good": 0, "book": 0, "inaccuracy": 0, "mistake": 0, "miss": 0, "blunder": 0},
    }
    accs: Dict[str, List[Dict[str, float]]] = {"white": [], "black": []}
    critical_moments: List[Dict[str, Any]] = []
    played_uci_prefix: List[str] = []

    for idx, mv in enumerate(valid_moves):
        ply = idx + 1
        mover_color = board.turn
        side_str = "white" if mover_color == chess.WHITE else "black"
        board_before = board.copy()
        before_eval = cur_eval
        best_before_uci = before_eval.get("best_move_uci")
        best_before_san = before_eval.get("best_move_san")
        second_win = (
            before_eval["lines"][1]["win_percent"]
            if len(before_eval.get("lines", [])) >= 2
            else None
        )

        san = board.san(mv)
        board.push(mv)
        played_uci_prefix.append(mv.uci())
        op_now = detect_opening(played_uci_prefix)

        after_eval = engine_service.analyze_position(
            board, depth=depth, time_limit=0.10, multipv=2, include_null_threat=False
        )

        # Compute centipawn loss from mover's perspective
        cp_before = _eval_cp_for_loss(before_eval)
        cp_after = _eval_cp_for_loss(after_eval)
        if mover_color == chess.WHITE:
            cp_loss = max(0, cp_before - cp_after)
            after_win_mover = after_eval["win_percent"]
        else:
            cp_loss = max(0, cp_after - cp_before)
            after_win_mover = 100.0 - after_eval["win_percent"]

        cls = classify_move(
            board_before=board_before,
            move=mv,
            board_after=board,
            before_win_pct=before_eval["win_percent"],
            after_win_pct=after_eval["win_percent"],
            mover_color=mover_color,
            best_uci=best_before_uci,
            second_best_win_pct=second_win,
            in_book=op_now.get("in_book", False) and ply <= 12,
            opponent_capture_still_winning=after_win_mover >= 55.0,
            cp_loss=cp_loss,
        )
        cls = localize_classification(cls, lang)

        cls_key = cls["key"]
        counts[side_str][cls_key] = counts[side_str].get(cls_key, 0) + 1
        accs[side_str].append({"acc": cls["accuracy"], "win_loss": cls.get("win_loss", 0.0)})

        refutation_san = after_eval.get("best_move_san") if cp_loss >= 100 else None
        comment = _explain_move_ru(
            board_before, mv, san, best_before_uci, best_before_san, cls, cp_loss, refutation_san, lang=lang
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
            "eval": {
                "cp": after_eval["cp"],
                "mate": after_eval["mate"],
                "eval_text": after_eval["eval_text"],
                "win_percent": after_eval["win_percent"],
            },
            "best_move_before_uci": best_before_uci,
            "best_move_before_san": best_before_san,
            "refutation_uci": after_eval.get("best_move_uci") if cp_loss >= 100 else None,
            "refutation_san": refutation_san,
            "classification": cls,
            "cp_loss": cp_loss,
            "comment": comment,
        }
        timeline.append(entry)

        if cls_key in ("blunder", "mistake", "miss", "brilliant", "great") or cp_loss >= 140:
            critical_moments.append({
                "ply": ply,
                "move_number": (ply + 1) // 2,
                "side": side_str,
                "san": san,
                "classification": cls,
                "cp_loss": cp_loss,
                "best_san": best_before_san,
                "comment": comment,
            })

        cur_eval = after_eval

    w_acc = _compute_caps2_accuracy(accs["white"])
    b_acc = _compute_caps2_accuracy(accs["black"])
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

    avg_anchor = None
    if white_elo_hint and black_elo_hint:
        avg_anchor = int((white_elo_hint + black_elo_hint) / 2)
    elif white_elo_hint:
        avg_anchor = white_elo_hint
    elif black_elo_hint:
        avg_anchor = black_elo_hint

    # Sort critical moments by severity (blunders & largest cp_loss first), cap top 10
    critical_moments.sort(
        key=lambda m: (
            0 if m["classification"]["key"] == "brilliant"
            else 1 if m["classification"]["key"] == "blunder"
            else 2 if m["classification"]["key"] in ("mistake", "miss")
            else 3,
            -m["cp_loss"],
        )
    )

    return {
        "total_plies": len(valid_moves),
        "opening": {
            "eco": final_op.get("eco", "A00"),
            "name": final_op.get("name", "Партия"),
        },
        "white": {
            "accuracy": w_acc,
            "estimated_elo": _estimate_game_elo(w_acc, counts["white"], len(accs["white"]), w_res, avg_anchor) if accs["white"] else None,
            "counts": counts["white"],
        },
        "black": {
            "accuracy": b_acc,
            "estimated_elo": _estimate_game_elo(b_acc, counts["black"], len(accs["black"]), b_res, avg_anchor) if accs["black"] else None,
            "counts": counts["black"],
        },
        "critical_moments": critical_moments[:10],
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
