"""Concrete Board-Aware Chess Move Insights (RU / EN / HE) for Human-Sounding Coaching."""
from __future__ import annotations

from typing import Any, Dict, List, Optional, Tuple
import chess

from .engine_service import PIECE_VAL, _static_exchange_gain
from .i18n import PIECE_NAMES, norm_lang

CENTER_SQUARES = {chess.E4, chess.D4, chess.E5, chess.D5}
EXTENDED_CENTER = {chess.E4, chess.D4, chess.E5, chess.D5, chess.C4, chess.F4, chess.C5, chess.F5}

PIECE_RU_ACC = {
    chess.PAWN: "пешку",
    chess.KNIGHT: "коня",
    chess.BISHOP: "слона",
    chess.ROOK: "ладью",
    chess.QUEEN: "ферзя",
    chess.KING: "короля",
}

PIECE_RU_GEN = {
    chess.PAWN: "пешки",
    chess.KNIGHT: "коня",
    chess.BISHOP: "слона",
    chess.ROOK: "ладьи",
    chess.QUEEN: "ферзя",
    chess.KING: "короля",
}

PIECE_RU_INST = {
    chess.PAWN: "пешкой",
    chess.KNIGHT: "конём",
    chess.BISHOP: "слоном",
    chess.ROOK: "ладьёй",
    chess.QUEEN: "ферзём",
    chess.KING: "королём",
}

PIECE_RU_DAT = {
    chess.PAWN: "пешке",
    chess.KNIGHT: "коню",
    chess.BISHOP: "слону",
    chess.ROOK: "ладье",
    chess.QUEEN: "ферзю",
    chess.KING: "королю",
}


def _p_nom(pt: Optional[int], lang: str) -> str:
    if not pt:
        return "фигура" if lang == "ru" else ("כלי" if lang == "he" else "piece")
    return PIECE_NAMES[lang].get(pt, "piece")


def _p_acc(pt: Optional[int], lang: str) -> str:
    if lang == "ru":
        return PIECE_RU_ACC.get(pt or 0, "фигуру")
    return _p_nom(pt, lang)


def _p_gen(pt: Optional[int], lang: str) -> str:
    if lang == "ru":
        return PIECE_RU_GEN.get(pt or 0, "фигуры")
    return _p_nom(pt, lang)


def _p_inst(pt: Optional[int], lang: str) -> str:
    if lang == "ru":
        return PIECE_RU_INST.get(pt or 0, "фигурой")
    return _p_nom(pt, lang)


def _p_dat(pt: Optional[int], lang: str) -> str:
    if lang == "ru":
        return PIECE_RU_DAT.get(pt or 0, "фигуре")
    return _p_nom(pt, lang)


def _ru_pinned_verb(pt: Optional[int]) -> str:
    return "пригвождена" if pt in (chess.PAWN, chess.ROOK) else "пригвождён"


def _is_passed_pawn(board: chess.Board, sq: chess.Square, color: chess.Color) -> bool:
    p = board.piece_at(sq)
    if not p or p.piece_type != chess.PAWN or p.color != color:
        return False
    f = chess.square_file(sq)
    r = chess.square_rank(sq)
    enemy = not color
    enemy_pawns = board.pieces(chess.PAWN, enemy)
    for ep in enemy_pawns:
        ef = chess.square_file(ep)
        er = chess.square_rank(ep)
        if abs(ef - f) <= 1:
            if (color == chess.WHITE and er > r) or (color == chess.BLACK and er < r):
                return False
    return True


def _is_open_file(board: chess.Board, file_idx: int) -> bool:
    for r in range(8):
        p = board.piece_at(chess.square(file_idx, r))
        if p and p.piece_type == chess.PAWN:
            return False
    return True


def _is_semi_open_file(board: chess.Board, file_idx: int, color: chess.Color) -> bool:
    own_pawn = False
    enemy_pawn = False
    for r in range(8):
        p = board.piece_at(chess.square(file_idx, r))
        if p and p.piece_type == chess.PAWN:
            if p.color == color:
                own_pawn = True
            else:
                enemy_pawn = True
    return (not own_pawn) and enemy_pawn


def _detect_fork(board_after: chess.Board, move: chess.Move, mover_color: chess.Color) -> List[Tuple[int, str]]:
    """Detect enemy high-value/undefended pieces simultaneously attacked by the piece on move.to_square."""
    sq = move.to_square
    mover_piece = board_after.piece_at(sq)
    if not mover_piece or mover_piece.color != mover_color or mover_piece.piece_type == chess.KING:
        return []

    enemy = not mover_color
    mover_val = PIECE_VAL.get(mover_piece.piece_type, 1)
    # Don't claim a fork if the forking piece itself is simply hanging for free to a pawn/piece
    # unless it's giving check with another piece or attacking king + queen
    attacks = board_after.attacks(sq)
    targets: List[Tuple[int, str]] = []
    gives_king_check = False
    for tsq in attacks:
        tp = board_after.piece_at(tsq)
        if not tp or tp.color != enemy:
            continue
        tval = PIECE_VAL.get(tp.piece_type, 0)
        if tp.piece_type == chess.KING:
            gives_king_check = True
            targets.append((chess.KING, chess.square_name(tsq)))
        elif tval >= 3:
            is_undefended = not board_after.attackers(enemy, tsq)
            if tval > mover_val or is_undefended or (gives_king_check and tval >= 3):
                targets.append((tp.piece_type, chess.square_name(tsq)))
        elif tval == 1 and gives_king_check:
            continue

    if len(targets) >= 2:
        # Ensure at least one target is King or >= Rook/minor undefended
        if gives_king_check and any(pt != chess.KING for pt, _ in targets):
            return targets[:3]
        valuable = [t for t in targets if PIECE_VAL.get(t[0], 0) >= 3]
        if len(valuable) >= 2:
            # Filter out trivial forks if moved piece can immediately be captured profitably
            if board_after.turn == enemy:
                see = _static_exchange_gain(board_after, sq, enemy)
                if see >= mover_val and not gives_king_check:
                    return []
            return valuable[:3]
    return []


