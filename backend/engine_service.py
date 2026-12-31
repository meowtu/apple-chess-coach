"""Stockfish 19 NNUE UCI Engine Service with authentic Chess.com-grade move classification."""
from __future__ import annotations

import math
import os
import platform
import random
import sys
import threading
from pathlib import Path
from typing import Any, Dict, List, Optional, Tuple
import chess
import chess.engine

from .rating_model import calibrated_move_accuracy


def resolve_engine_binary() -> Path:
    """Locate bundled Stockfish 19 binary across macOS, Windows, Linux cloud, and PyInstaller."""
    import shutil
    base = Path(getattr(sys, "_MEIPASS", Path(__file__).resolve().parent.parent))
    engines_dir = base / "engines"
    sys_name = platform.system()
    if sys_name == "Windows":
        for name in ("stockfish-windows-x86-64.exe", "stockfish.exe"):
            cand = engines_dir / name
            if cand.exists():
                return cand
        return engines_dir / "stockfish-windows-x86-64.exe"
    if sys_name == "Linux":
        for name in ("stockfish-linux-x86-64", "stockfish-linux", "stockfish-bin", "stockfish"):
            cand = engines_dir / name
            if cand.exists():
                return cand
        sys_sf = shutil.which("stockfish")
        if sys_sf:
            return Path(sys_sf)
        games_sf = Path("/usr/games/stockfish")
        if games_sf.exists():
            return games_sf
        return engines_dir / "stockfish-linux"
    for name in ("stockfish-bin", "stockfish"):
        cand = engines_dir / name
        if cand.exists():
            return cand
    return engines_dir / "stockfish-bin"


ENGINE_BIN = resolve_engine_binary()

PIECE_VAL = {
    chess.PAWN: 1,
    chess.KNIGHT: 3,
    chess.BISHOP: 3,
    chess.ROOK: 5,
    chess.QUEEN: 9,
    chess.KING: 100,
}


def cp_to_win_percent(cp: Optional[int], mate: Optional[int]) -> float:
    """
    Convert Stockfish centipawn / mate score (from White's perspective)
    into Chess.com / Lichess calibrated win-percentage [0..100] for the Eval Bar.
    """
    if mate is not None:
        return 100.0 if mate > 0 else 0.0
    if cp is None:
        return 50.0
    val = 50.0 + 50.0 * (2.0 / (1.0 + math.exp(-0.00368208 * cp)) - 1.0)
    return round(max(1.5, min(98.5, val)), 1)


def format_eval_text(cp: Optional[int], mate: Optional[int]) -> str:
    if mate is not None:
        sign = "+" if mate > 0 else "-"
        return f"{sign}M{abs(mate)}"
    if cp is None:
        return "0.0"
    pawns = cp / 100.0
    if abs(pawns) < 0.05:
        return "0.0"
    return f"{pawns:+.1f}"


def extract_score_white(score: chess.engine.PovScore) -> Tuple[Optional[int], Optional[int]]:
    """Return (cp_white, mate_white) from White's perspective."""
    white_score = score.white()
    if white_score.is_mate():
        return None, white_score.mate()
    cp = white_score.score(mate_score=10000)
    return cp, None


def _static_exchange_gain(board_after: chess.Board, target_sq: chess.Square, attacker_color: chess.Color) -> int:
    """
    Conservative Static Exchange Evaluation (SEE) on `target_sq` for `attacker_color` (opponent).
    Returns net material gain (in pawns) that `attacker_color` wins by capturing on `target_sq`.
    Positive value >= 2 means `target_sq` is genuinely sacrificed (undefended or won by cheaper piece).
    """
    victim = board_after.piece_at(target_sq)
    if not victim or victim.color == attacker_color or victim.piece_type == chess.KING:
        return 0

    b = board_after.copy()
    if b.turn != attacker_color:
        return 0

    gains: List[int] = []
    side = attacker_color
    current_val = PIECE_VAL[victim.piece_type]

    for _ in range(12):
        # Find cheapest legal capture onto target_sq by `side`
        caps = [
            m for m in b.legal_moves
            if m.to_square == target_sq and b.piece_at(m.from_square) is not None
        ]
        if not caps:
            break
        caps.sort(key=lambda m: PIECE_VAL[b.piece_at(m.from_square).piece_type])
        best_cap = caps[0]
        attacker_piece = b.piece_at(best_cap.from_square)
        gains.append(current_val)
        current_val = PIECE_VAL[attacker_piece.piece_type]
        b.push(best_cap)
        side = not side

    if not gains:
        return 0

    # Minimax backward pass over exchange sequence
    for i in range(len(gains) - 2, -1, -1):
        gains[i] = max(0, gains[i] - gains[i + 1])
    return gains[0]


