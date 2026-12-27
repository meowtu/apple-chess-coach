"""
10-Ply Future Line Simulator for Coach Apple Rollback Inspector.

Given a position and a candidate move (either the player's blunder or the engine's best move),
runs Stockfish 19 NNUE to project up to 10 plies into the future and computes:
- Exact FEN & arrow at every step (0..10)
- Exact pieces lost by Player and by Opponent along the line (with running totals at every step!)
- Clear Russian positional explanation of WHY the resulting position is worse/better
  (even when material is equal: king safety, exposed king, checkmate, center control, active pieces, pawn structure).
"""
from __future__ import annotations

from typing import Any, Dict, List, Optional
import chess

from .engine_service import StockfishService, cp_to_win_percent, extract_score_white, format_eval_text
from .i18n import FUTURE_STRINGS, norm_lang

PIECE_VAL = {
    chess.PAWN: 1,
    chess.KNIGHT: 3,
    chess.BISHOP: 3,
    chess.ROOK: 5,
    chess.QUEEN: 9,
    chess.KING: 0,
}

PIECE_RU_PL = {
    chess.PAWN: "пешка",
    chess.KNIGHT: "конь",
    chess.BISHOP: "слон",
    chess.ROOK: "ладья",
    chess.QUEEN: "ферзь",
}

CENTER_SQS = [chess.E4, chess.D4, chess.E5, chess.D5]


def _count_material(board: chess.Board, color: chess.Color) -> int:
    return sum(len(board.pieces(pt, color)) * val for pt, val in PIECE_VAL.items())


def _king_safety_score(board: chess.Board, color: chess.Color) -> int:
    ksq = board.king(color)
    if ksq is None:
        return 0
    enemy = not color
    score = 0
    # Castled corner bonus
    kf = chess.square_file(ksq)
    kr = chess.square_rank(ksq)
    home_rank = 0 if color == chess.WHITE else 7
    if kr == home_rank and (kf >= 6 or kf <= 2):
        score += 2
        # Pawn shield in front of castled king
        shield_rank = 1 if color == chess.WHITE else 6
        for df in (-1, 0, 1):
            nf = kf + df
            if 0 <= nf <= 7:
                p = board.piece_at(chess.square(nf, shield_rank))
                if p and p.color == color and p.piece_type == chess.PAWN:
                    score += 1
    elif kr == home_rank and kf in (3, 4) and not board.has_castling_rights(color):
        score -= 2  # Stuck in center without castling rights

    # Enemy attacks around king ring
    ring_attackers = 0
    for sq in chess.SquareSet(chess.BB_KING_ATTACKS[ksq]):
        if board.is_attacked_by(enemy, sq):
            ring_attackers += 1
    score -= min(4, ring_attackers)
    if board.is_check() and board.turn == color:
        score -= 3
    return score


def _development_score(board: chess.Board, color: chess.Color) -> int:
    home_rank = 0 if color == chess.WHITE else 7
    dev = 0
    for pt in (chess.KNIGHT, chess.BISHOP):
        for sq in board.pieces(pt, color):
            if chess.square_rank(sq) != home_rank:
                dev += 1
    return dev


def _center_control(board: chess.Board, color: chess.Color) -> int:
    return sum(1 for sq in CENTER_SQS if board.is_attacked_by(color, sq))


def _doubled_pawns(board: chess.Board, color: chess.Color) -> int:
    pawns = board.pieces(chess.PAWN, color)
    doubled = 0
    for f in range(8):
        cnt = sum(1 for sq in pawns if chess.square_file(sq) == f)
        if cnt > 1:
            doubled += cnt - 1
    return doubled