def _detect_pin(board_after: chess.Board, move: chess.Move, mover_color: chess.Color) -> Optional[Dict[str, Any]]:
    """Detect whether a sliding piece moving to move.to_square creates a pin against the enemy King or Queen."""
    sq = move.to_square
    mover_piece = board_after.piece_at(sq)
    if not mover_piece or mover_piece.piece_type not in (chess.BISHOP, chess.ROOK, chess.QUEEN):
        return None
    enemy = not mover_color
    enemy_king = board_after.king(enemy)

    # Absolute pin against the enemy king
    if enemy_king is not None:
        between = chess.between(sq, enemy_king)
        if between:
            # Check alignment (bishop/rook/queen attack ray)
            ray_ok = False
            f1, r1 = chess.square_file(sq), chess.square_rank(sq)
            f2, r2 = chess.square_file(enemy_king), chess.square_rank(enemy_king)
            if mover_piece.piece_type in (chess.ROOK, chess.QUEEN) and (f1 == f2 or r1 == r2):
                ray_ok = True
            if mover_piece.piece_type in (chess.BISHOP, chess.QUEEN) and abs(f1 - f2) == abs(r1 - r2):
                ray_ok = True
            if ray_ok:
                occupied = [s for s in chess.SquareSet(between) if board_after.piece_at(s) is not None]
                if len(occupied) == 1:
                    psq = occupied[0]
                    pp = board_after.piece_at(psq)
                    if pp and pp.color == enemy and pp.piece_type != chess.KING:
                        return {"pinned_pt": pp.piece_type, "pinned_sq": chess.square_name(psq), "against_pt": chess.KING}

    # Relative pin against enemy queen
    for qsq in board_after.pieces(chess.QUEEN, enemy):
        f1, r1 = chess.square_file(sq), chess.square_rank(sq)
        f2, r2 = chess.square_file(qsq), chess.square_rank(qsq)
        ray_ok = (
            (mover_piece.piece_type in (chess.ROOK, chess.QUEEN) and (f1 == f2 or r1 == r2))
            or (mover_piece.piece_type in (chess.BISHOP, chess.QUEEN) and abs(f1 - f2) == abs(r1 - r2))
        )
        if not ray_ok:
            continue
        occupied = [s for s in chess.SquareSet(chess.between(sq, qsq)) if board_after.piece_at(s) is not None]
        if len(occupied) == 1:
            psq = occupied[0]
            pp = board_after.piece_at(psq)
            if pp and pp.color == enemy and PIECE_VAL.get(pp.piece_type, 0) < 9:
                return {"pinned_pt": pp.piece_type, "pinned_sq": chess.square_name(psq), "against_pt": chess.QUEEN}
    return None


def _cheapest_attacker(board: chess.Board, color: chess.Color, sq: chess.Square) -> Optional[Tuple[int, str]]:
    atts = list(board.attackers(color, sq))
    if not atts:
        return None
    atts.sort(key=lambda a: PIECE_VAL.get(board.piece_at(a).piece_type, 99) if board.piece_at(a) else 99)
    ap = board.piece_at(atts[0])
    if not ap:
        return None
    return ap.piece_type, chess.square_name(atts[0])


def _detect_hung_piece(
    board_before: chess.Board,
    move: chess.Move,
    board_after: chess.Board,
    mover_color: chess.Color,
    refutation_uci: Optional[str] = None,
) -> Optional[Dict[str, Any]]:
    """Detect whether the moved piece stepped into a free capture or another valuable piece was left hanging."""
    enemy = not mover_color
    if board_after.turn != enemy:
        return None

    moved_piece_before = board_before.piece_at(move.from_square)
    captured_before = board_before.piece_at(move.to_square)
    cap_val = PIECE_VAL.get(captured_before.piece_type, 0) if captured_before else 0

    # 1. Moved piece itself hung on move.to_square
    mp = board_after.piece_at(move.to_square)
    if mp and mp.color == mover_color and mp.piece_type != chess.KING:
        see_loss = _static_exchange_gain(board_after, move.to_square, enemy)
        if see_loss - cap_val >= 2 or (mp.piece_type == chess.PAWN and see_loss >= 1 and not board_after.attackers(mover_color, move.to_square) and cap_val == 0):
            # Only treat pawn as "hung_moved_piece" if no better valuable hanging piece exists
            att = _cheapest_attacker(board_after, enemy, move.to_square)
            if PIECE_VAL.get(mp.piece_type, 0) >= 3 and see_loss - cap_val >= 2:
                return {
                    "kind": "hung_moved_piece",
                    "piece_pt": mp.piece_type,
                    "sq": chess.square_name(move.to_square),
                    "attacker_pt": att[0] if att else None,
                    "attacker_sq": att[1] if att else None,
                }

    # 2. Check target square of refutation first (most accurate!)
    if refutation_uci:
        try:
            rmv = chess.Move.from_uci(refutation_uci)
            target_p = board_after.piece_at(rmv.to_square)
            if target_p and target_p.color == mover_color and target_p.piece_type != chess.KING:
                see = _static_exchange_gain(board_after, rmv.to_square, enemy)
                if see >= 2:
                    att = board_after.piece_at(rmv.from_square)
                    return {
                        "kind": "hung_moved_piece" if rmv.to_square == move.to_square else "left_piece_hanging",
                        "piece_pt": target_p.piece_type,
                        "sq": chess.square_name(rmv.to_square),
                        "attacker_pt": att.piece_type if att else None,
                        "attacker_sq": chess.square_name(rmv.from_square),
                    }
        except Exception:
            pass

    # 3. Any other valuable own piece (>= 3) left hanging with SEE >= 2
    best_hung = None
    best_see = 0
    for sq in chess.SQUARES:
        if sq == move.to_square:
            continue
        p = board_after.piece_at(sq)
        if not p or p.color != mover_color or PIECE_VAL.get(p.piece_type, 0) < 3:
            continue
        see = _static_exchange_gain(board_after, sq, enemy)
        if see - cap_val >= 2 and see > best_see:
            att = _cheapest_attacker(board_after, enemy, sq)
            best_see = see
            best_hung = {
                "kind": "left_piece_hanging",
                "piece_pt": p.piece_type,
                "sq": chess.square_name(sq),
                "attacker_pt": att[0] if att else None,
                "attacker_sq": att[1] if att else None,
            }

    if best_hung:
        return best_hung

    # Fallback: moved pawn dropped for free
    if mp and moved_piece_before and mp.piece_type == chess.PAWN and cap_val == 0:
        if _static_exchange_gain(board_after, move.to_square, enemy) >= 1 and not board_after.attackers(mover_color, move.to_square):
            att = _cheapest_attacker(board_after, enemy, move.to_square)
            return {
                "kind": "hung_moved_piece",
                "piece_pt": chess.PAWN,
                "sq": chess.square_name(move.to_square),
                "attacker_pt": att[0] if att else None,
                "attacker_sq": att[1] if att else None,
            }
    return None


