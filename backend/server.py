"""FastAPI server for Apple Chess Coach (Тренер Яблоко + Stockfish 19 NNUE + AppleNet + Game Analyzer)."""
from __future__ import annotations

import atexit
import base64
import contextvars
import io
import json
import math
import time
import urllib.request
import zipfile
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Dict, List, Optional
import chess
from fastapi import FastAPI, HTTPException, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel

from .apple_net import AppleNet
from .coach_apple import detect_weakness_tags_for_move, generate_coach_commentary
from .engine_service import StockfishService, classify_move
from .future_sim import simulate_future_branch
from .game_analyzer import analyze_moves_uci, parse_multi_pgn, parse_pgn_to_uci
from .i18n import COACH_STRINGS, PIECE_NAMES, localize_classification, norm_lang
from .move_insights import extract_move_insight
from .openings import detect_opening, get_opening_by_id, list_repertoire
from .storage import Storage
from .threat_radar import PIECE_NAMES_ACC_RU, PIECE_NAMES_RU, PIECE_VALUES, analyze_threats

BASE_DIR = Path(__file__).resolve().parent.parent
STATIC_DIR = BASE_DIR / "static"

app = FastAPI(title="Apple Chess Coach — Тренер Яблоко")
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

storage = Storage()
engine_service = StockfishService()
apple_net = AppleNet()
atexit.register(engine_service.close)


def _format_eval_badge(cp: Optional[int], mate: Optional[int]) -> Dict[str, str]:
    """
    Pure Chess.com-style Black/White background + "+number" advantage pill:
    - leader: 'white' | 'black' | 'equal'
    - text: '+1.4', '+M3', '0.0'
    """
    if mate is not None:
        if mate > 0:
            return {"leader": "white", "text": f"+M{abs(mate)}"}
        if mate < 0:
            return {"leader": "black", "text": f"+M{abs(mate)}"}
        return {"leader": "equal", "text": "0.0"}
    if cp is None or abs(cp) < 5:
        return {"leader": "equal", "text": "0.0"}
    pawns = abs(cp) / 100.0
    return {
        "leader": "white" if cp > 0 else "black",
        "text": f"+{pawns:.1f}",
    }


def _cp_for_loss(ev: Dict[str, Any]) -> int:
    if ev.get("mate") is not None:
        return 10000 if ev["mate"] > 0 else -10000
    return int(ev.get("cp") or 0)


def _explain_best_move_reason(board: chess.Board, best_uci: str, lang: str = "ru") -> str:
    l = norm_lang(lang)
    s = COACH_STRINGS[l]
    mv = chess.Move.from_uci(best_uci)
    piece = board.piece_at(mv.from_square)
    target = board.piece_at(mv.to_square)
    p_name = PIECE_NAMES[l].get(piece.piece_type, "") if piece else ""
    reasons = []
    if board.is_castling(mv):
        reasons.append(s["best_castle"])
    if target is not None:
        reasons.append(s["best_capture"].format(sq=chess.square_name(mv.to_square)))
    if board.gives_check(mv):
        reasons.append(s["best_check"])
    if mv.to_square in (chess.E4, chess.D4, chess.E5, chess.D5):
        reasons.append(s["best_center"])
    if piece and piece.piece_type in (chess.KNIGHT, chess.BISHOP):
        home_rank = 0 if piece.color == chess.WHITE else 7
        if chess.square_rank(mv.from_square) == home_rank:
            reasons.append(s["best_develop"])
    if board.attackers(not board.turn, mv.from_square) and not board.attackers(board.turn, mv.from_square):
        reasons.append(s["best_save"])
    if not reasons:
        reasons.append(s["best_general"])
    return f"({p_name} → {chess.square_name(mv.to_square)}): " + ", ".join(reasons) + "."


class GameSession:
    """In-memory active game state with full per-ply snapshots for arrow-key scrubbing & rollback."""

    def __init__(self) -> None:
        self.lang = "ru"
        self.reset()

    def reset(
        self,
        player_color: str = "white",
        bot_elo: int = 1000,
        mode: str = "play",
        opening_id: Optional[str] = None,
        auto_rollback: bool = True,
        lang: Optional[str] = None,
    ) -> None:
        if lang is not None:
            self.lang = norm_lang(lang)
        self.board = chess.Board()
        self.initial_fen = chess.STARTING_FEN
        self.player_color = chess.WHITE if player_color == "white" else chess.BLACK
        self.bot_elo = max(500, min(2500, int(bot_elo)))
        self.mode = mode  # "play" | "opening_drill"
        self.opening_id = opening_id
        self.auto_rollback = bool(auto_rollback)
        self.move_records: List[Dict[str, Any]] = []
        self.eval_history: List[Dict[str, Any]] = [
            {"ply": 0, "win_percent": 52.0, "eval_text": "+0.2", "cp": 20, "badge": {"leader": "white", "text": "+0.2"}}
        ]
        self.last_eval: Optional[Dict[str, Any]] = None
        self.game_saved = False
        self.drill_mistakes = 0
        self.drill_completed = False
        self.rollback_count = 0


# Per-browser/device isolated sessions so multiple friends can play & analyze simultaneously!
_current_sid: contextvars.ContextVar[str] = contextvars.ContextVar("current_sid", default="default")
_sessions: Dict[str, GameSession] = {}
_imported_caches: Dict[str, List[Dict[str, Any]]] = {}
_public_url_holder: Dict[str, Optional[str]] = {"url": None}


@app.middleware("http")
async def session_context_middleware(request: Request, call_next):
    sid = (request.headers.get("x-session-id") or "default").strip()[:64] or "default"
    token = _current_sid.set(sid)
    try:
        return await call_next(request)
    finally:
        _current_sid.reset(token)


def get_session(sid: Optional[str] = None) -> GameSession:
    key = sid or _current_sid.get()
    if key not in _sessions:
        if len(_sessions) >= 60:
            oldest = next(iter(_sessions))
            _sessions.pop(oldest, None)
            _imported_caches.pop(oldest, None)
        _sessions[key] = GameSession()
    return _sessions[key]


class _SessionProxy:
    """Transparently routes all attribute access to the active request's isolated GameSession."""
    def __getattr__(self, name: str) -> Any:
        return getattr(get_session(), name)

    def __setattr__(self, name: str, value: Any) -> None:
        setattr(get_session(), name, value)


session = _SessionProxy()


def _get_imported_cache() -> List[Dict[str, Any]]:
    return _imported_caches.setdefault(_current_sid.get(), [])


def _set_imported_cache(games: List[Dict[str, Any]]) -> None:
    _imported_caches[_current_sid.get()] = games


def set_public_url(url: str) -> None:
    _public_url_holder["url"] = url


def _legal_moves_map(board: chess.Board) -> Dict[str, List[Dict[str, Any]]]:
    mp: Dict[str, List[Dict[str, Any]]] = {}
    for mv in board.legal_moves:
        src = chess.square_name(mv.from_square)
        dst = chess.square_name(mv.to_square)
        mp.setdefault(src, []).append({
            "to": dst,
            "uci": mv.uci(),
            "san": board.san(mv),
            "is_capture": board.is_capture(mv),
            "is_promotion": mv.promotion is not None,
            "promotion": chess.piece_symbol(mv.promotion) if mv.promotion else None,
        })
    return mp