def _build_positional_reasons(
    start_board: chess.Board,
    end_board: chess.Board,
    player_color: chess.Color,
    player_lost_pts: int,
    enemy_lost_pts: int,
    end_cp_white: Optional[int],
    end_mate_white: Optional[int],
    lang: str = "ru",
) -> List[str]:
    """Explain clearly in RU/EN/HE why the resulting position favors the opponent (or the player)."""
    s = FUTURE_STRINGS[norm_lang(lang)]
    enemy = not player_color
    reasons: List[str] = []

    if end_board.is_checkmate():
        winner = not end_board.turn
        reasons.append(s["mate_enemy"] if winner == enemy else s["mate_player"])
        return reasons

    if end_mate_white is not None:
        player_winning_mate = (end_mate_white > 0 and player_color == chess.WHITE) or (
            end_mate_white < 0 and player_color == chess.BLACK
        )
        reasons.append(
            s["mate_in_player"].format(n=abs(end_mate_white))
            if player_winning_mate
            else s["mate_in_enemy"].format(n=abs(end_mate_white))
        )

    net_mat = enemy_lost_pts - player_lost_pts
    if net_mat <= -3:
        reasons.append(s["lose_big"].format(n=abs(net_mat)))
    elif net_mat <= -1:
        reasons.append(s["lose_small"].format(n=abs(net_mat)))
    elif net_mat >= 3:
        reasons.append(s["win_big"].format(n=net_mat))
    elif net_mat >= 1:
        reasons.append(s["win_small"].format(n=net_mat))
    else:
        reasons.append(s["equal_mat"])

    p_ks = _king_safety_score(end_board, player_color)
    e_ks = _king_safety_score(end_board, enemy)
    if e_ks - p_ks >= 2:
        reasons.append(s["king_bad"])
    elif p_ks - e_ks >= 2:
        reasons.append(s["king_good"])

    p_ctr = _center_control(end_board, player_color)
    e_ctr = _center_control(end_board, enemy)
    if e_ctr - p_ctr >= 2:
        reasons.append(s["center_bad"])
    elif p_ctr - e_ctr >= 2:
        reasons.append(s["center_good"])

    p_dev = _development_score(end_board, player_color)
    e_dev = _development_score(end_board, enemy)
    if e_dev - p_dev >= 2:
        reasons.append(s["dev_bad"])
    elif p_dev - e_dev >= 2:
        reasons.append(s["dev_good"])

    p_dbl = _doubled_pawns(end_board, player_color)
    e_dbl = _doubled_pawns(end_board, enemy)
    if p_dbl > e_dbl and p_dbl >= 1:
        reasons.append(s["pawn_bad"])
    elif e_dbl > p_dbl and e_dbl >= 1:
        reasons.append(s["pawn_good"])

    p_hanging = 0
    for sq in chess.SQUARES:
        pc = end_board.piece_at(sq)
        if pc and pc.color == player_color and pc.piece_type != chess.KING:
            if end_board.attackers(enemy, sq) and not end_board.attackers(player_color, sq):
                p_hanging += 1
    if p_hanging > 0:
        reasons.append(s["hanging_end"])

    if len(reasons) == 1:
        end_for_player = (end_cp_white or 0) if player_color == chess.WHITE else -(end_cp_white or 0)
        if end_for_player <= -100:
            reasons.append(s["fallback_bad"])
        elif end_for_player >= 80:
            reasons.append(s["fallback_good"])
        else:
            reasons.append(s["fallback_eq"])

    return reasons[:4]