def _detect_refutation_tactic(
    board_after: chess.Board,
    refutation_uci: Optional[str],
    mover_color: chess.Color,
) -> Optional[Dict[str, Any]]:
    """Inspect opponent's refutation move on board_after."""
    if not refutation_uci:
        return None
    enemy = not mover_color
    try:
        rmv = chess.Move.from_uci(refutation_uci)
        if rmv not in board_after.legal_moves:
            return None
    except Exception:
        return None

    tmp = board_after.copy()
    target_before = tmp.piece_at(rmv.to_square)
    attacker_before = tmp.piece_at(rmv.from_square)
    gives_check = tmp.gives_check(rmv)
    tmp.push(rmv)

    if tmp.is_checkmate():
        return {"kind": "allows_mate"}

    # Fork by opponent's reply
    fork_targets = _detect_fork(tmp, rmv, enemy)
    if fork_targets:
        return {"kind": "allows_fork", "targets": fork_targets, "sq": chess.square_name(rmv.to_square)}

    # Pin by opponent's reply
    pin = _detect_pin(tmp, rmv, enemy)
    if pin:
        return {"kind": "allows_pin", **pin}

    # Check + attack on a piece or back rank
    if gives_check and target_before and PIECE_VAL.get(target_before.piece_type, 0) >= 3:
        return {"kind": "allows_check_capture", "target_pt": target_before.piece_type, "sq": chess.square_name(rmv.to_square)}

    # Back-rank intrusion
    own_back = 0 if mover_color == chess.WHITE else 7
    if (
        gives_check
        and attacker_before
        and attacker_before.piece_type in (chess.ROOK, chess.QUEEN)
        and chess.square_rank(rmv.to_square) == own_back
    ):
        return {"kind": "allows_back_rank", "sq": chess.square_name(rmv.to_square)}

    # Capture winning material
    if target_before and target_before.color == mover_color:
        see = _static_exchange_gain(board_after, rmv.to_square, enemy)
        if see >= 2:
            return {
                "kind": "allows_capture",
                "target_pt": target_before.piece_type,
                "sq": chess.square_name(rmv.to_square),
            }
    return None


def _detect_best_move_idea(
    board_before: chess.Board,
    best_uci: Optional[str],
    mover_color: chess.Color,
    after_eval_best_mate: Optional[int] = None,
) -> Optional[Dict[str, Any]]:
    """Inspect the engine's best move on board_before and describe its concrete chess idea."""
    if not best_uci:
        return None
    try:
        bmv = chess.Move.from_uci(best_uci)
        if bmv not in board_before.legal_moves:
            return None
    except Exception:
        return None

    enemy = not mover_color
    mp = board_before.piece_at(bmv.from_square)
    tp = board_before.piece_at(bmv.to_square)
    tmp = board_before.copy()
    is_castle = tmp.is_castling(bmv)
    gives_check = tmp.gives_check(bmv)
    is_promo = bmv.promotion is not None
    # Check if best move saves a hanging piece
    from_was_hung = False
    if mp and PIECE_VAL.get(mp.piece_type, 0) >= 3:
        if _static_exchange_gain(board_before, bmv.from_square, enemy) >= 2:
            from_was_hung = True

    tmp.push(bmv)
    if tmp.is_checkmate():
        return {"kind": "forces_mate"}
    if after_eval_best_mate is not None:
        sign_m = 1 if mover_color == chess.WHITE else -1
        if after_eval_best_mate * sign_m > 0:
            return {"kind": "forces_mate_in", "n": abs(after_eval_best_mate * sign_m)}
    if is_promo:
        return {"kind": "promotion", "sq": chess.square_name(bmv.to_square)}
    if tp and tp.color == enemy:
        see = _static_exchange_gain(board_before, bmv.to_square, mover_color)
        if see >= 2:
            return {"kind": "wins_piece", "target_pt": tp.piece_type, "sq": chess.square_name(bmv.to_square)}
    fork_t = _detect_fork(tmp, bmv, mover_color)
    if fork_t:
        return {"kind": "fork", "piece_pt": mp.piece_type if mp else None, "targets": fork_t, "sq": chess.square_name(bmv.to_square)}
    pin = _detect_pin(tmp, bmv, mover_color)
    if pin:
        return {"kind": "pin", "piece_pt": mp.piece_type if mp else None, **pin}
    if is_castle:
        return {"kind": "castle"}
    if from_was_hung and mp:
        return {"kind": "saves_piece", "piece_pt": mp.piece_type, "from_sq": chess.square_name(bmv.from_square), "sq": chess.square_name(bmv.to_square)}
    if mp and mp.piece_type == chess.ROOK:
        f = chess.square_file(bmv.to_square)
        r = chess.square_rank(bmv.to_square)
        seventh = (mover_color == chess.WHITE and r == 6) or (mover_color == chess.BLACK and r == 1)
        if seventh:
            return {"kind": "rook_7th", "sq": chess.square_name(bmv.to_square)}
        if _is_open_file(board_before, f):
            return {"kind": "open_file_rook", "file": chess.FILE_NAMES[f]}
    if mp and mp.piece_type in (chess.KNIGHT, chess.BISHOP):
        home_r = 0 if mover_color == chess.WHITE else 7
        if chess.square_rank(bmv.from_square) == home_r and chess.square_rank(bmv.to_square) != home_r:
            return {"kind": "develop", "piece_pt": mp.piece_type, "sq": chess.square_name(bmv.to_square)}
    if mp and mp.piece_type == chess.PAWN and _is_passed_pawn(tmp, bmv.to_square, mover_color):
        return {"kind": "passed_pawn", "sq": chess.square_name(bmv.to_square)}
    if bmv.to_square in CENTER_SQUARES:
        return {"kind": "center", "sq": chess.square_name(bmv.to_square)}
    if gives_check:
        return {"kind": "check"}
    return {"kind": "general", "piece_pt": mp.piece_type if mp else None, "sq": chess.square_name(bmv.to_square)}