def _material_balance(board: chess.Board) -> Dict[str, Any]:
    w_score = sum(len(board.pieces(pt, chess.WHITE)) * val for pt, val in PIECE_VALUES.items() if pt != chess.KING)
    b_score = sum(len(board.pieces(pt, chess.BLACK)) * val for pt, val in PIECE_VALUES.items() if pt != chess.KING)
    start_counts = {chess.PAWN: 8, chess.KNIGHT: 2, chess.BISHOP: 2, chess.ROOK: 2, chess.QUEEN: 1}
    captured_by_white = []
    captured_by_black = []
    for pt in (chess.QUEEN, chess.ROOK, chess.BISHOP, chess.KNIGHT, chess.PAWN):
        missing_black = max(0, start_counts[pt] - len(board.pieces(pt, chess.BLACK)))
        missing_white = max(0, start_counts[pt] - len(board.pieces(pt, chess.WHITE)))
        captured_by_white.extend([chess.piece_symbol(pt)] * missing_black)
        captured_by_black.extend([chess.piece_symbol(pt)] * missing_white)
    return {
        "diff_white": w_score - b_score,
        "captured_by_white": captured_by_white,
        "captured_by_black": captured_by_black,
    }


def _player_accuracy() -> Optional[float]:
    accs = [
        m["classification"]["accuracy"]
        for m in session.move_records
        if m.get("by_player") and m.get("classification")
    ]
    if not accs:
        return None
    return round(sum(accs) / len(accs), 1)


def _game_status(board: chess.Board) -> Dict[str, Any]:
    if not board.is_game_over():
        return {"over": False, "result": "*", "reason": None}
    outcome = board.outcome()
    reason_map = {
        chess.Termination.CHECKMATE: "Мат!",
        chess.Termination.STALEMATE: "Пат (ничья)",
        chess.Termination.INSUFFICIENT_MATERIAL: "Недостаточно материала для мата",
        chess.Termination.SEVENTYFIVE_MOVES: "Правило 75 ходов",
        chess.Termination.FIVEFOLD_REPETITION: "Пятикратное повторение позиции",
        chess.Termination.FIFTY_MOVES: "Правило 50 ходов",
        chess.Termination.THREEFOLD_REPETITION: "Троекратное повторение позиции",
    }
    reason = reason_map.get(outcome.termination, "Партия завершена") if outcome else "Партия завершена"
    winner = None
    if outcome and outcome.winner == chess.WHITE:
        winner = "white"
    elif outcome and outcome.winner == chess.BLACK:
        winner = "black"
    return {
        "over": True,
        "result": board.result(),
        "winner": winner,
        "reason": reason,
    }


def _save_finished_game_if_needed(opening_info: Dict[str, Any]) -> None:
    if session.game_saved or not session.board.is_game_over():
        return
    if len(session.move_records) < 4:
        return
    session.game_saved = True
    player_moves = [m for m in session.move_records if m.get("by_player")]
    blunders = sum(1 for m in player_moves if m.get("classification", {}).get("key") == "blunder")
    mistakes = sum(1 for m in player_moves if m.get("classification", {}).get("key") == "mistake")
    inaccuracies = sum(1 for m in player_moves if m.get("classification", {}).get("key") == "inaccuracy")
    brilliants = sum(1 for m in player_moves if m.get("classification", {}).get("key") in ("brilliant", "great"))
    acc = _player_accuracy() or 70.0
    storage.save_game(
        player_color="white" if session.player_color == chess.WHITE else "black",
        bot_elo=session.bot_elo,
        result=session.board.result(),
        opening_name=opening_info.get("name", "Партия"),
        accuracy=acc,
        blunders=blunders,
        mistakes=mistakes,
        inaccuracies=inaccuracies,
        brilliants=brilliants,
        moves=session.move_records,
    )


def _compute_combined_blunder_risk(applenet_pred: Dict[str, Any], threats: Dict[str, Any], engine_eval: Dict[str, Any]) -> int:
    """Blend AppleNet's learned personal risk with live tactical sharpness (dangers + MultiPV gap)."""
    base = float(applenet_pred.get("blunder_risk_pct", 22.0))
    danger_boost = float(threats.get("danger_score", 0)) * 0.42
    sharpness_boost = 0.0
    lines = engine_eval.get("lines", [])
    if len(lines) >= 2:
        gap = abs(lines[0]["win_percent"] - lines[1]["win_percent"])
        sharpness_boost = min(22.0, gap * 0.9)
    total = int(round(max(6.0, min(96.0, base * 0.65 + danger_boost + sharpness_boost))))
    return total


def _build_state_response(
    last_player_classification: Optional[Dict[str, Any]] = None,
    last_player_san: Optional[str] = None,
    best_move_before_san: Optional[str] = None,
    last_mover_was_player: bool = False,
    drill_feedback: Optional[Dict[str, Any]] = None,
    rollback_info: Optional[Dict[str, Any]] = None,
    last_player_insight: Optional[Dict[str, Any]] = None,
) -> Dict[str, Any]:
    board = session.board
    uci_history = [m["uci"] for m in session.move_records]
    opening_info = detect_opening(uci_history)

    is_player_turn = (board.turn == session.player_color) and not board.is_game_over()
    engine_eval = engine_service.analyze_position(
        board,
        depth=13,
        time_limit=0.22,
        multipv=3,
        include_null_threat=is_player_turn,
    )
    engine_eval["badge"] = _format_eval_badge(engine_eval.get("cp"), engine_eval.get("mate"))
    session.last_eval = engine_eval

    threats = analyze_threats(
        board,
        for_color=session.player_color,
        null_move_threat=engine_eval.get("null_move_threat") if is_player_turn else None,
    )
    applenet_pred = apple_net.predict(board)
    applenet_pred["combined_risk_pct"] = _compute_combined_blunder_risk(applenet_pred, threats, engine_eval)

    # Opening drill overlay
    drill_state = None
    if session.mode == "opening_drill" and session.opening_id:
        line = get_opening_by_id(session.opening_id)
        if line:
            ply = len(uci_history)
            next_expected_uci = line.moves_uci[ply] if ply < len(line.moves_uci) else None
            next_expected_san = line.moves_san[ply] if ply < len(line.moves_san) else None
            next_note = line.move_notes.get(ply, "")
            drill_state = {
                "opening_id": line.id,
                "name": line.name,
                "eco": line.eco,
                "total_plies": len(line.moves_uci),
                "current_ply": min(ply, len(line.moves_uci)),
                "completed": ply >= len(line.moves_uci),
                "next_expected_uci": next_expected_uci,
                "next_expected_san": next_expected_san,
                "next_note": next_note,
                "mistakes": session.drill_mistakes,
                "feedback": drill_feedback,
            }
            if ply >= len(line.moves_uci) and not session.drill_completed:
                session.drill_completed = True
                acc = max(40.0, 100.0 - session.drill_mistakes * 15.0)
                storage.record_opening_mastery(line.id, completed=True, accuracy=acc)
                storage.update_skill("openings", 2.5)

    if rollback_info and rollback_info.get("override_coach"):
        coach = rollback_info["override_coach"]
    elif drill_feedback and drill_feedback.get("override_coach"):
        coach = drill_feedback["override_coach"]
    else:
        coach = generate_coach_commentary(
            board=board,
            player_color=session.player_color,
            last_move_classification=last_player_classification,
            last_move_san=last_player_san,
            best_move_before_san=best_move_before_san,
            opening_info=opening_info,
            threats=threats,
            engine_eval=engine_eval,
            applenet_pred=applenet_pred,
            is_player_turn=is_player_turn,
            last_mover_was_player=last_mover_was_player,
            lang=session.lang,
            last_move_insight=last_player_insight,
        )

    _save_finished_game_if_needed(opening_info)

    last_move = session.move_records[-1] if session.move_records else None
    king_check_sq = None
    if board.is_check():
        ksq = board.king(board.turn)
        if ksq is not None:
            king_check_sq = chess.square_name(ksq)

    return {
        "initial_fen": session.initial_fen,
        "fen": board.fen(),
        "turn": "white" if board.turn == chess.WHITE else "black",
        "player_color": "white" if session.player_color == chess.WHITE else "black",
        "bot_elo": session.bot_elo,
        "auto_rollback": session.auto_rollback,
        "lang": session.lang,
        "mode": session.mode,
        "opening_id": session.opening_id,
        "legal_moves": _legal_moves_map(board) if is_player_turn else {},
        "last_move": last_move,
        "king_in_check": king_check_sq,
        "moves": session.move_records,
        "eval_history": session.eval_history,
        "engine": engine_eval,
        "threats": threats,
        "opening": opening_info,
        "applenet": applenet_pred,
        "coach": coach,
        "drill": drill_state,
        "rollback": rollback_info,
        "material": _material_balance(board),
        "accuracy": _player_accuracy(),
        "status": _game_status(board),
        "skills": storage.get_skills(session.lang),
    }


