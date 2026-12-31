"""Full Chess.com-Style Game & PGN Analyzer powered by Stockfish 19 NNUE."""
from __future__ import annotations

import io
import math
from typing import Any, Dict, List, Optional
import chess
import chess.pgn

from .engine_service import PIECE_VAL, StockfishService, _static_exchange_gain, classify_move, is_genuine_sacrifice
from .i18n import localize_classification, norm_lang
from .move_insights import extract_move_insight
from .openings import detect_opening
from .rating_model import (
    clamped_cp_white,
    compute_calibrated_caps2,
    predict_game_elo,
)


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


def _compute_see_self_hang(
    board_before: chess.Board,
    mv: chess.Move,
    board_after: chess.Board,
    mover_color: chess.Color,
    moved_val: int,
    captured_val: int,
) -> int:
    if board_after.is_game_over() or moved_val < 2:
        return 0
    enemy = not mover_color
    see_self_hang = max(0, _static_exchange_gain(board_after, mv.to_square, enemy) - captured_val)
    b_prev_enemy = board_before.copy()
    b_prev_enemy.turn = enemy
    b_prev_enemy.ep_square = None
    prev_valid = b_prev_enemy.is_valid()
    for sq in chess.SQUARES:
        if sq == mv.to_square:
            continue
        p = board_after.piece_at(sq)
        if not p or p.color != mover_color or PIECE_VAL.get(p.piece_type, 0) < 3:
            continue
        g_after = _static_exchange_gain(board_after, sq, enemy)
        if g_after - captured_val >= 2:
            g_before = _static_exchange_gain(b_prev_enemy, sq, enemy) if prev_valid else 0
            if g_after > g_before:
                see_self_hang = max(see_self_hang, g_after - captured_val)
    return int(see_self_hang)