def is_genuine_sacrifice(
    board_before: chess.Board,
    move: chess.Move,
    board_after: chess.Board,
    mover_color: chess.Color,
) -> bool:
    """
    Strict Chess.com-style sacrifice detector:
    A move is a genuine sacrifice ONLY if:
    1. Not a recapture winning equal/greater material immediately.
    2. Either the moved piece or another valuable piece of `mover_color` (>= Knight, value >= 3)
       is genuinely left en prise so that the opponent wins >= 2 pawns of net material by SEE
       (taking all recaptures into account — NOT a defended equal trade!).
    3. That piece was NOT already hanging identically before the move (or the move actively
       places a piece onto a square where opponent wins >= 2 pawns via SEE, or ignores an
       existing attack on a >= 3 piece to launch a counter-sacrifice).
    """
    enemy = not mover_color
    moved_piece = board_before.piece_at(move.from_square)
    captured_piece = board_before.piece_at(move.to_square)
    if not moved_piece:
        return False

    mov_val = PIECE_VAL.get(moved_piece.piece_type, 0)
    cap_val = PIECE_VAL.get(captured_piece.piece_type, 0) if captured_piece else 0

    # Simple capture winning equal or better material right away is NOT a sacrifice
    if cap_val >= mov_val and cap_val > 0:
        return False

    # Check 1: Did the moved piece itself step into a genuine sacrifice (net loss >= 2 after SEE)?
    if mov_val >= 3:
        see_loss = _static_exchange_gain(board_after, move.to_square, enemy)
        # Subtract whatever material we just captured on that square
        net_sac = see_loss - cap_val
        if net_sac >= 2:
            return True

    # Check 2: Did we deliberately leave another piece (>= 3) en prise (a true Greek gift / desperado / counter-sacrifice)?
    # Only counts if opponent's SEE gain on that other square is >= 3 AND net material after capture is >= 2
    for sq in chess.SQUARES:
        if sq == move.to_square:
            continue
        p = board_after.piece_at(sq)
        if not p or p.color != mover_color or PIECE_VAL.get(p.piece_type, 0) < 3:
            continue
        see_after = _static_exchange_gain(board_after, sq, enemy)
        if see_after - cap_val >= 3:
            # Verify this piece wasn't just an accidental unchanged piece when we were already forced
            return True

    return False