# ---------- Request Models ----------

class NewGameRequest(BaseModel):
    player_color: str = "white"
    bot_elo: int = 1000
    mode: str = "play"
    opening_id: Optional[str] = None
    auto_rollback: bool = True
    lang: Optional[str] = None


class MoveRequest(BaseModel):
    uci: str


class EloRequest(BaseModel):
    bot_elo: int


class SettingsRequest(BaseModel):
    auto_rollback: Optional[bool] = None
    bot_elo: Optional[int] = None
    lang: Optional[str] = None


class TrainRequest(BaseModel):
    epochs: int = 12
    new_distill_positions: int = 32


class AnalyzePgnRequest(BaseModel):
    pgn: str
    lang: Optional[str] = None


class UploadPgnFileRequest(BaseModel):
    filename: str
    content_base64: str


class ChessComUserRequest(BaseModel):
    username: str


class UniverseRequest(BaseModel):
    fen: str
    best_move_uci: Optional[str] = None
    max_plies: int = 6
    lang: Optional[str] = None


class UniverseMoveRequest(BaseModel):
    fen: str
    uci: str
    lang: Optional[str] = None


# ---------- API Routes ----------

@app.get("/api/health")
def health() -> Dict[str, Any]:
    return {
        "status": "ok",
        "engine": engine_service.engine_name,
        "public_url": _public_url_holder["url"],
        "applenet": apple_net.get_stats(storage),
    }


@app.get("/api/public_url")
def get_public_url() -> Dict[str, Any]:
    return {"public_url": _public_url_holder["url"]}


@app.get("/api/state")
def get_state() -> Dict[str, Any]:
    return _build_state_response()


@app.post("/api/game/new")
def new_game(req: NewGameRequest) -> Dict[str, Any]:
    p_color = req.player_color
    if req.mode == "opening_drill" and req.opening_id:
        line = get_opening_by_id(req.opening_id)
        if not line:
            raise HTTPException(status_code=404, detail="Дебют не найден")
        p_color = line.side

    session.reset(
        player_color=p_color,
        bot_elo=req.bot_elo,
        mode=req.mode,
        opening_id=req.opening_id,
        auto_rollback=req.auto_rollback,
        lang=req.lang,
    )

    # If bot moves first (player is Black)
    if session.board.turn != session.player_color:
        if req.mode == "opening_drill" and req.opening_id:
            line = get_opening_by_id(req.opening_id)
            if line and line.moves_uci:
                mv = chess.Move.from_uci(line.moves_uci[0])
                san = session.board.san(mv)
                session.board.push(mv)
                session.move_records.append({
                    "ply": 1,
                    "uci": mv.uci(),
                    "san": san,
                    "from": chess.square_name(mv.from_square),
                    "to": chess.square_name(mv.to_square),
                    "fen_after": session.board.fen(),
                    "eval_after": {"win_percent": 52.0, "eval_text": "+0.2", "badge": {"leader": "white", "text": "+0.2"}},
                    "by_player": False,
                    "classification": {"key": "book", "label": "Теория", "badge": "📖", "color": "#a88865", "accuracy": 100.0},
                })
        else:
            bot_mv = engine_service.choose_bot_move(session.board, elo=session.bot_elo)
            if bot_mv:
                san = session.board.san(bot_mv)
                session.board.push(bot_mv)
                ev = engine_service.analyze_position(session.board, depth=11, time_limit=0.14, multipv=1, include_null_threat=False)
                ev_badge = _format_eval_badge(ev.get("cp"), ev.get("mate"))
                session.move_records.append({
                    "ply": 1,
                    "uci": bot_mv.uci(),
                    "san": san,
                    "from": chess.square_name(bot_mv.from_square),
                    "to": chess.square_name(bot_mv.to_square),
                    "fen_after": session.board.fen(),
                    "eval_after": {"win_percent": ev["win_percent"], "eval_text": ev["eval_text"], "badge": ev_badge},
                    "by_player": False,
                    "classification": None,
                })
                session.eval_history.append({
                    "ply": 1,
                    "win_percent": ev["win_percent"],
                    "eval_text": ev["eval_text"],
                    "cp": ev["cp"],
                    "badge": ev_badge,
                })

    drill_intro = None
    if req.mode == "opening_drill" and req.opening_id:
        line = get_opening_by_id(req.opening_id)
        if line:
            ply = len(session.move_records)
            nxt_san = line.moves_san[ply] if ply < len(line.moves_san) else ""
            nxt_note = line.move_notes.get(ply, "")
            drill_intro = {
                "status": "intro",
                "override_coach": {
                    "mood": "happy",
                    "headline": f"Тренируем: {line.name} ({line.eco})",
                    "message": f"{line.summary} Сделай ход по стрелке: **{nxt_san}**!",
                    "tip": f"💡 Зачем этот ход? {nxt_note}",
                    "can_retry": False,
                },
            }

    return _build_state_response(drill_feedback=drill_intro)


@app.post("/api/game/elo")
def set_elo(req: EloRequest) -> Dict[str, Any]:
    session.bot_elo = max(500, min(2500, int(req.bot_elo)))
    return {"bot_elo": session.bot_elo}