def _build_game_summary(
    opening_name: str,
    timeline: List[Dict[str, Any]],
    critical_moments: List[Dict[str, Any]],
    w_acc: float,
    b_acc: float,
    w_elo: Optional[int],
    b_elo: Optional[int],
    result_str: str,
    lang: str,
) -> str:
    l = norm_lang(lang)
    # Find first ply where balance decisively broke (win% away from 50 by >= 18)
    break_ply: Optional[int] = None
    for st in timeline[1:]:
        wp = float(st["eval"]["win_percent"])
        if abs(wp - 50.0) >= 18.0:
            break_ply = st["move_number"]
            break

    top_cm = None
    for cm in critical_moments:
        if cm["classification"]["key"] in ("blunder", "brilliant", "miss", "mistake"):
            top_cm = cm
            break

    if l == "en":
        parts = [f"Opening: **{opening_name}**."]
        if break_ply:
            parts.append(f"The balance tipped around move {break_ply}.")
        else:
            parts.append("The game stayed relatively balanced throughout.")
        if top_cm:
            parts.append(
                f"Key turning point: **{top_cm['move_number']}. {top_cm['san']}** ({top_cm['classification']['label']})."
            )
        if result_str == "1-0":
            parts.append(f"White converted ({w_acc}% vs {b_acc}%).")
        elif result_str == "0-1":
            parts.append(f"Black prevailed ({b_acc}% vs {w_acc}%).")
        else:
            parts.append(f"Accuracy: White {w_acc}% / Black {b_acc}%.")
        return " ".join(parts)

    if l == "he":
        parts = [f"פתיחה: **{opening_name}**."]
        if break_ply:
            parts.append(f"האיזון הופר סביב מסע {break_ply}.")
        else:
            parts.append("המשחק נשאר שקול יחסית לאורך הדרך.")
        if top_cm:
            parts.append(
                f"נקודת מפנה: **{top_cm['move_number']}. {top_cm['san']}** ({top_cm['classification']['label']})."
            )
        parts.append(f"דיוק: לבן {w_acc}% מול שחור {b_acc}%.")
        return " ".join(parts)

    parts = [f"Дебют: **{opening_name}**."]
    if break_ply:
        parts.append(f"Равновесие нарушилось примерно к {break_ply}-му ходу.")
    else:
        parts.append("Позиция долго держалась в напряжённом равновесии.")
    if top_cm:
        parts.append(
            f"Переломный момент: **{top_cm['move_number']}. {top_cm['san']}** ({top_cm['classification']['label']})."
        )
    if result_str == "1-0":
        parts.append(f"Белые довели перевес ({w_acc}% против {b_acc}%).")
    elif result_str == "0-1":
        parts.append(f"Чёрные победили точнее ({b_acc}% против {w_acc}%).")
    else:
        parts.append(f"Точность: белые {w_acc}% / чёрные {b_acc}%.")
    return " ".join(parts)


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
    - Full per-ply timeline with board-aware insights and Top-3 MultiPV lines
    - Empirically calibrated CAPS2 accuracy % (vs official Chess.com CAPS2)
    - Pure move-based Game Rating (ZERO PGN header peeking) + confidence interval + factor pills
    - Phase grades, move breakdown, key critical moments, and Diamond coach summary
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

    board = chess.Board(initial_fen)
    game_token = object()
    init_mpv = 3 if board.legal_moves.count() > 1 else 1
    init_tl = 0.55 if init_mpv > 1 else 0.20
    cur_eval = engine_service.analyze_position(
        board, depth=depth, time_limit=init_tl, multipv=init_mpv, include_null_threat=False, game_token=game_token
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
            "best_move_after_uci": cur_eval.get("best_move_uci"),
            "top_lines_before": [],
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
    side_ply_records: Dict[str, List[Dict[str, Any]]] = {"white": [], "black": []}
    acpl_samples: Dict[str, List[int]] = {"white": [], "black": []}
    phase_records: Dict[str, Dict[str, List[Dict[str, Any]]]] = {
        "white": {"opening": [], "middlegame": [], "endgame": []},
        "black": {"opening": [], "middlegame": [], "endgame": []},
    }
    critical_moments: List[Dict[str, Any]] = []
    played_uci_prefix: List[str] = []
    last_book_ply = 0
    prev_mv_to_sq: Optional[int] = None

    for idx, mv in enumerate(valid_moves):
        ply = idx + 1
        mover_color = board.turn
        side_str = "white" if mover_color == chess.WHITE else "black"
        board_before = board.copy()
        is_check_before = board_before.is_check()
        phase = _detect_phase(board_before, ply)
        before_eval = cur_eval
        best_before_uci = before_eval.get("best_move_uci")
        best_before_san = before_eval.get("best_move_san")
        lines_before = before_eval.get("lines") or []
        second_win = lines_before[1]["win_percent"] if len(lines_before) >= 2 else None

        legal_cnt = board_before.legal_moves.count()
        moved_piece = board_before.piece_at(mv.from_square)
        captured_piece = board_before.piece_at(mv.to_square)
        moved_val = PIECE_VAL.get(moved_piece.piece_type, 0) if moved_piece else 0
        captured_val = 1 if board_before.is_en_passant(mv) else (
            PIECE_VAL.get(captured_piece.piece_type, 0) if captured_piece else 0
        )

        same_depth_win_pct: Optional[float] = None
        same_depth_cp: Optional[int] = None
        for ln in lines_before:
            if ln.get("uci") == mv.uci():
                same_depth_win_pct = ln.get("win_percent")
                same_depth_cp = ln.get("cp")
                break

        san = board.san(mv)
        board.push(mv)
        played_uci_prefix.append(mv.uci())
        op_now = detect_opening(played_uci_prefix)
        in_book_raw = bool(op_now.get("in_book", False)) and ply <= 16

        if board.is_game_over():
            after_eval = engine_service.analyze_position(
                board, depth=depth, time_limit=0.05, multipv=1, include_null_threat=False, game_token=game_token
            )
        elif board.legal_moves.count() == 1:
            after_eval = engine_service.analyze_position(
                board, depth=depth, time_limit=0.20, multipv=1, include_null_threat=False, game_token=game_token
            )
        else:
            after_eval = engine_service.analyze_position(
                board, depth=depth, time_limit=0.55, multipv=3, include_null_threat=False, game_token=game_token
            )

        if legal_cnt <= 1:
            before_eval = after_eval
            best_before_uci = mv.uci()
            best_before_san = san
            lines_before = []
            second_win = None

        after_winner = None
        if board.is_game_over():
            oc = board.outcome()
            if oc and oc.winner == chess.WHITE:
                after_winner = "white"
            elif oc and oc.winner == chess.BLACK:
                after_winner = "black"
            else:
                after_winner = "draw"

        is_best = (legal_cnt <= 1) or (best_before_uci is not None and mv.uci() == best_before_uci)

        # Standardized clamped centipawn loss in [-1000, +1000]
        if is_best or legal_cnt <= 1:
            cp_loss = 0
        else:
            bcp = clamped_cp_white(before_eval.get("cp"), before_eval.get("mate"))
            acp = clamped_cp_white(after_eval.get("cp"), after_eval.get("mate"), after_winner)
            raw_cpl = max(0, (bcp - acp) if mover_color == chess.WHITE else (acp - bcp))
            if same_depth_cp is not None:
                scp = clamped_cp_white(same_depth_cp, None)
                sd_cpl = max(0, (bcp - scp) if mover_color == chess.WHITE else (scp - bcp))
                cp_loss = min(raw_cpl, sd_cpl) if (0 <= raw_cpl - sd_cpl <= 25) else raw_cpl
            else:
                cp_loss = raw_cpl

        if mover_color == chess.WHITE:
            after_win_mover = float(after_eval["win_percent"])
            before_win_mover = float(before_eval["win_percent"])
        else:
            after_win_mover = 100.0 - float(after_eval["win_percent"])
            before_win_mover = 100.0 - float(before_eval["win_percent"])

        cls = classify_move(
            board_before=board_before,
            move=mv,
            board_after=board,
            before_win_pct=before_eval["win_percent"],
            after_win_pct=after_eval["win_percent"],
            mover_color=mover_color,
            best_uci=best_before_uci,
            second_best_win_pct=second_win,
            in_book=in_book_raw,
            opponent_capture_still_winning=after_win_mover >= 48.0,
            cp_loss=cp_loss,
            before_mate=before_eval.get("mate"),
            after_mate=after_eval.get("mate"),
            same_depth_win_pct=same_depth_win_pct,
        )
        cls = localize_classification(cls, l)
        cls_key = cls["key"]

        win_loss_val = float(cls.get("win_loss", 0.0))
        is_book_clean = in_book_raw and win_loss_val <= 4.0
        if is_book_clean:
            last_book_ply = ply

        best_gap_win = 0.0
        top1_top3_spread = 0.0
        if len(lines_before) >= 2:
            w1 = lines_before[0]["win_percent"] if mover_color == chess.WHITE else (100.0 - lines_before[0]["win_percent"])
            w2 = lines_before[1]["win_percent"] if mover_color == chess.WHITE else (100.0 - lines_before[1]["win_percent"])
            best_gap_win = round(max(0.0, w1 - w2), 2)
            wl_last = lines_before[-1]["win_percent"] if mover_color == chess.WHITE else (100.0 - lines_before[-1]["win_percent"])
            top1_top3_spread = round(max(0.0, w1 - wl_last), 2)

        see_self_hang = _compute_see_self_hang(board_before, mv, board, mover_color, moved_val, captured_val)

        bm_mate = before_eval.get("mate")
        am_mate = after_eval.get("mate")
        sign_m = 1 if mover_color == chess.WHITE else -1
        enemy_had_mate = bm_mate is not None and bm_mate * sign_m < 0
        enemy_has_mate = am_mate is not None and am_mate * sign_m < 0 and am_mate != 0
        walked_into_mate = (not enemy_had_mate) and enemy_has_mate

        is_sac = False
        if (
            not is_check_before
            and legal_cnt >= 3
            and not board.is_game_over()
            and board_before.fullmove_number >= 4
            and after_win_mover >= 48.0
        ):
            is_sac = is_genuine_sacrifice(board_before, mv, board, mover_color)

        is_recapture = bool(captured_val > 0 and prev_mv_to_sq is not None and mv.to_square == prev_mv_to_sq)

        ply_rec = {
            "ply": ply,
            "side": side_str,
            "legal_count": legal_cnt,
            "in_book": in_book_raw,
            "is_book_clean": is_book_clean,
            "is_forced": legal_cnt <= 1,
            "is_best": is_best,
            "is_recapture": is_recapture,
            "phase": phase,
            "before_m": before_win_mover,
            "after_m": after_win_mover,
            "win_loss": win_loss_val,
            "cp_loss": cp_loss,
            "best_move_gap_win": best_gap_win,
            "top1_top3_spread": top1_top3_spread,
            "see_self_hang": see_self_hang,
            "is_sacrifice": is_sac,
            "walked_into_mate": walked_into_mate,
        }
        side_ply_records[side_str].append(ply_rec)
        phase_records[side_str][phase].append(ply_rec)

        counts[side_str][cls_key] = counts[side_str].get(cls_key, 0) + 1
        if legal_cnt >= 2 and not is_book_clean:
            acpl_samples[side_str].append(cp_loss)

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

        top_lines_before = [
            {
                "uci": ln.get("uci"),
                "san": ln.get("san"),
                "eval_text": ln.get("eval_text", "0.0"),
                "win_percent": ln.get("win_percent", 50.0),
                "pv_san": list(ln.get("pv_san") or [])[:5],
            }
            for ln in lines_before[:3]
        ]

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
            "best_move_after_uci": after_eval.get("best_move_uci"),
            "top_lines_before": top_lines_before,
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
                "win_loss": win_loss_val,
                "best_san": best_before_san,
                "comment": insight["fact_text"],
                "insight": insight,
            })

        cur_eval = after_eval
        prev_mv_to_sq = mv.to_square

    w_acc = compute_calibrated_caps2(side_ply_records["white"])
    b_acc = compute_calibrated_caps2(side_ply_records["black"])
    w_acpl = round(sum(acpl_samples["white"]) / len(acpl_samples["white"]), 1) if acpl_samples["white"] else 0.0
    b_acpl = round(sum(acpl_samples["black"]) / len(acpl_samples["black"]), 1) if acpl_samples["black"] else 0.0
    final_op = detect_opening(played_uci_prefix)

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

    # Pure move-based Game Rating — ZERO PGN rating header peeking!
    elo_out = predict_game_elo(
        side_ply_records["white"],
        side_ply_records["black"],
        book_plies_game=last_book_ply,
        white_result=w_res,
        black_result=b_res,
        lang=l,
    )
    w_elo = elo_out["white_elo"]
    b_elo = elo_out["black_elo"]
    overall_elo = elo_out["overall_elo"]

    phases_out: Dict[str, Dict[str, Any]] = {}
    for ph in ("opening", "middlegame", "endgame"):
        wa = compute_calibrated_caps2(phase_records["white"][ph]) if phase_records["white"][ph] else None
        ba = compute_calibrated_caps2(phase_records["black"][ph]) if phase_records["black"][ph] else None
        phases_out[ph] = {
            "white_accuracy": wa,
            "black_accuracy": ba,
            "white_grade": _phase_grade(wa),
            "black_grade": _phase_grade(ba),
            "moves_white": len(phase_records["white"][ph]),
            "moves_black": len(phase_records["black"][ph]),
        }

    severity_order = {"brilliant": 0, "blunder": 1, "miss": 2, "mistake": 3, "great": 4}
    critical_moments.sort(
        key=lambda m: (
            severity_order.get(m["classification"]["key"], 9),
            -float(m.get("win_loss", 0.0)),
            -int(m.get("cp_loss", 0)),
        )
    )

    summary_text = _build_game_summary(
        opening_name=final_op.get("name", "Партия"),
        timeline=timeline,
        critical_moments=critical_moments,
        w_acc=w_acc,
        b_acc=b_acc,
        w_elo=w_elo,
        b_elo=b_elo,
        result_str=result_str,
        lang=l,
    )

    return {
        "total_plies": len(valid_moves),
        "opening": {
            "eco": final_op.get("eco", "A00"),
            "name": final_op.get("name", "Партия"),
        },
        "summary_text": summary_text,
        "game_rating": {
            "elo": overall_elo,
            "elo_ci": elo_out["elo_ci"],
            "tier": _rating_tier(overall_elo, l),
            "avg_accuracy": round((w_acc + b_acc) / 2.0, 1) if (side_ply_records["white"] and side_ply_records["black"]) else max(w_acc, b_acc),
            "white_acpl": w_acpl,
            "black_acpl": b_acpl,
        },
        "phases": phases_out,
        "white": {
            "accuracy": w_acc,
            "estimated_elo": w_elo,
            "elo_ci": elo_out["white_ci"],
            "actual_elo": white_elo_hint,
            "rating_delta": (w_elo - white_elo_hint) if (w_elo is not None and white_elo_hint) else None,
            "tier": _rating_tier(w_elo, l) if w_elo is not None else "",
            "acpl": w_acpl,
            "contested_acpl": elo_out["white_contested_acpl"],
            "factors": elo_out["white_factors"],
            "counts": counts["white"],
        },
        "black": {
            "accuracy": b_acc,
            "estimated_elo": b_elo,
            "elo_ci": elo_out["black_ci"],
            "actual_elo": black_elo_hint,
            "rating_delta": (b_elo - black_elo_hint) if (b_elo is not None and black_elo_hint) else None,
            "tier": _rating_tier(b_elo, l) if b_elo is not None else "",
            "acpl": b_acpl,
            "contested_acpl": elo_out["black_contested_acpl"],
            "factors": elo_out["black_factors"],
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
