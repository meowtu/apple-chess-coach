"""Coach Apple — Multilingual (RU / EN / HE) Pedagogical Chess Coaching Engine."""
from __future__ import annotations

from typing import Any, Dict, List, Optional
import chess

from .i18n import COACH_STRINGS, norm_lang


def generate_coach_commentary(
    board: chess.Board,
    player_color: chess.Color,
    last_move_classification: Optional[Dict[str, Any]],
    last_move_san: Optional[str],
    best_move_before_san: Optional[str],
    opening_info: Dict[str, Any],
    threats: Dict[str, Any],
    engine_eval: Dict[str, Any],
    applenet_pred: Dict[str, Any],
    is_player_turn: bool,
    last_mover_was_player: bool,
    lang: str = "ru",
    last_move_insight: Optional[Dict[str, Any]] = None,
) -> Dict[str, Any]:
    s = COACH_STRINGS[norm_lang(lang)]
    mood = "happy"
    headline = s["your_turn"]
    message = ""
    tip = ""
    can_retry = False
    insight_out: Optional[Dict[str, Any]] = last_move_insight

    if board.is_game_over():
        outcome = board.outcome()
        if outcome and outcome.winner == player_color:
            return {
                "mood": "brilliant",
                "headline": s["win_head"],
                "message": s["win_msg"],
                "tip": s["win_tip"],
                "can_retry": False,
                "insight": {"voice_bucket": "game_over_win", "fact_text": s["win_msg"], "tip_text": s["win_tip"]},
            }
        elif outcome and outcome.winner is not None:
            return {
                "mood": "alert",
                "headline": s["loss_head"],
                "message": s["loss_msg"],
                "tip": s["loss_tip"],
                "can_retry": False,
                "insight": {"voice_bucket": "game_over_loss", "fact_text": s["loss_msg"], "tip_text": s["loss_tip"]},
            }
        else:
            return {
                "mood": "happy",
                "headline": s["draw_head"],
                "message": s["draw_msg"],
                "tip": s["draw_tip"],
                "can_retry": False,
                "insight": {"voice_bucket": "game_over_draw", "fact_text": s["draw_msg"], "tip_text": s["draw_tip"]},
            }

    if last_mover_was_player and last_move_classification:
        key = last_move_classification["key"]
        best_hint = s["best_hint_tpl"].format(best=best_move_before_san) if best_move_before_san else ""

        if key == "brilliant":
            mood = "brilliant"
            headline = s["brilliant_head"].format(san=last_move_san)
            message = s["brilliant_msg"]
        elif key == "great":
            mood = "brilliant"
            headline = s["great_head"].format(san=last_move_san)
            message = s["great_msg"]
        elif key == "book":
            mood = "happy"
            headline = s["book_head"].format(san=last_move_san)
            message = s["book_msg"].format(opening=opening_info.get("name", ""))
        elif key == "best":
            mood = "happy"
            headline = s["best_head"].format(san=last_move_san)
            message = s["best_msg"]
        elif key in ("excellent", "good"):
            mood = "happy"
            headline = s["good_head"].format(san=last_move_san)
            message = s["good_msg"]
        elif key == "miss":
            mood = "alert"
            headline = f"{last_move_classification.get('label', 'Miss')}: {last_move_san} (✕)"
            message = s["mistake_msg"].format(san=last_move_san, best_hint=best_hint)
            can_retry = True
        elif key == "inaccuracy":
            mood = "alert"
            headline = s["inacc_head"].format(san=last_move_san)
            message = s["inacc_msg"].format(san=last_move_san, best_hint=best_hint)
            can_retry = True
        elif key == "mistake":
            mood = "alert"
            headline = s["mistake_head"].format(san=last_move_san)
            message = s["mistake_msg"].format(san=last_move_san, best_hint=best_hint)
            can_retry = True
        elif key == "blunder":
            mood = "alert"
            headline = s["blunder_head"].format(san=last_move_san)
            message = s["blunder_msg"].format(san=last_move_san, best_hint=best_hint)
            can_retry = True

        # Replace generic boilerplate with concrete board-aware insight when available!
        if last_move_insight and last_move_insight.get("fact_text"):
            message = last_move_insight["fact_text"]
        if last_move_insight and last_move_insight.get("tip_text"):
            tip = last_move_insight["tip_text"]

    if is_player_turn:
        risk = int(round(applenet_pred.get("combined_risk_pct", applenet_pred.get("blunder_risk_pct", 20.0))))
        if not message:
            headline = s["your_turn"]
            if risk >= 55:
                mood = "alert"
                message = s["sharp_pos"].format(risk=risk)
                insight_out = {"voice_bucket": "turn_sharp", "fact_text": message, "tip_text": s["default_tip"]}
            else:
                message = s["calm_pos"]
                insight_out = {"voice_bucket": "turn_calm", "fact_text": message, "tip_text": s["default_tip"]}
        if not tip:
            tip = s["default_tip"]

    return {
        "mood": mood,
        "headline": headline,
        "message": message,
        "tip": tip,
        "can_retry": can_retry,
        "insight": insight_out,
    }


def detect_weakness_tags_for_move(
    board_before: chess.Board,
    board_after: chess.Board,
    threats_after: Dict[str, Any],
    in_book: bool,
) -> List[str]:
    tags: List[str] = []
    if board_before.fullmove_number <= 10 and not in_book:
        tags.append("openings")
    if board_before.fullmove_number <= 12:
        tags.append("development")

    if len(board_after.piece_map()) <= 12:
        tags.append("endgame")

    for d in threats_after.get("dangers", []):
        dtype = d.get("type")
        if dtype in ("hanging_piece", "higher_value_attacked", "overloaded"):
            if "piece_safety" not in tags:
                tags.append("piece_safety")
        elif dtype in ("check", "mate_threat", "back_rank"):
            if "king_safety" not in tags:
                tags.append("king_safety")
        elif dtype in ("pin", "tactical_threat"):
            if "tactics" not in tags:
                tags.append("tactics")

    if not tags:
        tags.append("tactics")
    return tags