@app.post("/api/game/settings")
def update_settings(req: SettingsRequest) -> Dict[str, Any]:
    if req.auto_rollback is not None:
        session.auto_rollback = bool(req.auto_rollback)
    if req.bot_elo is not None:
        session.bot_elo = max(500, min(2500, int(req.bot_elo)))
    if req.lang is not None:
        session.lang = norm_lang(req.lang)
    return {"auto_rollback": session.auto_rollback, "bot_elo": session.bot_elo, "lang": session.lang}


@app.post("/api/game/move")
def make_move(req: MoveRequest) -> Dict[str, Any]:
    board = session.board
    if board.is_game_over():
        raise HTTPException(status_code=400, detail="Партия уже завершена")
    if board.turn != session.player_color:
        raise HTTPException(status_code=400, detail="Сейчас ход соперника")

    try:
        mv = chess.Move.from_uci(req.uci)
    except ValueError:
        raise HTTPException(status_code=400, detail="Некорректный формат хода")

    if mv not in board.legal_moves:
        q_mv = chess.Move(mv.from_square, mv.to_square, promotion=chess.QUEEN)
        if q_mv in board.legal_moves:
            mv = q_mv
        else:
            raise HTTPException(status_code=400, detail="Невозможный ход")

    # ---------- Opening Drill Mode ----------
    if session.mode == "opening_drill" and session.opening_id:
        line = get_opening_by_id(session.opening_id)
        ply = len(session.move_records)
        if line and ply < len(line.moves_uci):
            expected_uci = line.moves_uci[ply]
            expected_san = line.moves_san[ply]
            if mv.uci() != expected_uci:
                session.drill_mistakes += 1
                storage.update_skill("openings", -0.8)
                played_san = board.san(mv)
                note = line.move_notes.get(ply, "Это главный теоретический ход в этой линии.")
                return _build_state_response(
                    drill_feedback={
                        "status": "wrong",
                        "expected_uci": expected_uci,
                        "expected_san": expected_san,
                        "override_coach": {
                            "mood": "alert",
                            "headline": f"В дебюте «{line.name}» лучше {expected_san}!",
                            "message": f"Ты сыграл {played_san}, но в изучаемой линии главный ход — **{expected_san}**. {note}",
                            "tip": "Попробуй сделать ход по стрелке прямо сейчас!",
                            "can_retry": False,
                        },
                    }
                )
            else:
                san = board.san(mv)
                p_cap = board.is_capture(mv)
                p_castle = board.is_castling(mv)
                p_ep = board.is_en_passant(mv)
                note_played = line.move_notes.get(ply, "Отличный ход по теории!")
                board.push(mv)
                p_meta = {
                    "ply": len(session.move_records) + 1,
                    "uci": mv.uci(),
                    "san": san,
                    "from": chess.square_name(mv.from_square),
                    "to": chess.square_name(mv.to_square),
                    "fen_after": board.fen(),
                    "is_capture": p_cap,
                    "is_castling": p_castle,
                    "is_en_passant": p_ep,
                    "eval_after": {"win_percent": 52.0, "eval_text": "+0.2", "badge": {"leader": "white", "text": "+0.2"}},
                    "by_player": True,
                    "classification": {"key": "book", "label": "Теория", "badge": "📖", "color": "#a88865", "accuracy": 100.0},
                }
                session.move_records.append(p_meta)
                storage.update_skill("openings", 0.9)

                next_ply = len(session.move_records)
                bot_reply_note = ""
                b_meta = None
                if next_ply < len(line.moves_uci):
                    bmv = chess.Move.from_uci(line.moves_uci[next_ply])
                    if bmv in board.legal_moves:
                        bsan = board.san(bmv)
                        b_cap = board.is_capture(bmv)
                        b_castle = board.is_castling(bmv)
                        b_ep = board.is_en_passant(bmv)
                        board.push(bmv)
                        b_meta = {
                            "ply": len(session.move_records) + 1,
                            "uci": bmv.uci(),
                            "san": bsan,
                            "from": chess.square_name(bmv.from_square),
                            "to": chess.square_name(bmv.to_square),
                            "fen_after": board.fen(),
                            "is_capture": b_cap,
                            "is_castling": b_castle,
                            "is_en_passant": b_ep,
                            "eval_after": {"win_percent": 52.0, "eval_text": "+0.2", "badge": {"leader": "white", "text": "+0.2"}},
                            "by_player": False,
                            "classification": {"key": "book", "label": "Теория", "badge": "📖", "color": "#a88865", "accuracy": 100.0},
                        }
                        session.move_records.append(b_meta)
                        bot_reply_note = f" Соперник ответил {bsan} ({line.move_notes.get(next_ply, 'теоретический ответ')})."

                after_ply = len(session.move_records)
                if after_ply >= len(line.moves_uci):
                    override = {
                        "mood": "brilliant",
                        "headline": f"Дебют «{line.name}» пройден!! 🎉",
                        "message": f"Браво!! Ты прошёл всю основную линию ({len(line.moves_uci)} полуходов) с {session.drill_mistakes} ошибками! Теперь можешь продолжить доигрывать эту позицию против бота или выбрать новый дебют.",
                        "tip": f"💡 Запомни главную идею: {line.key_ideas[0]}",
                        "can_retry": False,
                    }
                else:
                    nxt_san = line.moves_san[after_ply]
                    nxt_note = line.move_notes.get(after_ply, "")
                    override = {
                        "mood": "happy",
                        "headline": f"Точно! {san} — по теории 📖",
                        "message": f"{note_played}{bot_reply_note}",
                        "tip": f"Следующий шаг: сыграй **{nxt_san}** — {nxt_note}",
                        "can_retry": False,
                    }

                st_resp = _build_state_response(
                    drill_feedback={"status": "correct", "override_coach": override}
                )
                st_resp["turn_animation"] = {"player_move": p_meta, "bot_move": b_meta}
                return st_resp

    # ---------- Standard Coaching Play Mode ----------
    board_before = board.copy()
    before_eval = session.last_eval
    if not before_eval:
        before_eval = engine_service.analyze_position(board_before, depth=13, time_limit=0.20, multipv=3, include_null_threat=True)

    before_win = before_eval["win_percent"]
    best_before_uci = before_eval.get("best_move_uci")
    best_before_san = before_eval.get("best_move_san")
    second_win = before_eval["lines"][1]["win_percent"] if len(before_eval.get("lines", [])) >= 2 else None
    same_depth_win_pct = None
    for ln in before_eval.get("lines", []):
        if ln.get("uci") == mv.uci():
            same_depth_win_pct = ln.get("win_percent")
            break

    player_is_capture = board.is_capture(mv)
    player_is_castling = board.is_castling(mv)
    player_is_ep = board.is_en_passant(mv)
    player_san = board.san(mv)
    board.push(mv)
    fen_after_player = board.fen()

    uci_hist_after_player = [m["uci"] for m in session.move_records] + [mv.uci()]
    opening_after_player = detect_opening(uci_hist_after_player)

    after_player_eval = engine_service.analyze_position(
        board, depth=13, time_limit=0.20, multipv=2, include_null_threat=False
    )
    after_badge = _format_eval_badge(after_player_eval.get("cp"), after_player_eval.get("mate"))

    # Compute exact advantage loss in centipawns from mover's perspective
    cp_before = _cp_for_loss(before_eval)
    cp_after = _cp_for_loss(after_player_eval)
    if session.player_color == chess.WHITE:
        cp_loss = max(0, cp_before - cp_after)
        after_win_mover = after_player_eval["win_percent"]
        walked_into_mate = (after_player_eval.get("mate") is not None and after_player_eval["mate"] < 0 and (before_eval.get("mate") is None or before_eval["mate"] >= 0))
    else:
        cp_loss = max(0, cp_after - cp_before)
        after_win_mover = 100.0 - after_player_eval["win_percent"]
        walked_into_mate = (after_player_eval.get("mate") is not None and after_player_eval["mate"] > 0 and (before_eval.get("mate") is None or before_eval["mate"] <= 0))

    opponent_capture_still_winning = after_win_mover >= 55.0

    classification = classify_move(
        board_before=board_before,
        move=mv,
        board_after=board,
        before_win_pct=before_win,
        after_win_pct=after_player_eval["win_percent"],
        mover_color=session.player_color,
        best_uci=best_before_uci,
        second_best_win_pct=second_win,
        in_book=opening_after_player.get("in_book", False) and len(uci_hist_after_player) <= 14,
        opponent_capture_still_winning=opponent_capture_still_winning,
        cp_loss=cp_loss,
        before_mate=before_eval.get("mate"),
        after_mate=after_player_eval.get("mate"),
        same_depth_win_pct=same_depth_win_pct,
    )
    classification = localize_classification(classification, session.lang)

    cls_key = classification["key"]
    is_error_cls = cls_key in ("inaccuracy", "mistake", "miss", "blunder")
    ref_uci_p = after_player_eval.get("best_move_uci") if is_error_cls else None
    ref_san_p = after_player_eval.get("best_move_san") if is_error_cls else None

    player_insight = extract_move_insight(
        board_before=board_before,
        played_move=mv,
        board_after=board,
        played_san=player_san,
        best_uci=best_before_uci,
        best_san=best_before_san,
        refutation_uci=ref_uci_p,
        refutation_san=ref_san_p,
        cls=classification,
        cp_loss=cp_loss,
        before_eval=before_eval,
        after_eval=after_player_eval,
        opening_info=opening_after_player,
        lang=session.lang,
    )

    # Always learn from this decision in AppleNet & SQLite!
    threats_after_player = analyze_threats(board, for_color=session.player_color)
    weakness_tags = detect_weakness_tags_for_move(
        board_before,
        board,
        threats_after_player,
        in_book=opening_after_player.get("in_book", False),
    )

    blunder_label = (
        1.0 if (cp_loss >= 200 or cls_key == "blunder")
        else 0.80 if (cp_loss >= 100 or cls_key == "mistake")
        else 0.40 if cls_key == "inaccuracy"
        else 0.05
    )

    skill_delta = (
        -2.2 if (cp_loss >= 200 or cls_key == "blunder")
        else -1.2 if (cp_loss >= 100 or cls_key == "mistake")
        else -0.4 if cls_key == "inaccuracy"
        else 1.2 if cls_key in ("brilliant", "great")
        else 0.5 if cls_key in ("best", "book")
        else 0.2
    )
    for tag in weakness_tags:
        storage.update_skill(tag, skill_delta)

    if before_eval.get("mate") is not None:
        target_ev = 1.0 if before_eval["mate"] > 0 else -1.0
    else:
        target_ev = float(math.tanh((before_eval.get("cp") or 0) / 400.0))

    storage.add_training_sample(
        fen=board_before.fen(),
        target_eval=target_ev,
        blunder_label=blunder_label,
        weakness_tags=weakness_tags if blunder_label >= 0.4 else [],
        source="user_game",
    )
    apple_net.train_online_sample(
        board=board_before,
        target_eval=target_ev,
        blunder_label=blunder_label,
        weakness_tags=weakness_tags if blunder_label >= 0.4 else [],
    )

    # ---------- AUTO-ROLLBACK IF ERROR > 1.0 ADVANTAGE ----------
    # Never roll back moves classified as book/best/excellent/good (e.g. M+3->M+5 or +8->+5.5).
    is_big_error = (
        (cp_loss > 100 or walked_into_mate)
        and (mv.uci() != best_before_uci)
        and (cls_key in ("inaccuracy", "mistake", "miss", "blunder"))
    )
    if session.auto_rollback and is_big_error:
        session.rollback_count += 1
        cs = COACH_STRINGS[session.lang]
        refutation_uci = after_player_eval.get("best_move_uci")
        refutation_san = after_player_eval.get("best_move_san")

        why_parts = []
        if walked_into_mate:
            why_parts.append(cs["why_mate"].format(san=player_san))
        else:
            pawns_lost = min(9.9, cp_loss / 100.0)
            why_parts.append(cs["why_loss"].format(san=player_san, pawns=pawns_lost))
        if refutation_san:
            why_parts.append(cs["why_refute"].format(ref=refutation_san))

        board.pop()

        threats_before = analyze_threats(
            board,
            for_color=session.player_color,
            null_move_threat=before_eval.get("null_move_threat"),
        )
        opening_before = detect_opening([m["uci"] for m in session.move_records])

        cautions: List[str] = []
        if session.lang == "ru":
            for d in threats_before.get("dangers", [])[:2]:
                cautions.append(f"{d['title']}: {d['detail']}")
            if opening_before.get("traps") and board.fullmove_number <= 14:
                cautions.append(f"Теория ({opening_before['name']}): {opening_before['traps'][0]}")
        if not cautions:
            cautions.append(cs["caution_default"])

        best_reason = _explain_best_move_reason(board, best_before_uci, session.lang) if best_before_uci else ""
        best_arrow = (
            {"from": best_before_uci[:2], "to": best_before_uci[2:4], "san": best_before_san}
            if best_before_uci
            else None
        )
        caution_arrows = threats_before.get("threat_arrows", [])[:2]

        blunder_branch = simulate_future_branch(
            engine_service, board, mv.uci(), session.player_color, max_plies=10, lang=session.lang
        )
        best_branch = (
            simulate_future_branch(
                engine_service, board, best_before_uci, session.player_color, max_plies=10, lang=session.lang
            )
            if best_before_uci
            else None
        )

        loss_str = cs["mate_word"] if walked_into_mate else f"-{min(9.9, cp_loss / 100.0):.1f}"
        rb_insight = dict(player_insight)
        rb_insight["voice_bucket"] = "rollback"
        rollback_info = {
            "rolled_back": True,
            "board_before_fen": board.fen(),
            "played_uci": mv.uci(),
            "played_san": player_san,
            "from": chess.square_name(mv.from_square),
            "to": chess.square_name(mv.to_square),
            "cp_loss": cp_loss,
            "loss_text": loss_str,
            "classification": classification,
            "refutation_uci": refutation_uci,
            "refutation_san": refutation_san,
            "best_arrow": best_arrow,
            "best_san": best_before_san,
            "best_reason": best_reason,
            "cautions": cautions,
            "caution_arrows": caution_arrows,
            "blunder_branch": blunder_branch,
            "best_branch": best_branch,
            "override_coach": {
                "mood": "alert",
                "headline": cs["rollback_head"].format(san=player_san, loss=loss_str),
                "message": player_insight.get("fact_text") or cs["rollback_msg"].format(why="; ".join(why_parts), best=best_before_san or ""),
                "tip": player_insight.get("tip_text") or cs["rollback_tip"].format(caution=cautions[0]),
                "can_retry": False,
                "insight": rb_insight,
            },
        }

        return _build_state_response(rollback_info=rollback_info, last_player_insight=rb_insight)

    # ---------- Move Accepted! Commit & Let Bot Respond ----------
    ply_player = len(session.move_records) + 1
    player_move_meta = {
        "ply": ply_player,
        "uci": mv.uci(),
        "san": player_san,
        "from": chess.square_name(mv.from_square),
        "to": chess.square_name(mv.to_square),
        "fen_after": fen_after_player,
        "is_capture": player_is_capture,
        "is_castling": player_is_castling,
        "is_en_passant": player_is_ep,
        "eval_after": {
            "win_percent": after_player_eval["win_percent"],
            "eval_text": after_player_eval["eval_text"],
            "badge": after_badge,
        },
        "by_player": True,
        "classification": classification,
        "best_move_before_uci": best_before_uci,
        "best_move_before_san": best_before_san,
        "cp_loss": cp_loss,
        "insight": player_insight,
    }
    session.move_records.append(player_move_meta)
    session.eval_history.append({
        "ply": ply_player,
        "win_percent": after_player_eval["win_percent"],
        "eval_text": after_player_eval["eval_text"],
        "cp": after_player_eval["cp"],
        "badge": after_badge,
    })

    bot_move_meta = None
    if not board.is_game_over():
        bot_mv = engine_service.choose_bot_move(board, elo=session.bot_elo)
        if bot_mv:
            bot_is_capture = board.is_capture(bot_mv)
            bot_is_castling = board.is_castling(bot_mv)
            bot_is_ep = board.is_en_passant(bot_mv)
            bot_san = board.san(bot_mv)
            board.push(bot_mv)
            ply_bot = len(session.move_records) + 1
            bot_move_meta = {
                "ply": ply_bot,
                "uci": bot_mv.uci(),
                "san": bot_san,
                "from": chess.square_name(bot_mv.from_square),
                "to": chess.square_name(bot_mv.to_square),
                "fen_after": board.fen(),
                "is_capture": bot_is_capture,
                "is_castling": bot_is_castling,
                "is_en_passant": bot_is_ep,
                "by_player": False,
                "classification": None,
            }
            session.move_records.append(bot_move_meta)
            state = _build_state_response(
                last_player_classification=classification,
                last_player_san=player_san,
                best_move_before_san=best_before_san,
                last_mover_was_player=True,
                rollback_info=None,
                last_player_insight=player_insight,
            )
            bot_ev_badge = state["engine"]["badge"]
            bot_move_meta["eval_after"] = {
                "win_percent": state["engine"]["win_percent"],
                "eval_text": state["engine"]["eval_text"],
                "badge": bot_ev_badge,
            }
            session.eval_history.append({
                "ply": ply_bot,
                "win_percent": state["engine"]["win_percent"],
                "eval_text": state["engine"]["eval_text"],
                "cp": state["engine"]["cp"],
                "badge": bot_ev_badge,
            })
            state["eval_history"] = session.eval_history
            state["turn_animation"] = {
                "player_move": player_move_meta,
                "bot_move": bot_move_meta,
            }
            return state

    state = _build_state_response(
        last_player_classification=classification,
        last_player_san=player_san,
        best_move_before_san=best_before_san,
        last_mover_was_player=True,
        rollback_info=None,
        last_player_insight=player_insight,
    )
    state["turn_animation"] = {
        "player_move": player_move_meta,
        "bot_move": None,
    }
    return state