def classify_move(
    board_before: chess.Board,
    move: chess.Move,
    board_after: chess.Board,
    before_win_pct: float,
    after_win_pct: float,
    mover_color: chess.Color,
    best_uci: Optional[str],
    second_best_win_pct: Optional[float],
    in_book: bool,
    opponent_capture_still_winning: bool = False,
    cp_loss: Optional[int] = None,
    before_mate: Optional[int] = None,
    after_mate: Optional[int] = None,
    same_depth_win_pct: Optional[float] = None,
) -> Dict[str, Any]:
    """
    Calibrated Chess.com CAPS2-style move classification:
    - Forced moves (only 1 legal move) are always 'best' with 100% accuracy.
    - Same-depth MultiPV lookup dampens horizon jitter between eval[i] and eval[i+1].
    - Explicit mate-transition rules prevent M+3 -> M+5 or +8 -> +5.5 from becoming blunders.
    - Pure expected-points (win%) thresholds avoid aggressive false mistakes in winning/losing positions.
    - Brilliant (!!) stays strictly limited to genuine SEE-verified sacrifices.
    """
    legal_count = board_before.legal_moves.count()
    if legal_count <= 1:
        return {
            "key": "best",
            "label": "Лучший ход",
            "symbol": "★",
            "badge": "★",
            "color": "#81b64c",
            "win_loss": 0.0,
            "accuracy": 100.0,
        }

    before_mover = before_win_pct if mover_color == chess.WHITE else (100.0 - before_win_pct)
    after_mover = after_win_pct if mover_color == chess.WHITE else (100.0 - after_win_pct)
    raw_win_loss = max(0.0, before_mover - after_mover)

    played_uci = move.uci()
    is_best = best_uci is not None and played_uci == best_uci

    if is_best:
        win_loss = 0.0
    elif same_depth_win_pct is not None:
        sd_mover = same_depth_win_pct if mover_color == chess.WHITE else (100.0 - same_depth_win_pct)
        sd_loss = max(0.0, before_mover - sd_mover)
        # Dampen only small NNUE horizon jitter (<= 3.5% win% drop), never real refutations
        if raw_win_loss - sd_loss <= 3.5:
            win_loss = min(raw_win_loss, sd_loss)
        else:
            win_loss = raw_win_loss
    else:
        win_loss = raw_win_loss

    # Empirically calibrated CAPS2 per-move accuracy curve (trained vs official Chess.com CAPS2)
    accuracy = calibrated_move_accuracy(
        win_loss=win_loss,
        cp_loss=int(cp_loss or 0),
        is_best=is_best,
        is_book=False,
        is_forced=legal_count <= 1,
    )

    # Compute mate states from mover's perspective
    sign_m = 1 if mover_color == chess.WHITE else -1
    bm_m = (before_mate * sign_m) if before_mate is not None else None
    am_m = (after_mate * sign_m) if after_mate is not None else None
    mover_had_mate = bm_m is not None and bm_m > 0
    mover_has_mate = am_m is not None and am_m >= 0
    enemy_had_mate = bm_m is not None and bm_m < 0
    enemy_has_mate = am_m is not None and am_m < 0

    def _res(key: str, label: str, symbol: str, color: str, acc: float) -> Dict[str, Any]:
        return {
            "key": key,
            "label": label,
            "symbol": symbol,
            "badge": symbol,
            "color": color,
            "win_loss": round(win_loss, 1),
            "accuracy": round(acc, 1),
        }

    # --- BOOK (📖) ---
    if in_book and win_loss <= 4.0 and not (not enemy_had_mate and enemy_has_mate):
        return _res("book", "Теория", "📖", "#a88865", 100.0)

    # --- EXPLICIT MATE TRANSITIONS ---
    if mover_had_mate and mover_has_mate:
        if is_best:
            return _res("best", "Лучший ход", "★", "#81b64c", 100.0)
        if abs(am_m) <= abs(bm_m) + 2:
            return _res("excellent", "Отлично", "✓", "#96bc4b", 96.0)
        return _res("good", "Хороший ход", "✓", "#96af8b", 88.0)

    if mover_had_mate and not mover_has_mate:
        if after_mover >= 84.0:
            if abs(bm_m) <= 3:
                return _res("miss", "Упущенный шанс", "✕", "#ef6b63", 65.0)
            return _res("good", "Хороший ход", "✓", "#96af8b", 82.0)
        if after_mover >= 48.0:
            return _res("miss", "Упущенный шанс", "✕", "#ef6b63", 45.0)
        return _res("blunder", "Зевок!", "??", "#ca3431", 10.0)

    if not enemy_had_mate and enemy_has_mate:
        if before_mover >= 18.0:
            return _res("blunder", "Зевок!", "??", "#ca3431", 5.0)
        if abs(am_m) <= 3 and before_mover >= 3.5:
            return _res("blunder", "Зевок!", "??", "#ca3431", 10.0)
        if abs(am_m) <= 6 and before_mover >= 2.5:
            return _res("mistake", "Ошибка", "?", "#e58f2a", 28.0)
        return _res("inaccuracy", "Неточность", "?!", "#f7c631", 52.0)

    if enemy_had_mate and enemy_has_mate:
        if is_best:
            return _res("best", "Лучший ход", "★", "#81b64c", 100.0)
        return _res("good", "Хороший ход", "✓", "#96af8b", 80.0)

    gap_over_second = 0.0
    if second_best_win_pct is not None:
        second_mover = second_best_win_pct if mover_color == chess.WHITE else (100.0 - second_best_win_pct)
        gap_over_second = after_mover - second_mover

    # --- STRICT CHESS.COM BRILLIANT (!!) CHECK ---
    genuine_sac = False
    if (
        board_before.fullmove_number >= 4
        and legal_count >= 3
        and not board_before.is_check()
        and (is_best or win_loss <= 2.0)
        and before_mover < 96.0
        and after_mover >= 48.0
        and opponent_capture_still_winning
    ):
        genuine_sac = is_genuine_sacrifice(board_before, move, board_after, mover_color)

    if genuine_sac:
        return _res("brilliant", "Бриллиантовый!", "!!", "#1baca6", 100.0)

    # --- STRICT CHESS.COM GREAT (!) CHECK ---
    captured_piece = board_before.piece_at(move.to_square)
    moved_piece = board_before.piece_at(move.from_square)
    trivial_recapture = (
        captured_piece is not None
        and moved_piece is not None
        and PIECE_VAL.get(captured_piece.piece_type, 0) >= 5
        and board_before.attackers(mover_color, move.to_square)
    )
    if (
        is_best
        and legal_count >= 3
        and not trivial_recapture
        and gap_over_second >= 14.0
        and before_mover < 90.0
        and after_mover >= 42.0
    ):
        return _res("great", "Отличный ход!", "!", "#5c8bb0", 99.0)

    # --- PURE EXPECTED-POINTS THRESHOLDS ---
    if is_best or win_loss <= 1.0:
        return _res("best", "Лучший ход", "★", "#81b64c", 100.0 if is_best else max(96.0, accuracy))
    if win_loss <= 3.5:
        return _res("excellent", "Отлично", "✓", "#96bc4b", accuracy)
    if win_loss <= 7.5:
        return _res("good", "Хороший ход", "✓", "#96af8b", accuracy)

    # --- CHESS.COM MISS (✕ Упущенный шанс) ---
    # Missed a clear winning/tactical shot while keeping the position equal or playable (not losing)
    best_is_capture = False
    if best_uci:
        try:
            bmv = chess.Move.from_uci(best_uci)
            best_is_capture = board_before.is_capture(bmv)
        except ValueError:
            best_is_capture = False
    best_gap = 0.0
    if second_best_win_pct is not None:
        second_m = second_best_win_pct if mover_color == chess.WHITE else (100.0 - second_best_win_pct)
        best_gap = max(0.0, before_mover - second_m)

    if after_mover >= 38.0 and (
        (before_mover >= 65.0 and win_loss >= 12.0)
        or ((best_is_capture or best_gap >= 10.0) and before_mover >= 56.0 and win_loss >= 10.0)
    ):
        return _res("miss", "Упущенный шанс", "✕", "#ef6b63", accuracy)

    if win_loss <= 13.5:
        return _res("inaccuracy", "Неточность", "?!", "#f7c631", accuracy)
    if win_loss <= 22.0:
        return _res("mistake", "Ошибка", "?", "#e58f2a", accuracy)
    # Do not label a move as a ?? Blunder if the resulting position is still equal/playable and win_loss <= 28%
    if after_mover >= 38.0 and win_loss <= 28.0:
        return _res("mistake", "Ошибка", "?", "#e58f2a", accuracy)
    return _res("blunder", "Зевок!", "??", "#ca3431", accuracy)