def simulate_future_branch(
    engine_service: StockfishService,
    board_before: chess.Board,
    first_move_uci: str,
    player_color: chess.Color,
    max_plies: int = 10,
    lang: str = "ru",
) -> Dict[str, Any]:
    """
    Simulate up to `max_plies` (default 10) future half-moves starting from `first_move_uci`
    using Stockfish 19 NNUE PV search, tracking exact material losses on both sides at every step!
    """
    board = board_before.copy()
    first_mv = chess.Move.from_uci(first_move_uci)
    if first_mv not in board.legal_moves:
        return {"steps": [], "summary": {}}

    first_san = board.san(first_mv)

    # Step 0: position right BEFORE the candidate move
    steps: List[Dict[str, Any]] = []

    # Collect Stockfish PV after the first move (up to max_plies - 1 replies)
    pv_moves: List[chess.Move] = [first_mv]
    tmp_after_first = board.copy()
    tmp_after_first.push(first_mv)

    end_cp_white: Optional[int] = 0
    end_mate_white: Optional[int] = None

    if not tmp_after_first.is_game_over():
        ev_first = engine_service.analyze_position(
            tmp_after_first,
            depth=14,
            time_limit=0.22,
            multipv=1,
            include_null_threat=False,
            pv_len=max_plies,
        )
        end_cp_white = ev_first.get("cp")
        end_mate_white = ev_first.get("mate")
        top_line = (ev_first.get("lines") or [None])[0]
        if top_line:
            for u in top_line.get("pv_uci", [])[: max_plies - 1]:
                m = chess.Move.from_uci(u)
                if m in tmp_after_first.legal_moves:
                    pv_moves.append(m)
                    tmp_after_first.push(m)
                else:
                    break
    else:
        outcome = tmp_after_first.outcome()
        if outcome and outcome.winner == chess.WHITE:
            end_mate_white = 0
        elif outcome and outcome.winner == chess.BLACK:
            end_mate_white = -0

    # If PV from a single search was shorter than max_plies and game isn't over, extend smoothly with fast depth-9 steps
    while len(pv_moves) < max_plies and not tmp_after_first.is_game_over():
        ev_ext = engine_service.analyze_position(
            tmp_after_first,
            depth=9,
            time_limit=0.04,
            multipv=1,
            include_null_threat=False,
            pv_len=max_plies - len(pv_moves),
        )
        end_cp_white = ev_ext.get("cp")
        end_mate_white = ev_ext.get("mate")
        top_ext = (ev_ext.get("lines") or [None])[0]
        ext_ucis = top_ext.get("pv_uci", []) if top_ext else []
        if not ext_ucis:
            break
        first_ext = chess.Move.from_uci(ext_ucis[0])
        if first_ext not in tmp_after_first.legal_moves:
            break
        for u in ext_ucis[: max_plies - len(pv_moves)]:
            m = chess.Move.from_uci(u)
            if m in tmp_after_first.legal_moves:
                pv_moves.append(m)
                tmp_after_first.push(m)
            else:
                break

    # Replay all collected PV moves, recording exact per-step board, arrow, and cumulative losses for BOTH sides!
    sim = board_before.copy()
    player_lost: List[Dict[str, Any]] = []
    enemy_lost: List[Dict[str, Any]] = []
    player_lost_pts = 0
    enemy_lost_pts = 0

    for idx, mv in enumerate(pv_moves):
        mover = sim.turn
        is_player_move = (mover == player_color)
        captured_type: Optional[chess.PieceType] = None

        if sim.is_en_passant(mv):
            captured_type = chess.PAWN
        else:
            cap_p = sim.piece_at(mv.to_square)
            if cap_p:
                captured_type = cap_p.piece_type

        san = sim.san(mv)
        sim.push(mv)

        if captured_type is not None:
            pts = PIECE_VAL.get(captured_type, 0)
            entry = {
                "symbol": chess.piece_symbol(captured_type),
                "name": PIECE_RU_PL.get(captured_type, "фигура"),
                "points": pts,
                "step": idx + 1,
            }
            if is_player_move:
                # Player captured opponent's piece -> opponent lost it
                enemy_lost.append(entry)
                enemy_lost_pts += pts
            else:
                # Opponent captured player's piece -> player lost it
                player_lost.append(entry)
                player_lost_pts += pts

        steps.append({
            "step": idx + 1,
            "uci": mv.uci(),
            "san": san,
            "from": chess.square_name(mv.from_square),
            "to": chess.square_name(mv.to_square),
            "fen": sim.fen(),
            "by_player": is_player_move,
            "side": "white" if mover == chess.WHITE else "black",
            "captured": chess.piece_symbol(captured_type) if captured_type else None,
            "player_lost": list(player_lost),
            "enemy_lost": list(enemy_lost),
            "player_lost_pts": player_lost_pts,
            "enemy_lost_pts": enemy_lost_pts,
            "net_material_for_player": enemy_lost_pts - player_lost_pts,
        })

    # Format end-of-branch badge (white/black +number)
    if end_mate_white is not None:
        if end_mate_white > 0:
            end_badge = {"leader": "white", "text": f"+M{abs(end_mate_white)}"}
        elif end_mate_white < 0:
            end_badge = {"leader": "black", "text": f"+M{abs(end_mate_white)}"}
        else:
            # Checkmate on board
            w = not sim.turn if sim.is_checkmate() else chess.WHITE
            end_badge = {"leader": "white" if w == chess.WHITE else "black", "text": FUTURE_STRINGS[norm_lang(lang)]["mate_badge"]}
    else:
        cp_v = end_cp_white or 0
        if abs(cp_v) < 5:
            end_badge = {"leader": "equal", "text": "0.0"}
        else:
            end_badge = {"leader": "white" if cp_v > 0 else "black", "text": f"+{abs(cp_v)/100.0:.1f}"}

    reasons = _build_positional_reasons(
        start_board=board_before,
        end_board=sim,
        player_color=player_color,
        player_lost_pts=player_lost_pts,
        enemy_lost_pts=enemy_lost_pts,
        end_cp_white=end_cp_white,
        end_mate_white=end_mate_white,
        lang=lang,
    )

    return {
        "first_san": first_san,
        "first_uci": first_move_uci,
        "total_steps": len(steps),
        "steps": steps,
        "final_player_lost": player_lost,
        "final_enemy_lost": enemy_lost,
        "final_player_lost_pts": player_lost_pts,
        "final_enemy_lost_pts": enemy_lost_pts,
        "net_material_for_player": enemy_lost_pts - player_lost_pts,
        "end_eval_text": format_eval_text(end_cp_white, end_mate_white),
        "end_win_percent": cp_to_win_percent(end_cp_white, end_mate_white),
        "end_badge": end_badge,
        "reasons": reasons,
    }