@app.post("/api/game/undo")
def undo_move() -> Dict[str, Any]:
    if not session.move_records:
        return _build_state_response()

    popped = 0
    reverted: List[Dict[str, Any]] = []
    while session.move_records and popped < 2:
        session.board.pop()
        rec = session.move_records.pop()
        reverted.append({"from": rec["to"], "to": rec["from"], "fen_after": session.board.fen()})
        if len(session.eval_history) > 1:
            session.eval_history.pop()
        popped += 1
        if rec.get("by_player") and session.board.turn == session.player_color:
            break

    session.game_saved = False
    session.last_eval = None
    state = _build_state_response()
    cs = COACH_STRINGS[session.lang]
    state["reverted_moves"] = reverted
    state["coach"] = {
        "mood": "happy",
        "headline": cs["undo_head"],
        "message": cs["undo_msg"],
        "tip": cs["undo_tip"],
        "can_retry": False,
    }
    return state


@app.post("/api/game/hint")
def get_hint() -> Dict[str, Any]:
    board = session.board
    if board.is_game_over():
        return {"hint": None}

    ev = engine_service.analyze_position(board, depth=15, time_limit=0.35, multipv=3, include_null_threat=False)
    best_uci = ev.get("best_move_uci")
    best_san = ev.get("best_move_san")
    if not best_uci:
        return {"hint": None}

    cs = COACH_STRINGS[session.lang]
    reason = _explain_best_move_reason(board, best_uci, session.lang)
    explanation = f"{cs['hint_prefix'].format(san=best_san)} {reason}"

    return {
        "from": best_uci[:2],
        "to": best_uci[2:4],
        "uci": best_uci,
        "san": best_san,
        "eval_text": ev["eval_text"],
        "explanation": explanation,
        "lines": ev["lines"],
    }