def _format_best_idea(best_san: Optional[str], idea: Optional[Dict[str, Any]], lang: str) -> str:
    if not best_san:
        return ""
    if not idea:
        if lang == "en":
            return f"Better was **{best_san}**."
        if lang == "he":
            return f"עדיף היה **{best_san}**."
        return f"Лучше было **{best_san}**."

    k = idea["kind"]
    if lang == "en":
        m = {
            "forces_mate": f"**{best_san}** was forced checkmate!",
            "forces_mate_in": f"**{best_san}** leads to mate in {idea.get('n', 2)}!",
            "promotion": f"**{best_san}** promotes the pawn on {idea.get('sq')}.",
            "wins_piece": f"**{best_san}** wins the {_p_nom(idea.get('target_pt'), 'en')} on {idea.get('sq')}.",
            "fork": f"**{best_san}** sets up a decisive fork on {idea.get('sq')}.",
            "pin": f"**{best_san}** pins the {_p_nom(idea.get('pinned_pt'), 'en')} on {idea.get('pinned_sq')}.",
            "castle": f"**{best_san}** gets the king safe and brings the rook into play.",
            "saves_piece": f"**{best_san}** rescues the hanging {_p_nom(idea.get('piece_pt'), 'en')} from {idea.get('from_sq')}.",
            "rook_7th": f"**{best_san}** invades the 7th rank with the rook.",
            "open_file_rook": f"**{best_san}** activates the rook on the open {idea.get('file')}-file.",
            "develop": f"**{best_san}** develops the {_p_nom(idea.get('piece_pt'), 'en')} smoothly to {idea.get('sq')}.",
            "passed_pawn": f"**{best_san}** pushes the dangerous passed pawn.",
            "center": f"**{best_san}** fights directly for the center ({idea.get('sq')}).",
            "check": f"**{best_san}** delivers check with strong initiative.",
        }
        return m.get(k, f"Stronger was **{best_san}** to improve piece coordination.")

    if lang == "he":
        m = {
            "forces_mate": f"**{best_san}** היה מט כפוי!",
            "forces_mate_in": f"**{best_san}** מוביל למט ב-{idea.get('n', 2)}!",
            "promotion": f"**{best_san}** מכתיר את הרגלי ב-{idea.get('sq')}.",
            "wins_piece": f"**{best_san}** זוכה ב{_p_nom(idea.get('target_pt'), 'he')} ב-{idea.get('sq')}.",
            "fork": f"**{best_san}** יוצר מזלג מכריע ב-{idea.get('sq')}.",
            "pin": f"**{best_san}** מרתק את ה{_p_nom(idea.get('pinned_pt'), 'he')} ב-{idea.get('pinned_sq')}.",
            "castle": f"**{best_san}** מגן על המלך ומכניס את הצריח למשחק.",
            "saves_piece": f"**{best_san}** מציל את ה{_p_nom(idea.get('piece_pt'), 'he')} מ-{idea.get('from_sq')}.",
            "rook_7th": f"**{best_san}** חודר עם הצריח לשורה השביעית.",
            "open_file_rook": f"**{best_san}** מפעיל את הצריח בטור הפתוח {idea.get('file')}.",
            "develop": f"**{best_san}** מפתח את ה{_p_nom(idea.get('piece_pt'), 'he')} ל-{idea.get('sq')}.",
            "passed_pawn": f"**{best_san}** מקדם את הרגלי החופשי המסוכן.",
            "center": f"**{best_san}** תופס שליטה במרכז ({idea.get('sq')}).",
            "check": f"**{best_san}** נותן שח עם יוזמה.",
        }
        return m.get(k, f"עדיף היה **{best_san}** לשיפור תיאום הכלים.")

    m = {
        "forces_mate": f"**{best_san}** сразу ставил мат!",
        "forces_mate_in": f"**{best_san}** вёл к форсированному мату в {idea.get('n', 2)} ход(а)!",
        "promotion": f"**{best_san}** проводил пешку на {idea.get('sq')} с превращением.",
        "wins_piece": f"**{best_san}** забирал {_p_acc(idea.get('target_pt'), 'ru')} на {idea.get('sq')}.",
        "fork": f"**{best_san}** наносил вилку с поля {idea.get('sq')}.",
        "pin": f"**{best_san}** связывал {_p_acc(idea.get('pinned_pt'), 'ru')} на {idea.get('pinned_sq')}.",
        "castle": f"**{best_san}** уводил короля в безопасную рокировку и включал ладью.",
        "saves_piece": f"**{best_san}** спасал {_p_acc(idea.get('piece_pt'), 'ru')} из-под удара на {idea.get('from_sq')}.",
        "rook_7th": f"**{best_san}** вторгался ладьёй на обжорный ряд ({idea.get('sq')}).",
        "open_file_rook": f"**{best_san}** выводил ладью на открытую вертикаль {idea.get('file')}.",
        "develop": f"**{best_san}** активно развивал {_p_acc(idea.get('piece_pt'), 'ru')} на {idea.get('sq')}.",
        "passed_pawn": f"**{best_san}** толкал вперёд опасную проходную пешку.",
        "center": f"**{best_san}** захватывал контроль над центром ({idea.get('sq')}).",
        "check": f"**{best_san}** объявлял сильный шах с инициативой.",
    }
    return m.get(k, f"Точнее было сыграть **{best_san}** — улучшает координацию фигур.")


def _count_undeveloped_minors(board: chess.Board, color: chess.Color) -> int:
    home_r = 0 if color == chess.WHITE else 7
    cnt = 0
    for pt in (chess.KNIGHT, chess.BISHOP):
        for sq in board.pieces(pt, color):
            if chess.square_rank(sq) == home_r:
                cnt += 1
    return cnt


