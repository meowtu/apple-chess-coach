"""Tactical Threat & Danger Detector ("Радар опасностей") for Coach Apple."""
from __future__ import annotations

from typing import Any, Dict, List, Optional
import chess

PIECE_VALUES = {
    chess.PAWN: 1,
    chess.KNIGHT: 3,
    chess.BISHOP: 3,
    chess.ROOK: 5,
    chess.QUEEN: 9,
    chess.KING: 100,
}

PIECE_NAMES_RU = {
    chess.PAWN: "пешка",
    chess.KNIGHT: "конь",
    chess.BISHOP: "слон",
    chess.ROOK: "ладья",
    chess.QUEEN: "ферзь",
    chess.KING: "король",
}

PIECE_NAMES_ACC_RU = {
    chess.PAWN: "пешку",
    chess.KNIGHT: "коня",
    chess.BISHOP: "слона",
    chess.ROOK: "ладью",
    chess.QUEEN: "ферзя",
    chess.KING: "короля",
}


def analyze_threats(
    board: chess.Board,
    for_color: chess.Color,
    null_move_threat: Optional[Dict[str, Any]] = None,
) -> Dict[str, Any]:
    """
    Detect tactical dangers facing `for_color` on `board`:
    - Check / mate threats
    - Hanging / undefended pieces under attack
    - Pieces attacked by lower-value enemy pieces
    - Pinned pieces
    - Enemy fork threats (if opponent moves right now)
    - Exposed king / back-rank warning
    - Stockfish null-move hidden threat arrow
    """
    enemy = not for_color
    dangers: List[Dict[str, Any]] = []
    threat_arrows: List[Dict[str, Any]] = []
    danger_squares: List[str] = []

    # 1. Is our king currently in check?
    if board.turn == for_color and board.is_check():
        king_sq = board.king(for_color)
        if king_sq is not None:
            ksq_name = chess.square_name(king_sq)
            danger_squares.append(ksq_name)
            for attacker_sq in board.attackers(enemy, king_sq):
                threat_arrows.append({
                    "from": chess.square_name(attacker_sq),
                    "to": ksq_name,
                    "color": "red",
                    "label": "Шах!",
                })
            dangers.append({
                "severity": "critical",
                "type": "check",
                "square": ksq_name,
                "title": "Шах твоему королю!",
                "detail": f"Король на {ksq_name} под шахом — нужно закрыться, отойти или сбить атакующую фигуру.",
            })

    # 2. Hanging / attacked pieces of `for_color`
    for sq in chess.SQUARES:
        piece = board.piece_at(sq)
        if not piece or piece.color != for_color or piece.piece_type == chess.KING:
            continue

        attackers = board.attackers(enemy, sq)
        if not attackers:
            continue

        defenders = board.attackers(for_color, sq)
        my_val = PIECE_VALUES[piece.piece_type]
        sq_name = chess.square_name(sq)

        attacker_vals = sorted(
            PIECE_VALUES[board.piece_at(a).piece_type]
            for a in attackers
            if board.piece_at(a) is not None
        )
        lowest_attacker_val = attacker_vals[0] if attacker_vals else 99
        primary_attacker_sq = min(
            attackers,
            key=lambda a: PIECE_VALUES[board.piece_at(a).piece_type] if board.piece_at(a) else 99,
        )
        attacker_piece = board.piece_at(primary_attacker_sq)
        attacker_name = PIECE_NAMES_RU[attacker_piece.piece_type] if attacker_piece else "фигура"
        attacker_sq_name = chess.square_name(primary_attacker_sq)

        # Case A: Completely undefended piece under attack (hanging!)
        if len(defenders) == 0:
            sev = "critical" if my_val >= 5 else ("high" if my_val >= 3 else "medium")
            dangers.append({
                "severity": sev,
                "type": "hanging_piece",
                "square": sq_name,
                "title": f"Висячая фигура: {PIECE_NAMES_RU[piece.piece_type]} на {sq_name}!",
                "detail": f"Твой {PIECE_NAMES_RU[piece.piece_type]} на {sq_name} никак не защищён и находится под боем ({attacker_name} с {attacker_sq_name}). Защити или уведи его!",
            })
            danger_squares.append(sq_name)
            threat_arrows.append({
                "from": attacker_sq_name,
                "to": sq_name,
                "color": "red",
                "label": "Под боем!",
            })

        # Case B: Attacked by a cheaper piece (e.g., pawn attacks knight, bishop attacks rook/queen)
        elif lowest_attacker_val < my_val:
            sev = "critical" if my_val >= 9 else "high"
            dangers.append({
                "severity": sev,
                "type": "higher_value_attacked",
                "square": sq_name,
                "title": f"Нападение на {PIECE_NAMES_ACC_RU[piece.piece_type]} ({sq_name})!",
                "detail": f"Более дешёвая фигура соперника ({attacker_name} на {attacker_sq_name}) атакует твоего {PIECE_NAMES_ACC_RU[piece.piece_type]} на {sq_name}. Невыгодный размен — нужно отступить или контратаковать!",
            })
            danger_squares.append(sq_name)
            threat_arrows.append({
                "from": attacker_sq_name,
                "to": sq_name,
                "color": "red",
                "label": "Выгодный размен соперника",
            })

        # Case C: More attackers than defenders
        elif len(attackers) > len(defenders) and my_val >= 3:
            dangers.append({
                "severity": "medium",
                "type": "overloaded",
                "square": sq_name,
                "title": f"Недостаточная защита на {sq_name}",
                "detail": f"На {PIECE_NAMES_ACC_RU[piece.piece_type]} ({sq_name}) нападают {len(attackers)} фигуры, а защищает только {len(defenders)}. Добавь защиту или убери фигуру.",
            })
            danger_squares.append(sq_name)
            threat_arrows.append({
                "from": attacker_sq_name,
                "to": sq_name,
                "color": "orange",
                "label": "Мало защитников",
            })

    # 3. Pinned pieces of `for_color`
    king_sq = board.king(for_color)
    if king_sq is not None:
        for sq in chess.SQUARES:
            piece = board.piece_at(sq)
            if piece and piece.color == for_color and piece.piece_type != chess.KING:
                if board.is_pinned(for_color, sq):
                    sq_name = chess.square_name(sq)
                    dangers.append({
                        "severity": "medium",
                        "type": "pin",
                        "square": sq_name,
                        "title": f"Связка: {PIECE_NAMES_RU[piece.piece_type]} на {sq_name}",
                        "detail": f"Твой {PIECE_NAMES_RU[piece.piece_type]} на {sq_name} связан с королём и не может уйти с линии связки. Соперник может усилить на него давление!",
                    })
                    if sq_name not in danger_squares:
                        danger_squares.append(sq_name)

    # 4. Stockfish null-move hidden threat ("Что сделает соперник, если пропустить ход?")
    if null_move_threat and null_move_threat.get("uci"):
        uci = null_move_threat["uci"]
        san = null_move_threat.get("san", uci)
        cp_swing = null_move_threat.get("threat_cp", 0)
        mate_in = null_move_threat.get("mate_in")

        if mate_in is not None and mate_in > 0:
            dangers.insert(0, {
                "severity": "critical",
                "type": "mate_threat",
                "square": uci[2:4],
                "title": f"УГРОЗА МАТА в {mate_in} ход(а)!",
                "detail": f"Если не защититься, соперник грозит ходом {san} с форсированным матом! Немедленно перекрой угрозу или защити короля.",
            })
            threat_arrows.insert(0, {
                "from": uci[:2],
                "to": uci[2:4],
                "color": "red",
                "label": f"Угроза мата ({san})",
            })
            if uci[2:4] not in danger_squares:
                danger_squares.append(uci[2:4])
        elif cp_swing >= 140:
            # Check if this arrow is not already duplicated
            exists = any(a["from"] == uci[:2] and a["to"] == uci[2:4] for a in threat_arrows)
            if not exists:
                threat_arrows.append({
                    "from": uci[:2],
                    "to": uci[2:4],
                    "color": "red",
                    "label": f"Скрытая угроза: {san}",
                })
            dangers.append({
                "severity": "high" if cp_swing >= 250 else "medium",
                "type": "tactical_threat",
                "square": uci[2:4],
                "title": f"Скрытая угроза соперника: {san}",
                "detail": f"Движок видит опасный план соперника — ход {san} (перевес +{cp_swing/100:.1f} пешки, если проигнорировать). Присмотрись к полю {uci[2:4]}!",
            })
            if uci[2:4] not in danger_squares:
                danger_squares.append(uci[2:4])

    # 5. Back-rank weakness check (midgame/endgame with enemy rook/queen)
    if king_sq is not None and not board.is_check():
        back_rank = 0 if for_color == chess.WHITE else 7
        if chess.square_rank(king_sq) == back_rank:
            enemy_heavy = bool(
                board.pieces(chess.ROOK, enemy) or board.pieces(chess.QUEEN, enemy)
            )
            if enemy_heavy:
                # Check if all escape squares on the 2nd/7th rank are blocked by own pawns
                escape_rank = 1 if for_color == chess.WHITE else 6
                kfile = chess.square_file(king_sq)
                blocked = 0
                checked = 0
                for df in (-1, 0, 1):
                    nf = kfile + df
                    if 0 <= nf <= 7:
                        checked += 1
                        p = board.piece_at(chess.square(nf, escape_rank))
                        if p and p.color == for_color and p.piece_type == chess.PAWN:
                            blocked += 1
                if checked >= 2 and blocked == checked and board.fullmove_number >= 12:
                    dangers.append({
                        "severity": "low",
                        "type": "back_rank",
                        "square": chess.square_name(king_sq),
                        "title": "Слабость последней горизонтали",
                        "detail": "Твой король заперт собственными пешками. Подумай о «форточке» (h3 или g3 / h6 или g6), чтобы не получить мат по последней линии!",
                    })

    # Sort dangers by severity
    order = {"critical": 0, "high": 1, "medium": 2, "low": 3}
    dangers.sort(key=lambda d: order.get(d["severity"], 9))

    # Compute overall danger level 0..100
    danger_score = 0
    for d in dangers:
        if d["severity"] == "critical":
            danger_score += 55
        elif d["severity"] == "high":
            danger_score += 32
        elif d["severity"] == "medium":
            danger_score += 18
        else:
            danger_score += 8
    danger_score = min(100, danger_score)

    return {
        "danger_score": danger_score,
        "danger_level": (
            "critical" if danger_score >= 55
            else "high" if danger_score >= 30
            else "medium" if danger_score >= 15
            else "safe"
        ),
        "dangers": dangers[:5],
        "threat_arrows": threat_arrows[:4],
        "danger_squares": list(dict.fromkeys(danger_squares))[:6],
    }