# ---------- Game Analyzer Endpoints ----------

def _safe_int(val: Any) -> Optional[int]:
    try:
        v = int(str(val).strip())
        return v if v > 0 else None
    except Exception:
        return None


@app.post("/api/analyze/current")
def analyze_current_game() -> Dict[str, Any]:
    if not session.move_records:
        raise HTTPException(status_code=400, detail="No moves yet")
    moves_uci = [m["uci"] for m in session.move_records]
    report = analyze_moves_uci(
        engine_service,
        moves_uci,
        initial_fen=session.initial_fen,
        depth=12,
        lang=session.lang,
        white_elo_hint=None,
        black_elo_hint=None,
        result_str=session.board.result() if session.board.is_game_over() else "*",
    )
    report["title"] = f"Bot {session.bot_elo} ELO"
    report["players"] = {
        "white": "Ты" if session.player_color == chess.WHITE else f"Bot {session.bot_elo}",
        "black": "Ты" if session.player_color == chess.BLACK else f"Bot {session.bot_elo}",
        "white_elo": None if session.player_color == chess.WHITE else session.bot_elo,
        "black_elo": None if session.player_color == chess.BLACK else session.bot_elo,
    }
    return report


@app.post("/api/analyze/pgn")
def analyze_pgn(req: AnalyzePgnRequest) -> Dict[str, Any]:
    try:
        parsed = parse_pgn_to_uci(req.pgn)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc))
    use_lang = norm_lang(req.lang) if req.lang else session.lang
    h = parsed["headers"]
    w_elo = _safe_int(h.get("white_elo"))
    b_elo = _safe_int(h.get("black_elo"))
    report = analyze_moves_uci(
        engine_service,
        parsed["moves_uci"],
        initial_fen=parsed["initial_fen"],
        depth=12,
        lang=use_lang,
        white_elo_hint=w_elo,
        black_elo_hint=b_elo,
        result_str=h.get("result", "*"),
    )
    report["title"] = f"{h['white']} vs {h['black']} ({h['result']})"
    report["players"] = {
        "white": h.get("white", "White"),
        "black": h.get("black", "Black"),
        "white_elo": w_elo,
        "black_elo": b_elo,
    }
    return report