def _detect_played_positional_motif(
    board_before: chess.Board,
    move: chess.Move,
    board_after: chess.Board,
    mover_color: chess.Color,
    cls_key: str,
) -> Tuple[str, Dict[str, Any]]:
    enemy = not mover_color
    mp = board_before.piece_at(move.from_square)
    tp = board_before.piece_at(move.to_square)
    pt = mp.piece_type if mp else None
    to_sq = chess.square_name(move.to_square)
    from_sq = chess.square_name(move.from_square)

    if board_after.is_checkmate():
        return "delivered_checkmate", {}
    if cls_key == "brilliant":
        return "sacrifice", {"piece_pt": pt, "sq": to_sq}
    if move.promotion is not None:
        return "promotion", {"promo_pt": move.promotion, "sq": to_sq}
    if board_before.is_castling(move):
        if chess.square_file(move.to_square) == 6:
            return "castle_kingside", {}
        return "castle_queenside", {}

    fork_t = _detect_fork(board_after, move, mover_color)
    if fork_t:
        return "fork", {"piece_pt": pt, "sq": to_sq, "targets": fork_t}

    if tp and tp.color == enemy:
        see_win = _static_exchange_gain(board_before, move.to_square, mover_color)
        if see_win >= 2:
            return "won_material", {"target_pt": tp.piece_type, "sq": to_sq, "piece_pt": pt}

    pin = _detect_pin(board_after, move, mover_color)
    if pin:
        return "pin", {"piece_pt": pt, "sq": to_sq, **pin}

    # Saved a hanging piece
    if mp and PIECE_VAL.get(mp.piece_type, 0) >= 3:
        if _static_exchange_gain(board_before, move.from_square, enemy) >= 2:
            if _static_exchange_gain(board_after, move.to_square, enemy) <= 0:
                return "saved_piece", {"piece_pt": pt, "from_sq": from_sq, "sq": to_sq}

    # Simplification trade when materially ahead
    if tp and tp.color == enemy and tp.piece_type in (chess.QUEEN, chess.ROOK, chess.BISHOP, chess.KNIGHT):
        my_mat = sum(len(board_before.pieces(p, mover_color)) * v for p, v in PIECE_VAL.items() if p != chess.KING)
        en_mat = sum(len(board_before.pieces(p, enemy)) * v for p, v in PIECE_VAL.items() if p != chess.KING)
        if my_mat >= en_mat + 2 and PIECE_VAL.get(tp.piece_type, 0) >= 3:
            return "simplification", {"target_pt": tp.piece_type, "sq": to_sq}

    # Rook on open / semi-open file or 7th rank
    if pt == chess.ROOK:
        f = chess.square_file(move.to_square)
        r = chess.square_rank(move.to_square)
        if (mover_color == chess.WHITE and r == 6) or (mover_color == chess.BLACK and r == 1):
            return "rook_7th", {"sq": to_sq}
        if _is_open_file(board_after, f):
            return "open_file_rook", {"file": chess.FILE_NAMES[f], "sq": to_sq}
        if _is_semi_open_file(board_after, f, mover_color):
            return "semi_open_rook", {"file": chess.FILE_NAMES[f], "sq": to_sq}

    # Passed pawn advance
    if pt == chess.PAWN and _is_passed_pawn(board_after, move.to_square, mover_color):
        r = chess.square_rank(move.to_square)
        if (mover_color == chess.WHITE and r >= 4) or (mover_color == chess.BLACK and r <= 3):
            return "passed_pawn", {"sq": to_sq}

    # Endgame king centralization
    if pt == chess.KING and len(board_after.piece_map()) <= 12:
        return "king_activity_endgame", {"sq": to_sq}

    # Early queen sortie
    if pt == chess.QUEEN and board_before.fullmove_number <= 7 and _count_undeveloped_minors(board_before, mover_color) >= 2:
        return "early_queen", {"sq": to_sq}

    # F-pawn push or castled shield break weakening king
    if pt == chess.PAWN:
        f = chess.square_file(move.from_square)
        if f == 5 and board_before.fullmove_number <= 12 and not board_before.is_castling(move):
            return "king_exposed", {"sq": to_sq}
        ksq = board_before.king(mover_color)
        if ksq is not None:
            kf = chess.square_file(ksq)
            if abs(f - kf) <= 1 and chess.square_rank(move.to_square) in (2, 5) and f in (6, 7, 0, 1):
                if board_before.fullmove_number >= 10:
                    return "prophylaxis_luft", {"sq": to_sq}

    # Fianchetto
    if pt == chess.BISHOP and move.to_square in (chess.G2, chess.B2, chess.G7, chess.B7):
        return "fianchetto", {"sq": to_sq}

    # Piece development
    if pt in (chess.KNIGHT, chess.BISHOP):
        home_r = 0 if mover_color == chess.WHITE else 7
        if chess.square_rank(move.from_square) == home_r and chess.square_rank(move.to_square) != home_r:
            if pt == chess.BISHOP and move.to_square in (chess.C4, chess.C5):
                target_sq = "f7" if mover_color == chess.WHITE else "f2"
                return "develop_f7", {"piece_pt": pt, "sq": to_sq, "target_sq": target_sq}
            return "development", {"piece_pt": pt, "sq": to_sq}

    # Central control
    if move.to_square in CENTER_SQUARES and pt == chess.PAWN:
        return "center_control", {"sq": to_sq}
    if board_after.is_check():
        return "check_initiative", {"piece_pt": pt, "sq": to_sq}
    if move.to_square in CENTER_SQUARES and pt in (chess.KNIGHT, chess.BISHOP):
        return "center_piece", {"piece_pt": pt, "sq": to_sq}

    return "solid_move", {"piece_pt": pt, "sq": to_sq}