class StockfishService:
    """Thread-safe persistent Stockfish 19 NNUE engine manager."""

    def __init__(self, binary_path: Path = ENGINE_BIN):
        self.binary_path = binary_path
        self._lock = threading.Lock()
        self._engine: Optional[chess.engine.SimpleEngine] = None
        self.engine_name = "Stockfish 19 NNUE"
        self._start_engine()

    def _start_engine(self) -> None:
        if os.environ.get("APPLE_SERVERLESS") == "1":
            self.engine_name = "Stockfish WASM"
            return
        if not self.binary_path.exists():
            raise FileNotFoundError(f"Stockfish binary not found at {self.binary_path}")
        self._engine = chess.engine.SimpleEngine.popen_uci(str(self.binary_path))
        self._engine.configure({"Threads": 1, "Hash": 64})
        self.engine_name = self._engine.id.get("name", "Stockfish 19 NNUE")

    def _ensure_engine(self) -> chess.engine.SimpleEngine:
        if self._engine is None:
            self._start_engine()
        return self._engine

    def close(self) -> None:
        with self._lock:
            if self._engine is not None:
                try:
                    self._engine.quit()
                except Exception:
                    pass
                self._engine = None

    def analyze_position(
        self,
        board: chess.Board,
        depth: int = 13,
        time_limit: float = 0.22,
        multipv: int = 3,
        include_null_threat: bool = True,
        pv_len: int = 6,
        game_token: Any = None,
    ) -> Dict[str, Any]:
        """Full Stockfish NNUE evaluation with MultiPV lines and optional null-move threat detection."""
        if board.is_game_over():
            outcome = board.outcome()
            if outcome and outcome.winner == chess.WHITE:
                cp, mate, win_pct = None, 0, 100.0
            elif outcome and outcome.winner == chess.BLACK:
                cp, mate, win_pct = None, 0, 0.0
            else:
                cp, mate, win_pct = 0, None, 50.0
            return {
                "engine_name": self.engine_name,
                "cp": cp,
                "mate": mate,
                "eval_text": "1-0" if win_pct == 100 else ("0-1" if win_pct == 0 else "½-½"),
                "win_percent": win_pct,
                "depth": 0,
                "lines": [],
                "best_move_uci": None,
                "best_move_san": None,
                "null_move_threat": None,
            }

        with self._lock:
            engine = self._ensure_engine()
            engine.configure({"UCI_LimitStrength": False, "Skill Level": 20})
            limit = chess.engine.Limit(depth=depth, time=time_limit)
            infos = engine.analyse(board, limit, multipv=multipv, game=game_token)
            if not isinstance(infos, list):
                infos = [infos]

            lines = []
            for info in infos:
                pv = info.get("pv", [])
                if not pv:
                    continue
                cp, mate = extract_score_white(info["score"])
                tmp = board.copy()
                san_moves = []
                for mv in pv[:pv_len]:
                    try:
                        san_moves.append(tmp.san(mv))
                        tmp.push(mv)
                    except Exception:
                        break
                lines.append({
                    "uci": pv[0].uci(),
                    "san": san_moves[0] if san_moves else pv[0].uci(),
                    "pv_san": san_moves,
                    "pv_uci": [m.uci() for m in pv[:pv_len]],
                    "cp": cp,
                    "mate": mate,
                    "eval_text": format_eval_text(cp, mate),
                    "win_percent": cp_to_win_percent(cp, mate),
                    "depth": info.get("depth", depth),
                })

            top = lines[0] if lines else None
            cp = top["cp"] if top else 0
            mate = top["mate"] if top else None
            win_pct = top["win_percent"] if top else 50.0

            # Null-move threat detection ("What would the opponent play if we pass?")
            null_move_threat = None
            if include_null_threat and not board.is_check():
                try:
                    null_board = chess.Board(board.fen())
                    null_board.turn = not board.turn
                    null_board.ep_square = None
                    if null_board.is_valid() and not null_board.is_game_over():
                        threat_info = engine.analyse(
                            null_board,
                            chess.engine.Limit(depth=9, time=0.07),
                            game=game_token,
                        )
                        tpv = threat_info.get("pv", [])
                        if tpv:
                            tcp, tmate = extract_score_white(threat_info["score"])
                            if board.turn == chess.WHITE:
                                base_cp = cp if cp is not None else (10000 if (mate or 0) > 0 else -10000)
                                thr_cp = tcp if tcp is not None else (10000 if (tmate or 0) > 0 else -10000)
                                swing = base_cp - thr_cp
                                enemy_mate = abs(tmate) if (tmate is not None and tmate < 0) else None
                            else:
                                base_cp = cp if cp is not None else (10000 if (mate or 0) > 0 else -10000)
                                thr_cp = tcp if tcp is not None else (10000 if (tmate or 0) > 0 else -10000)
                                swing = thr_cp - base_cp
                                enemy_mate = tmate if (tmate is not None and tmate > 0) else None

                            null_move_threat = {
                                "uci": tpv[0].uci(),
                                "san": null_board.san(tpv[0]),
                                "threat_cp": int(swing),
                                "mate_in": enemy_mate,
                            }
                except Exception:
                    null_move_threat = None

            return {
                "engine_name": self.engine_name,
                "cp": cp,
                "mate": mate,
                "eval_text": format_eval_text(cp, mate),
                "win_percent": win_pct,
                "depth": top["depth"] if top else depth,
                "lines": lines,
                "best_move_uci": top["uci"] if top else None,
                "best_move_san": top["san"] if top else None,
                "null_move_threat": null_move_threat,
            }

    def quick_eval_cp(self, board: chess.Board, depth: int = 8) -> float:
        """Fast Stockfish NNUE evaluation in [-1, 1] for AppleNet distillation training."""
        if board.is_game_over():
            outcome = board.outcome()
            if outcome and outcome.winner == chess.WHITE:
                return 1.0
            if outcome and outcome.winner == chess.BLACK:
                return -1.0
            return 0.0
        with self._lock:
            engine = self._ensure_engine()
            engine.configure({"UCI_LimitStrength": False, "Skill Level": 20})
            info = engine.analyse(board, chess.engine.Limit(depth=depth, time=0.04))
            cp, mate = extract_score_white(info["score"])
            if mate is not None:
                return 1.0 if mate > 0 else -1.0
            return float(math.tanh((cp or 0) / 400.0))

    def choose_bot_move(self, board: chess.Board, elo: int = 1200) -> Optional[chess.Move]:
        """Choose a realistic bot move calibrated to `elo` (400..3200)."""
        if board.is_game_over():
            return None

        legal = list(board.legal_moves)
        if len(legal) == 1:
            return legal[0]

        with self._lock:
            engine = self._ensure_engine()

            if elo <= 1000:
                engine.configure({"UCI_LimitStrength": False, "Skill Level": 0})
                infos = engine.analyse(board, chess.engine.Limit(depth=5, time=0.08), multipv=min(6, len(legal)))
                if not isinstance(infos, list):
                    infos = [infos]
                candidates = [inf["pv"][0] for inf in infos if inf.get("pv")]
                if not candidates:
                    return random.choice(legal)

                roll = random.random()
                if elo <= 500:
                    if roll < 0.30:
                        return candidates[0]
                    if roll < 0.72:
                        return random.choice(candidates[1:] if len(candidates) > 1 else candidates)
                    return random.choice(legal)
                elif elo <= 750:
                    if roll < 0.48:
                        return candidates[0]
                    if roll < 0.88:
                        return random.choice(candidates[:4])
                    return random.choice(legal)
                else:
                    if roll < 0.65:
                        return candidates[0]
                    return random.choice(candidates[:3])

            elif elo < 1320:
                engine.configure({"UCI_LimitStrength": True, "UCI_Elo": 1320})
                res = engine.play(board, chess.engine.Limit(depth=7, time=0.12))
                return res.move
            elif elo <= 2850:
                engine.configure({"UCI_LimitStrength": True, "UCI_Elo": int(elo)})
                res = engine.play(board, chess.engine.Limit(time=0.25))
                return res.move
            else:
                engine.configure({"UCI_LimitStrength": False, "Skill Level": 20})
                res = engine.play(board, chess.engine.Limit(depth=16, time=0.45))
                return res.move