@app.get("/api/analyze/saved/{game_id}")
def analyze_saved_game(game_id: int) -> Dict[str, Any]:
    gm = storage.get_game_by_id(game_id)
    if not gm:
        raise HTTPException(status_code=404, detail="Game not found")
    moves_uci = [m["uci"] for m in gm.get("moves", []) if m.get("uci")]
    if not moves_uci:
        raise HTTPException(status_code=400, detail="No moves in saved game")
    report = analyze_moves_uci(
        engine_service,
        moves_uci,
        depth=12,
        lang=session.lang,
        result_str=gm.get("result", "*"),
    )
    report["title"] = f"{gm.get('opening_name', 'Game')} ({gm.get('result')}, Bot {gm.get('bot_elo')} ELO)"
    p_col = (gm.get("player_color") or "white").lower()
    b_elo = _safe_int(gm.get("bot_elo"))
    report["players"] = {
        "white": "Ты" if p_col == "white" else f"Bot {b_elo or ''}".strip(),
        "black": "Ты" if p_col == "black" else f"Bot {b_elo or ''}".strip(),
        "white_elo": None if p_col == "white" else b_elo,
        "black_elo": None if p_col == "black" else b_elo,
    }
    return report


@app.post("/api/chesscom/upload")
def upload_chesscom_file(req: UploadPgnFileRequest) -> Dict[str, Any]:
    """
    Import Chess.com exported games from a .pgn, .txt, or .zip archive (containing .pgn files).
    Returns a clean list of all parsed games ready for 1-click Stockfish 19 Game Review!
    """
    global imported_games_cache
    try:
        raw_bytes = base64.b64decode(req.content_base64)
    except Exception:
        raise HTTPException(status_code=400, detail="Не удалось декодировать загруженный файл")

    combined_pgn_parts: List[str] = []
    fname = (req.filename or "").lower()

    if fname.endswith(".zip") or raw_bytes[:2] == b"PK":
        try:
            with zipfile.ZipFile(io.BytesIO(raw_bytes)) as zf:
                for name in zf.namelist():
                    if name.lower().endswith((".pgn", ".txt")) and not name.startswith("__MACOSX"):
                        combined_pgn_parts.append(zf.read(name).decode("utf-8", errors="ignore"))
        except zipfile.BadZipFile:
            raise HTTPException(status_code=400, detail="Повреждённый ZIP-архив")
    else:
        combined_pgn_parts.append(raw_bytes.decode("utf-8", errors="ignore"))

    full_text = "\n\n".join(combined_pgn_parts)
    games = parse_multi_pgn(full_text, max_games=100)
    if not games:
        raise HTTPException(
            status_code=400,
            detail="В файле не найдено шахматных партий в формате PGN. На Chess.com скачай файл через «Архив → Скачать (PGN)».",
        )

    _set_imported_cache(games)
    summaries = [{k: v for k, v in g.items() if k != "moves_uci"} for g in games]
    return {"count": len(summaries), "source": req.filename, "games": summaries}


@app.post("/api/chesscom/fetch_user")
def fetch_chesscom_user(req: ChessComUserRequest) -> Dict[str, Any]:
    """Fetch recent games directly from Chess.com's official public Open Data API by username."""
    username = (req.username or "").strip().lower()
    if not username or len(username) > 40:
        raise HTTPException(status_code=400, detail="Укажи корректный ник на Chess.com")

    headers = {"User-Agent": "AppleChessCoach/1.0 (local-desktop-trainer)"}

    def _fetch_json(url: str, timeout: int = 12) -> Dict[str, Any]:
        g_req = urllib.request.Request(url, headers=headers)
        with urllib.request.urlopen(g_req, timeout=timeout) as resp:
            return json.loads(resp.read().decode("utf-8"))

    try:
        archives = _fetch_json(f"https://api.chess.com/pub/player/{username}/games/archives", timeout=10).get("archives", [])
    except Exception as exc:
        raise HTTPException(status_code=404, detail=f"Не удалось найти игрока «{username}» на Chess.com ({exc})")

    if not archives:
        raise HTTPException(status_code=404, detail=f"У игрока «{username}» нет публичных партий в архиве")

    # Fetch newest monthly archive FIRST with 1 retry — NEVER silently skip it!
    newest_url = archives[-1]
    newest_data: Optional[Dict[str, Any]] = None
    last_err: Optional[Exception] = None
    for attempt in range(2):
        try:
            newest_data = _fetch_json(newest_url, timeout=12)
            break
        except Exception as exc:
            last_err = exc
            if attempt == 0:
                time.sleep(0.4)
    if newest_data is None:
        raise HTTPException(
            status_code=502,
            detail=f"Не удалось загрузить свежий архив Chess.com ({newest_url}): {last_err}",
        )

    raw_games = [
        gm for gm in (newest_data.get("games") or [])
        if gm.get("pgn") and gm.get("rules", "chess") == "chess"
    ]
    if len(raw_games) < 30 and len(archives) >= 2:
        try:
            prev_data = _fetch_json(archives[-2], timeout=12)
            for gm in (prev_data.get("games") or []):
                if gm.get("pgn") and gm.get("rules", "chess") == "chess":
                    raw_games.append(gm)
        except Exception:
            pass

    raw_games.sort(key=lambda g: int(g.get("end_time") or 0), reverse=True)
    games: List[Dict[str, Any]] = []
    for gm in raw_games:
        if len(games) >= 30:
            break
        try:
            parsed_list = parse_multi_pgn(gm["pgn"], max_games=1)
            if not parsed_list:
                continue
            item = parsed_list[0]
            w_obj = gm.get("white") or {}
            b_obj = gm.get("black") or {}
            if not item.get("white") or item["white"] in ("?", "White"):
                item["white"] = w_obj.get("username") or item.get("white") or "White"
            if not item.get("black") or item["black"] in ("?", "Black"):
                item["black"] = b_obj.get("username") or item.get("black") or "Black"
            if not item.get("white_elo") and w_obj.get("rating"):
                item["white_elo"] = str(w_obj["rating"])
            if not item.get("black_elo") and b_obj.get("rating"):
                item["black_elo"] = str(b_obj["rating"])
            et = int(gm.get("end_time") or 0)
            item["end_time"] = et
            item["time_class"] = gm.get("time_class", "")
            if et > 0:
                item["date_time"] = datetime.fromtimestamp(et, tz=timezone.utc).strftime("%d.%m %H:%M")
            item["index"] = len(games)
            games.append(item)
        except Exception:
            continue

    if not games:
        raise HTTPException(status_code=404, detail="Не удалось извлечь PGN из архива Chess.com")

    _set_imported_cache(games)
    summaries = [{k: v for k, v in g.items() if k != "moves_uci"} for g in games]
    return {"count": len(summaries), "source": f"Chess.com (@{username})", "games": summaries}