def _describe_positive_motif(motif: str, data: Dict[str, Any], san: str, opening_name: str, lang: str) -> str:
    sq = data.get("sq", "")
    pt = data.get("piece_pt")
    if lang == "en":
        if motif == "delivered_checkmate":
            return f"**{san}** — checkmate! Clean finish."
        if motif == "sacrifice":
            return f"Stunning {_p_nom(pt, 'en')} sacrifice on {sq} — taking it backfires tactically!"
        if motif == "promotion":
            return f"Pawn promotion to {_p_nom(data.get('promo_pt'), 'en')} on {sq} — huge material swing."
        if motif == "castle_kingside":
            return "Kingside castling tucks the king away safely and activates the rook."
        if motif == "castle_queenside":
            return "Queenside castling gets the king safe and aims the rook right at the center."
        if motif == "fork":
            names = " and ".join(_p_nom(p, "en") for p, _ in data.get("targets", [])[:2])
            return f"Sharp fork with the {_p_nom(pt, 'en')} on {sq} — hitting {names} at once!"
        if motif == "won_material":
            return f"**{san}** grabs the {_p_nom(data.get('target_pt'), 'en')} on {sq} and nets material."
        if motif == "pin":
            return f"Smart pin on {data.get('pinned_sq')}: the {_p_nom(data.get('pinned_pt'), 'en')} is tied to the {_p_nom(data.get('against_pt'), 'en')}."
        if motif == "saved_piece":
            return f"Alert defense — saves the {_p_nom(pt, 'en')} from {data.get('from_sq')} and repositions to {sq}."
        if motif == "simplification":
            return f"Practical trade on {sq} — up material, simplifying takes away counterplay."
        if motif == "rook_7th":
            return f"Rook invades the 7th rank ({sq}), cramping the opponent's king and pawns."
        if motif == "open_file_rook":
            return f"Rook claims the open {data.get('file')}-file with real pressure."
        if motif == "semi_open_rook":
            return f"Rook lines up on the semi-open {data.get('file')}-file eyeing the enemy camp."
        if motif == "passed_pawn":
            return f"Pushing the passed pawn to {sq} creates a dangerous threat the opponent must stop."
        if motif == "king_activity_endgame":
            return f"In the endgame the king is a fighter — centralizing to {sq} is spot on."
        if motif == "prophylaxis_luft":
            return f"Useful prophylactic pawn move ({san}) — gives the king breathing room against back-rank ideas."
        if motif == "fianchetto":
            return f"Bishop fianchettoes onto {sq}, eyeing the long diagonal."
        if motif == "develop_f7":
            return f"Bishop comes out to {sq} putting direct pressure on the weak {data.get('target_sq')} square."
        if motif == "development":
            return f"Smooth development: the {_p_nom(pt, 'en')} joins the game on an active square ({sq})."
        if motif == "center_control":
            return f"Claims space right in the center with the pawn on {sq}."
        if motif == "center_piece":
            return f"The {_p_nom(pt, 'en')} lands on a commanding central outpost ({sq})."
        if motif == "check_initiative":
            return f"Check with tempo ({san}), keeping the opponent on the back foot."
        if opening_name:
            return f"Solid move ({san}) matching the ideas of {opening_name}."
        return f"Clean, accurate move ({san}) keeping the position under control."

    if lang == "he":
        if motif == "delivered_checkmate":
            return f"**{san}** — מט! סיום נקי ומדויק."
        if motif == "sacrifice":
            return f"הקרבת {_p_nom(pt, 'he')} מדהימה ב-{sq} — לקחת אותה מסוכן מאוד טקטית!"
        if motif == "promotion":
            return f"הכתרת רגלי ל{_p_nom(data.get('promo_pt'), 'he')} ב-{sq} — יתרון חומרי מכריע."
        if motif == "castle_kingside":
            return "הצרחה קצרה: המלך נכנס למחסה בטוח והצריח נכנס למשחק."
        if motif == "castle_queenside":
            return "הצרחה ארוכה: המלך בטוח והצריח פועל ישר על המרכז."
        if motif == "fork":
            names = " ו".join(_p_nom(p, "he") for p, _ in data.get("targets", [])[:2])
            return f"מזלג חד עם ה{_p_nom(pt, 'he')} ב-{sq} — תוקף את {names} בו-זמנית!"
        if motif == "won_material":
            return f"**{san}** לוקח את ה{_p_nom(data.get('target_pt'), 'he')} ב-{sq} וזוכה בחומר."
        if motif == "pin":
            return f"ריתוק חכם ב-{data.get('pinned_sq')}: ה{_p_nom(data.get('pinned_pt'), 'he')} תקוע מול ה{_p_nom(data.get('against_pt'), 'he')}."
        if motif == "saved_piece":
            return f"הצלה עירנית — ה{_p_nom(pt, 'he')} בורח מאיום ב-{data.get('from_sq')} אל {sq}."
        if motif == "simplification":
            return f"החלפה חכמה ב-{sq} — ביתרון חומרי הפשטה מונעת מהיריב משחק נגד."
        if motif == "rook_7th":
            return f"הצריח פולש לשורה השביעית ({sq}) ולוחץ על היריב."
        if motif == "open_file_rook":
            return f"הצריח משתלט על הטור הפתוח {data.get('file')}."
        if motif == "semi_open_rook":
            return f"הצריח עובר לטור חצי-פתוח {data.get('file')} ובונה לחץ."
        if motif == "passed_pawn":
            return f"דחיפת הרגלי החופשי ל-{sq} יוצרת איום מסוכן."
        if motif == "king_activity_endgame":
            return f"בסיום המלך הוא כלי פעיל — התקרבות למרכז ({sq}) מדויקת."
        if motif == "prophylaxis_luft":
            return f"מהלך זהירות טוב ({san}) — פותח פתח אוורור למלך נגד מט בשורה האחורית."
        if motif == "fianchetto":
            return f"הרץ יוצא ב-{sq} ושולט באלכסון הארוך."
        if motif == "develop_f7":
            return f"הרץ יוצא ל-{sq} ולוחץ ישר על הנקודה החלשה {data.get('target_sq')}."
        if motif == "development":
            return f"פיתוח נקי: ה{_p_nom(pt, 'he')} נכנס לקרב בערוגה פעילה ({sq})."
        if motif == "center_control":
            return f"תופס שטח במרכז עם הרגלי ב-{sq}."
        if motif == "center_piece":
            return f"ה{_p_nom(pt, 'he')} מתבסס במרכז ({sq}) ושולט בלוח."
        if motif == "check_initiative":
            return f"שח עם טמפו ({san}), שומר את היוזמה בידך."
        return f"מהלך יציב ומדויק ({san}) ששומר על העמדה בשליטה."

    # Russian
    if motif == "delivered_checkmate":
        return f"**{san}** — мат! Чёткая точка в партии."
    if motif == "sacrifice":
        return f"Красивая жертва {_p_gen(pt, 'ru')} на {sq} — принять её оказывается смертельно опасно!"
    if motif == "promotion":
        return f"Превращение пешки в {_p_acc(data.get('promo_pt'), 'ru')} на {sq} — решающий перевес."
    if motif == "castle_kingside":
        return "Короткая рокировка: король уходит в безопасное укрытие, а ладья подключается в игру."
    if motif == "castle_queenside":
        return "Длинная рокировка: король в безопасности, а ладья сразу встаёт на центральную линию."
    if motif == "fork":
        names = " и ".join(_p_acc(p, "ru") for p, _ in data.get("targets", [])[:2])
        return f"Вилка {_p_inst(pt, 'ru')} на {sq} — под ударом сразу {names}!"
    if motif == "won_material":
        return f"**{san}** забирает {_p_acc(data.get('target_pt'), 'ru')} на {sq} и выигрывает материал."
    if motif == "pin":
        verb = _ru_pinned_verb(data.get("pinned_pt"))
        return f"Умная связка: {_p_nom(data.get('pinned_pt'), 'ru')} на {data.get('pinned_sq')} {verb} к {_p_dat(data.get('against_pt'), 'ru')}."
    if motif == "saved_piece":
        return f"Вовремя убрал {_p_acc(pt, 'ru')} из-под боя с {data.get('from_sq')} на безопасное поле {sq}."
    if motif == "simplification":
        return f"Грамотное упрощение на {sq}: при лишнем материале размены гасят контригру соперника."
    if motif == "rook_7th":
        return f"Ладья врывается на предпоследнюю горизонталь ({sq}) и зажимает лагерь соперника."
    if motif == "open_file_rook":
        return f"Ладья захватывает открытую вертикаль {data.get('file')} и даёт сильное давление."
    if motif == "semi_open_rook":
        return f"Ладья встаёт на полуоткрытую линию {data.get('file')}, готовя давление."
    if motif == "passed_pawn":
        return f"Продвижение проходной пешки на {sq} создаёт реальную угрозу превращения."
    if motif == "king_activity_endgame":
        return f"В эндшпиле король становится боевой фигурой — выход на {sq} очень кстати."
    if motif == "prophylaxis_luft":
        return f"Полезная профилактика ({san}) — «форточка» защищает короля от мата по последней линии."
    if motif == "fianchetto":
        return f"Слон выходит на фианкетто ({sq}) и контролирует большую диагональ."
    if motif == "develop_f7":
        return f"Слон встаёт на {sq} и сразу прицеливается к самому слабому полю {data.get('target_sq')}."
    if motif == "development":
        return f"Гармоничное развитие: {_p_nom(pt, 'ru')} выходит на активную позицию ({sq})."
    if motif == "center_control":
        return f"Борьба за центр: пешка захватывает важное пространство на {sq}."
    if motif == "center_piece":
        return f"{_p_nom(pt, 'ru').capitalize()} занимает командный форпост в центре ({sq})."
    if motif == "check_initiative":
        return f"Шах с темпом ({san}) — сопернику приходится тратить ход на защиту."
    if opening_name:
        return f"Надёжный ход ({san}) в духе линии «{opening_name}» — все фигуры в порядке."
    return f"Грамотный, собранный ход ({san}): позиция под полным контролем."