@app.post("/api/analyze/imported/{index}")
def analyze_imported_game(index: int) -> Dict[str, Any]:
    cache = _get_imported_cache()
    if index < 0 or index >= len(cache):
        raise HTTPException(status_code=404, detail="Импортированная партия не найдена")
    gm = cache[index]
    report = analyze_moves_uci(
        engine_service,
        gm["moves_uci"],
        initial_fen=gm.get("initial_fen", chess.STARTING_FEN),
        depth=12,
        lang=session.lang,
        white_elo_hint=_safe_int(gm.get("white_elo")),
        black_elo_hint=_safe_int(gm.get("black_elo")),
        result_str=gm.get("result", "*"),
    )
    w_lbl = f"{gm['white']} ({gm['white_elo']})" if gm.get("white_elo") else gm["white"]
    b_lbl = f"{gm['black']} ({gm['black_elo']})" if gm.get("black_elo") else gm["black"]
    report["title"] = f"{w_lbl} vs {b_lbl} ({gm['result']})"
    report["players"] = {
        "white": gm["white"],
        "black": gm["black"],
        "white_elo": _safe_int(gm.get("white_elo")),
        "black_elo": _safe_int(gm.get("black_elo")),
    }
    return report


@app.post("/api/analyze/universe")
def create_parallel_universe(req: UniverseRequest) -> Dict[str, Any]:
    """
    Create a 'Parallel Universe' (Chess.com 'Show Moves' + interactive sandbox)
    starting from `req.fen`, playing out the best move and 4-6 Stockfish replies
    so the user can watch WHY it is best and continue playing freely from this alternate timeline!
    """
    try:
        board = chess.Board(req.fen)
    except ValueError:
        raise HTTPException(status_code=400, detail="Invalid FEN")

    if board.is_game_over():
        raise HTTPException(status_code=400, detail="Position is already game over")

    use_lang = norm_lang(req.lang) if req.lang else session.lang
    best_uci = req.best_move_uci
    if not best_uci:
        ev0 = engine_service.analyze_position(board, depth=14, time_limit=0.25, multipv=1, include_null_threat=False)
        best_uci = ev0.get("best_move_uci")
    if not best_uci:
        raise HTTPException(status_code=400, detail="No best move available")

    mover_color = board.turn
    branch = simulate_future_branch(
        engine_service,
        board,
        best_uci,
        player_color=mover_color,
        max_plies=max(2, min(8, int(req.max_plies))),
        lang=use_lang,
    )

    # Enrich each step with eval + legal_moves so user can branch off freely at ANY step!
    for st in branch["steps"]:
        sb = chess.Board(st["fen"])
        st["legal_moves"] = _legal_moves_map(sb)
        st["turn"] = "white" if sb.turn == chess.WHITE else "black"

    reason_text = _explain_best_move_reason(board, best_uci, use_lang)
    return {
        "origin_fen": board.fen(),
        "mover_color": "white" if mover_color == chess.WHITE else "black",
        "best_uci": best_uci,
        "best_san": branch["first_san"],
        "reason": reason_text,
        "branch": branch,
    }


@app.post("/api/analyze/universe_move")
def play_in_parallel_universe(req: UniverseMoveRequest) -> Dict[str, Any]:
    """Play any free exploratory move inside the Parallel Universe sandbox!"""
    try:
        board = chess.Board(req.fen)
    except ValueError:
        raise HTTPException(status_code=400, detail="Invalid FEN")

    try:
        mv = chess.Move.from_uci(req.uci)
    except ValueError:
        raise HTTPException(status_code=400, detail="Invalid move UCI")

    if mv not in board.legal_moves:
        q_mv = chess.Move(mv.from_square, mv.to_square, promotion=chess.QUEEN)
        if q_mv in board.legal_moves:
            mv = q_mv
        else:
            raise HTTPException(status_code=400, detail="Illegal move in universe")

    use_lang = norm_lang(req.lang) if req.lang else session.lang
    san = board.san(mv)
    is_cap = board.is_capture(mv)
    is_castle = board.is_castling(mv)
    board.push(mv)

    ev = engine_service.analyze_position(board, depth=13, time_limit=0.18, multipv=2, include_null_threat=False)
    ev["badge"] = _format_eval_badge(ev.get("cp"), ev.get("mate"))
    best_next_san = ev.get("best_move_san")
    if use_lang == "en":
        comment = f"In this universe: **{san}**. Eval {ev['badge']['text']}. Best reply: **{best_next_san or '—'}**."
    elif use_lang == "he":
        comment = f"ביקום החלופי: **{san}**. הערכה {ev['badge']['text']}. התגובה הטובה ביותר: **{best_next_san or '—'}**."
    else:
        comment = f"В этой вселенной: **{san}**. Оценка {ev['badge']['text']}. Лучший ответ: **{best_next_san or '—'}**."

    return {
        "uci": mv.uci(),
        "san": san,
        "from": chess.square_name(mv.from_square),
        "to": chess.square_name(mv.to_square),
        "fen": board.fen(),
        "turn": "white" if board.turn == chess.WHITE else "black",
        "is_capture": is_cap,
        "is_castling": is_castle,
        "eval": ev,
        "legal_moves": _legal_moves_map(board) if not board.is_game_over() else {},
        "comment": comment,
    }


@app.get("/api/openings")
def get_openings() -> Dict[str, Any]:
    return {
        "repertoire": list_repertoire(),
        "mastery": storage.get_opening_mastery(),
    }


@app.get("/api/neural/status")
def neural_status() -> Dict[str, Any]:
    return {
        "applenet": apple_net.get_stats(storage),
        "engine_name": engine_service.engine_name,
        "skills": storage.get_skills(session.lang),
        "games": storage.list_games(limit=15),
    }


@app.post("/api/neural/train")
def train_neural(req: TrainRequest) -> Dict[str, Any]:
    epochs = max(1, min(40, int(req.epochs)))
    distill = max(0, min(80, int(req.new_distill_positions)))
    result = apple_net.run_training_session(
        storage=storage,
        engine_service=engine_service,
        epochs=epochs,
        new_distill_positions=distill,
    )
    result["skills"] = storage.get_skills(session.lang)
    return result


app.mount("/static", StaticFiles(directory=str(STATIC_DIR)), name="static")


@app.get("/manifest.json")
def serve_manifest() -> FileResponse:
    return FileResponse(STATIC_DIR / "manifest.json", media_type="application/manifest+json")


@app.get("/")
def serve_index() -> FileResponse:
    return FileResponse(STATIC_DIR / "index.html")


@app.get("/v2")
@app.get("/v2/")
def serve_index_v2() -> FileResponse:
    """Version 2: same coach + special effects (Thanos dust / sakura on mate, check lines, etc.)."""
    return FileResponse(STATIC_DIR / "v2" / "index.html")