def extract_move_insight(
    board_before: chess.Board,
    played_move: chess.Move,
    board_after: chess.Board,
    played_san: str,
    best_uci: Optional[str],
    best_san: Optional[str],
    refutation_uci: Optional[str],
    refutation_san: Optional[str],
    cls: Dict[str, Any],
    cp_loss: int,
    before_eval: Optional[Dict[str, Any]] = None,
    after_eval: Optional[Dict[str, Any]] = None,
    opening_info: Optional[Dict[str, Any]] = None,
    lang: str = "ru",
) -> Dict[str, Any]:
    l = norm_lang(lang)
    mover_color = board_before.turn
    cls_key = cls["key"]
    moved_piece = board_before.piece_at(played_move.from_square)
    target_piece = board_before.piece_at(played_move.to_square)
    to_sq = chess.square_name(played_move.to_square)
    pawns_lost = round(max(0, int(cp_loss)) / 100.0, 1)
    win_loss = float(cls.get("win_loss", 0.0))
    in_book_now = bool((opening_info or {}).get("in_book"))
    opening_name = (opening_info or {}).get("name", "") if ((opening_info or {}).get("detected") and in_book_now) else ""

    motif, mdata = _detect_played_positional_motif(board_before, played_move, board_after, mover_color, cls_key)
    best_idea = _detect_best_move_idea(board_before, best_uci, mover_color, (before_eval or {}).get("mate"))
    best_txt = _format_best_idea(best_san, best_idea, l) if best_san and best_uci != played_move.uci() else ""

    voice_bucket = "best_solid"
    fact_text = ""
    tip_text = ""

    # ---------- 1. BOOK ----------
    if cls_key == "book":
        voice_bucket = "book"
        if l == "en":
            fact_text = f"Book theory ({played_san})" + (f" in {opening_name}." if opening_name else ".")
            tip_text = "Keep developing minor pieces and prepare to castle."
        elif l == "he":
            fact_text = f"תיאוריה מוכרת ({played_san})" + (f" ב{opening_name}." if opening_name else ".")
            tip_text = "המשך בפיתוח כלים והכן הצרחה."
        else:
            fact_text = f"Чистая теория ({played_san})" + (f" — «{opening_name}»." if opening_name else ".")
            tip_text = "Развивай лёгкие фигуры и готовь рокировку, не выводи ферзя рано."

    # ---------- 2. BRILLIANT / GREAT / BEST / EXCELLENT / GOOD ----------
    elif cls_key in ("brilliant", "great", "best", "excellent", "good"):
        if cls_key == "great" and motif == "solid_move":
            fact_text = (
                f"Sharp, decisive move ({played_san}) — the only line that keeps the advantage!" if l == "en"
                else (f"מהלך חד ומכריע ({played_san}) — הקו היחיד ששומר על היתרון!" if l == "he"
                      else f"Острый, единственный точный ход ({played_san}) — остальные варианты сильно хуже!")
            )
        else:
            fact_text = _describe_positive_motif(motif, mdata, played_san, opening_name, l)
        if cls_key == "brilliant":
            voice_bucket = "brilliant"
        elif cls_key == "great":
            voice_bucket = "great"
        elif motif in ("delivered_checkmate",):
            voice_bucket = "mate_win"
        elif motif in ("fork", "won_material", "pin", "promotion"):
            voice_bucket = "tactic_win"
        elif motif in ("castle_kingside", "castle_queenside"):
            voice_bucket = "castle"
        elif motif in ("rook_7th", "open_file_rook", "semi_open_rook", "passed_pawn", "simplification", "king_activity_endgame", "fianchetto", "prophylaxis_luft", "develop_f7"):
            voice_bucket = "positional_good"
        else:
            voice_bucket = "best_solid"

        if cls_key in ("excellent", "good") and best_san and best_uci != played_move.uci() and win_loss >= 2.0:
            if l == "en":
                tip_text = f"Engine also liked **{best_san}** slightly more."
            elif l == "he":
                tip_text = f"המנוע אהב מעט יותר גם את **{best_san}**."
            else:
                tip_text = f"Чуть острее ещё был ход **{best_san}**."

    # ---------- 3. MISS / INACCURACY / MISTAKE / BLUNDER ----------
    else:
        hung = _detect_hung_piece(board_before, played_move, board_after, mover_color, refutation_uci)
        ref_tactic = _detect_refutation_tactic(board_after, refutation_uci, mover_color)

        # Check mate blunder
        sign_m = 1 if mover_color == chess.WHITE else -1
        am = (after_eval or {}).get("mate")
        bm = (before_eval or {}).get("mate")
        enemy_mates_now = am is not None and am * sign_m < 0
        enemy_mated_before = bm is not None and bm * sign_m < 0

        if cls_key == "miss":
            voice_bucket = "miss"
            if best_txt:
                if l == "en":
                    fact_text = f"A big chance slipped away on {played_san}: {best_txt}"
                elif l == "he":
                    fact_text = f"הזדמנות גדולה חמקה עם {played_san}: {best_txt}"
                else:
                    fact_text = f"После {played_san} упущен сильный шанс: {best_txt}"
            else:
                fact_text = (
                    f"Missed a strong tactical chance with {played_san}." if l == "en"
                    else (f"הוחמצה הזדמנות טקטית עם {played_san}." if l == "he" else f"После {played_san} упущена выгодная возможность.")
                )
            tip_text = best_txt
        elif enemy_mates_now and not enemy_mated_before:
            voice_bucket = "blunder_mate"
            n = abs(am * sign_m)
            if l == "en":
                fact_text = f"**{played_san}** walks into forced mate in {n}!" + (f" {best_txt}" if best_txt else "")
                tip_text = f"Look at **{refutation_san}** — always check enemy checks first!" if refutation_san else best_txt
            elif l == "he":
                fact_text = f"**{played_san}** מאפשר מט כפוי ב-{n}!" + (f" {best_txt}" if best_txt else "")
                tip_text = f"בדוק את **{refutation_san}** — תמיד סרוק שחים קודם!" if refutation_san else best_txt
            else:
                fact_text = f"После **{played_san}** соперник ставит форсированный мат в {n}!" + (f" {best_txt}" if best_txt else "")
                tip_text = f"Опасный ответ — **{refutation_san}**. Перед ходом всегда проверяй шахи!" if refutation_san else best_txt
            motif = "allows_mate"
        elif hung and cls_key in ("mistake", "blunder"):
            voice_bucket = "blunder_hang" if cls_key == "blunder" else "mistake"
            p_acc = _p_acc(hung["piece_pt"], l)
            p_nom = _p_nom(hung["piece_pt"], l)
            att_pt = hung.get("attacker_pt")
            att_sq = hung.get("attacker_sq")
            if hung["kind"] == "hung_moved_piece":
                if l == "en":
                    by = f" by the {_p_nom(att_pt, 'en')} on {att_sq}" if att_pt and att_sq else ""
                    fact_text = f"**{played_san}** hangs the {p_nom} on {hung['sq']}{by}."
                elif l == "he":
                    by = f" על ידי ה{_p_nom(att_pt, 'he')} מ-{att_sq}" if att_pt and att_sq else ""
                    fact_text = f"**{played_san}** מפקיר את ה{p_nom} ב-{hung['sq']}{by}."
                else:
                    by = f" ({_p_nom(att_pt, 'ru')} с {att_sq})" if att_pt and att_sq else ""
                    fact_text = f"Подставил {p_acc} на {hung['sq']}{by}."
                motif = "hung_moved_piece"
            else:
                if l == "en":
                    by = f" to the {_p_nom(att_pt, 'en')} on {att_sq}" if att_pt and att_sq else ""
                    fact_text = f"**{played_san}** leaves the {p_nom} on {hung['sq']} undefended{by}."
                elif l == "he":
                    by = f" מול ה{_p_nom(att_pt, 'he')} ב-{att_sq}" if att_pt and att_sq else ""
                    fact_text = f"**{played_san}** משאיר את ה{p_nom} ב-{hung['sq']} ללא הגנה{by}."
                else:
                    by = f" — его бьёт {_p_nom(att_pt, 'ru')} с {att_sq}" if att_pt and att_sq else ""
                    fact_text = f"Фигура осталась без присмотра: {p_nom} на {hung['sq']}{by}."
                motif = "left_piece_hanging"
            if best_txt:
                fact_text += " " + best_txt
            tip_text = best_txt
        elif ref_tactic and ref_tactic["kind"] == "allows_fork":
            voice_bucket = "blunder_hang" if cls_key == "blunder" else "mistake"
            motif = "allows_fork"
            ref_lbl = f"**{refutation_san}**" if refutation_san else ""
            if l == "en":
                fact_text = f"**{played_san}** allows a nasty fork {ref_lbl} on {ref_tactic['sq']}."
            elif l == "he":
                fact_text = f"**{played_san}** מאפשר מזלג כואב {ref_lbl} ב-{ref_tactic['sq']}."
            else:
                fact_text = f"После **{played_san}** соперник наносит вилку {ref_lbl} с поля {ref_tactic['sq']}."
            if best_txt:
                fact_text += " " + best_txt
            tip_text = best_txt
        elif ref_tactic and ref_tactic["kind"] == "allows_pin":
            voice_bucket = "mistake" if cls_key != "blunder" else "blunder_hang"
            motif = "allows_pin"
            ref_lbl = f"**{refutation_san}**" if refutation_san else ""
            if l == "en":
                fact_text = f"**{played_san}** walks into a pin after {ref_lbl} against the {_p_nom(ref_tactic.get('pinned_pt'), 'en')} on {ref_tactic.get('pinned_sq')}."
            elif l == "he":
                fact_text = f"**{played_san}** נכנס לריתוק אחרי {ref_lbl} על ה{_p_nom(ref_tactic.get('pinned_pt'), 'he')} ב-{ref_tactic.get('pinned_sq')}."
            else:
                fact_text = f"После **{played_san}** возникает неприятная связка {ref_lbl} на {_p_acc(ref_tactic.get('pinned_pt'), 'ru')} ({ref_tactic.get('pinned_sq')})."
            if best_txt:
                fact_text += " " + best_txt
            tip_text = best_txt
        elif ref_tactic and ref_tactic["kind"] == "allows_back_rank":
            voice_bucket = "blunder_mate" if cls_key == "blunder" else "mistake"
            motif = "allows_back_rank"
            if l == "en":
                fact_text = f"**{played_san}** exposes the back rank to **{refutation_san}**!"
            elif l == "he":
                fact_text = f"**{played_san}** חושף את השורה האחורית מול **{refutation_san}**!"
            else:
                fact_text = f"После **{played_san}** соперник прорывается по последней горизонтали ходом **{refutation_san}**!"
            if best_txt:
                fact_text += " " + best_txt
            tip_text = best_txt
        elif motif == "early_queen":
            voice_bucket = "inaccuracy" if cls_key == "inaccuracy" else "mistake"
            if l == "en":
                fact_text = f"The queen came out too early on {to_sq} — enemy pieces will chase it with tempo."
            elif l == "he":
                fact_text = f"המלכה יצאה מוקדם מדי ל-{to_sq} — היריב ירדוף אחריה עם טמפו."
            else:
                fact_text = f"Ферзь вышел рановато на {to_sq} — соперник сможет гонять его с темпом."
            if best_txt:
                fact_text += " " + best_txt
            tip_text = best_txt
        elif motif == "king_exposed":
            voice_bucket = "inaccuracy" if cls_key == "inaccuracy" else "mistake"
            if l == "en":
                fact_text = f"Pushing **{played_san}** opens a weak diagonal toward your king."
            elif l == "he":
                fact_text = f"הדחיפה **{played_san}** פותחת אלכסון מסוכן מול המלך שלך."
            else:
                fact_text = f"Ход пешкой **{played_san}** ослабляет диагональ к твоему королю."
            if best_txt:
                fact_text += " " + best_txt
            tip_text = best_txt
        else:
            voice_bucket = "inaccuracy" if cls_key == "inaccuracy" else ("mistake" if cls_key == "mistake" else "blunder_hang")
            ref_part = ""
            if refutation_san and cls_key in ("mistake", "blunder"):
                if l == "en":
                    ref_part = f" Opponent hits back with **{refutation_san}**."
                elif l == "he":
                    ref_part = f" היריב משיב חזק עם **{refutation_san}**."
                else:
                    ref_part = f" Неприятный ответ соперника — **{refutation_san}**."
            if l == "en":
                head = "Slightly loose" if cls_key == "inaccuracy" else ("Costs initiative" if cls_key == "mistake" else "Heavy drop")
                fact_text = f"{head} after **{played_san}** (-{pawns_lost:.1f}).{ref_part}"
            elif l == "he":
                head = "מעט לא מדויק" if cls_key == "inaccuracy" else ("פוגע בעמדה" if cls_key == "mistake" else "טעות כבדה")
                fact_text = f"{head} אחרי **{played_san}** (-{pawns_lost:.1f}).{ref_part}"
            else:
                head = "Чуть неточно" if cls_key == "inaccuracy" else ("Теряется темп и позиция" if cls_key == "mistake" else "Серьёзная потеря позиции")
                fact_text = f"{head} после **{played_san}** (-{pawns_lost:.1f}).{ref_part}"
            if best_txt:
                fact_text += " " + best_txt
            tip_text = best_txt

    return {
        "cls_key": cls_key,
        "motif": motif,
        "voice_bucket": voice_bucket,
        "san": played_san,
        "best_san": best_san,
        "refutation_san": refutation_san,
        "piece": _p_nom(moved_piece.piece_type if moved_piece else None, l),
        "target_piece": _p_nom(target_piece.piece_type if target_piece else None, l) if target_piece else None,
        "to_sq": to_sq,
        "pawns_lost": pawns_lost,
        "win_loss": round(win_loss, 1),
        "opening_name": opening_name,
        "fact_text": fact_text.strip(),
        "tip_text": tip_text.strip(),
    }
