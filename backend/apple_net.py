"""
AppleNet — Personal Trainable Chess Neural Network (NumPy Residual MLP + AdamW).

Learns from:
1. Knowledge distillation from Stockfish 19 NNUE on diverse opening/tactical positions.
2. Online & batch learning directly from the user's own games and mistakes!

Outputs:
- neural_eval in [-1, +1] (White advantage)
- blunder_risk in [0, 1] (personal probability of making a mistake in this position type)
- weakness_probs[6] (predicted risk across 6 chess themes: openings, tactics, piece_safety, king_safety, development, endgame)
"""
from __future__ import annotations

import json
import math
import random
import time
from pathlib import Path
from typing import Any, Dict, List, Optional, Tuple
import chess
import numpy as np

from .openings import OPENING_REPERTOIRE
from .storage import Storage


MODEL_PATH = Path(__file__).resolve().parent.parent / "data" / "applenet_weights.npz"
META_PATH = Path(__file__).resolve().parent.parent / "data" / "applenet_meta.json"

WEAKNESS_KEYS = [
    "openings",
    "tactics",
    "piece_safety",
    "king_safety",
    "development",
    "endgame",
]

PIECE_ORDER = [
    (chess.PAWN, chess.WHITE),
    (chess.KNIGHT, chess.WHITE),
    (chess.BISHOP, chess.WHITE),
    (chess.ROOK, chess.WHITE),
    (chess.QUEEN, chess.WHITE),
    (chess.KING, chess.WHITE),
    (chess.PAWN, chess.BLACK),
    (chess.KNIGHT, chess.BLACK),
    (chess.BISHOP, chess.BLACK),
    (chess.ROOK, chess.BLACK),
    (chess.QUEEN, chess.BLACK),
    (chess.KING, chess.BLACK),
]

PIECE_VAL = {
    chess.PAWN: 1.0,
    chess.KNIGHT: 3.0,
    chess.BISHOP: 3.25,
    chess.ROOK: 5.0,
    chess.QUEEN: 9.0,
    chess.KING: 0.0,
}

CENTER_SQUARES = [chess.E4, chess.D4, chess.E5, chess.D5]


def encode_board(board: chess.Board) -> np.ndarray:
    """
    Encode any chess position into a rich 784-dim feature vector:
    - 12 x 64 = 768 binary piece planes
    - 16 tactical & positional features (material, hanging pieces, center control, king safety, castling, phase, mobility)
    """
    vec = np.zeros(784, dtype=np.float32)

    # 12 piece planes
    for idx, (pt, color) in enumerate(PIECE_ORDER):
        offset = idx * 64
        for sq in board.pieces(pt, color):
            vec[offset + sq] = 1.0

    # Extra 16 positional & tactical features
    w_mat = sum(len(board.pieces(pt, chess.WHITE)) * PIECE_VAL[pt] for pt in PIECE_VAL)
    b_mat = sum(len(board.pieces(pt, chess.BLACK)) * PIECE_VAL[pt] for pt in PIECE_VAL)
    total_mat = w_mat + b_mat

    # Hanging / attacked pieces count
    w_hanging = 0
    b_hanging = 0
    for sq in chess.SQUARES:
        p = board.piece_at(sq)
        if not p or p.piece_type == chess.KING:
            continue
        attackers = len(board.attackers(not p.color, sq))
        defenders = len(board.attackers(p.color, sq))
        if attackers > 0 and defenders == 0:
            if p.color == chess.WHITE:
                w_hanging += 1
            else:
                b_hanging += 1

    # Center control
    w_center = sum(1 for sq in CENTER_SQUARES if board.is_attacked_by(chess.WHITE, sq))
    b_center = sum(1 for sq in CENTER_SQUARES if board.is_attacked_by(chess.BLACK, sq))

    # Development (knights & bishops off back rank)
    w_dev = sum(
        1
        for pt in (chess.KNIGHT, chess.BISHOP)
        for sq in board.pieces(pt, chess.WHITE)
        if chess.square_rank(sq) > 0
    )
    b_dev = sum(
        1
        for pt in (chess.KNIGHT, chess.BISHOP)
        for sq in board.pieces(pt, chess.BLACK)
        if chess.square_rank(sq) < 7
    )

    f = 768
    vec[f + 0] = 1.0 if board.turn == chess.WHITE else -1.0
    vec[f + 1] = np.clip((w_mat - b_mat) / 12.0, -2.0, 2.0)
    vec[f + 2] = np.clip(total_mat / 78.0, 0.0, 1.0)  # game phase: 1=opening, 0=endgame
    vec[f + 3] = 1.0 if board.has_kingside_castling_rights(chess.WHITE) else 0.0
    vec[f + 4] = 1.0 if board.has_queenside_castling_rights(chess.WHITE) else 0.0
    vec[f + 5] = 1.0 if board.has_kingside_castling_rights(chess.BLACK) else 0.0
    vec[f + 6] = 1.0 if board.has_queenside_castling_rights(chess.BLACK) else 0.0
    vec[f + 7] = 1.0 if board.is_check() else 0.0
    vec[f + 8] = min(1.0, w_hanging / 3.0)
    vec[f + 9] = min(1.0, b_hanging / 3.0)
    vec[f + 10] = w_center / 4.0
    vec[f + 11] = b_center / 4.0
    vec[f + 12] = w_dev / 4.0
    vec[f + 13] = b_dev / 4.0
    vec[f + 14] = min(1.0, board.fullmove_number / 40.0)
    vec[f + 15] = min(1.0, board.legal_moves.count() / 45.0)
    return vec


def _gelu(x: np.ndarray) -> np.ndarray:
    return 0.5 * x * (1.0 + np.tanh(math.sqrt(2.0 / math.pi) * (x + 0.044715 * np.power(x, 3))))


def _gelu_grad(x: np.ndarray) -> np.ndarray:
    c = math.sqrt(2.0 / math.pi)
    inner = c * (x + 0.044715 * np.power(x, 3))
    t = np.tanh(inner)
    sech2 = 1.0 - t * t
    return 0.5 * (1.0 + t) + 0.5 * x * sech2 * c * (1.0 + 3.0 * 0.044715 * x * x)


def _sigmoid(x: np.ndarray) -> np.ndarray:
    x_clip = np.clip(x, -20.0, 20.0)
    return 1.0 / (1.0 + np.exp(-x_clip))


class AppleNet:
    """
    Genuine trainable neural network with:
      Input(784) -> Linear(192) -> GELU -> Residual(192->192) -> Linear(96) -> GELU -> Output(8)
    Output 0: tanh -> neural_eval in [-1, 1]
    Output 1: sigmoid -> personal blunder risk in [0, 1]
    Outputs 2..7: sigmoid -> 6 personal weakness theme risks in [0, 1]
    """

    INPUT_DIM = 784
    H1 = 192
    H2 = 96
    OUT_DIM = 8  # 1 eval + 1 blunder_risk + 6 weakness categories

    def __init__(self, model_path: Path = MODEL_PATH, meta_path: Path = META_PATH):
        self.model_path = model_path
        self.meta_path = meta_path
        self.model_path.parent.mkdir(parents=True, exist_ok=True)
        self.params: Dict[str, np.ndarray] = {}
        self.m: Dict[str, np.ndarray] = {}
        self.v: Dict[str, np.ndarray] = {}
        self.step_t = 0
        self.meta: Dict[str, Any] = {
            "total_epochs": 0,
            "total_steps": 0,
            "samples_seen": 0,
            "last_loss": None,
            "loss_history": [],
            "eval_mae_history": [],
            "last_trained_at": None,
        }
        self._init_or_load()

    def _init_weights(self) -> None:
        rng = np.random.default_rng(42)
        self.params = {
            "W1": (rng.standard_normal((self.INPUT_DIM, self.H1)) * math.sqrt(2.0 / self.INPUT_DIM)).astype(np.float32),
            "b1": np.zeros(self.H1, dtype=np.float32),
            "Wr1": (rng.standard_normal((self.H1, self.H1)) * math.sqrt(1.0 / self.H1)).astype(np.float32),
            "br1": np.zeros(self.H1, dtype=np.float32),
            "W2": (rng.standard_normal((self.H1, self.H2)) * math.sqrt(2.0 / self.H1)).astype(np.float32),
            "b2": np.zeros(self.H2, dtype=np.float32),
            "W3": (rng.standard_normal((self.H2, self.OUT_DIM)) * math.sqrt(1.0 / self.H2)).astype(np.float32),
            "b3": np.zeros(self.OUT_DIM, dtype=np.float32),
        }
        # Slight prior bias: neutral eval (0), moderate blunder risk (~0.25)
        self.params["b3"][1:] = -1.1
        self._reset_adam()

    def _reset_adam(self) -> None:
        self.m = {k: np.zeros_like(v) for k, v in self.params.items()}
        self.v = {k: np.zeros_like(v) for k, v in self.params.items()}
        self.step_t = 0

    def _init_or_load(self) -> None:
        if self.model_path.exists():
            try:
                data = np.load(self.model_path)
                self.params = {k: data[k].astype(np.float32) for k in data.files}
                self._reset_adam()
                if self.meta_path.exists():
                    self.meta = json.loads(self.meta_path.read_text(encoding="utf-8"))
                return
            except Exception:
                pass
        self._init_weights()
        self.save()

    def save(self) -> None:
        np.savez(self.model_path, **self.params)
        self.meta_path.write_text(json.dumps(self.meta, ensure_ascii=False, indent=2), encoding="utf-8")

    def parameter_count(self) -> int:
        return int(sum(v.size for v in self.params.values()))

    def forward(self, X: np.ndarray) -> Tuple[np.ndarray, Dict[str, np.ndarray]]:
        z1 = X @ self.params["W1"] + self.params["b1"]
        a1 = _gelu(z1)

        zr = a1 @ self.params["Wr1"] + self.params["br1"]
        ar = _gelu(zr) + a1  # Residual skip connection!

        z2 = ar @ self.params["W2"] + self.params["b2"]
        a2 = _gelu(z2)

        logits = a2 @ self.params["W3"] + self.params["b3"]

        out = np.empty_like(logits)
        out[:, 0] = np.tanh(logits[:, 0])
        out[:, 1:] = _sigmoid(logits[:, 1:])

        cache = {"X": X, "z1": z1, "a1": a1, "zr": zr, "ar": ar, "z2": z2, "a2": a2, "logits": logits, "out": out}
        return out, cache

    def predict(self, board: chess.Board) -> Dict[str, Any]:
        x = encode_board(board)[None, :]
        out, _ = self.forward(x)
        row = out[0]
        neural_eval = float(row[0])
        # Convert [-1, 1] tanh eval back to approximate centipawns for comparison with Stockfish
        approx_cp = int(math.atanh(max(-0.995, min(0.995, neural_eval))) * 400.0)
        blunder_risk = float(row[1])
        weakness_risks = {
            WEAKNESS_KEYS[i]: round(float(row[2 + i]) * 100.0, 1)
            for i in range(len(WEAKNESS_KEYS))
        }
        top_risk_cat = max(weakness_risks, key=weakness_risks.get)
        return {
            "neural_eval": round(neural_eval, 3),
            "approx_cp": approx_cp,
            "approx_eval_text": f"{approx_cp / 100.0:+.1f}",
            "blunder_risk_pct": round(blunder_risk * 100.0, 1),
            "weakness_risks": weakness_risks,
            "top_risk_theme": top_risk_cat,
        }

    def train_batch(
        self,
        X: np.ndarray,
        y_eval: np.ndarray,
        y_blunder: np.ndarray,
        y_weakness: np.ndarray,
        lr: float = 0.0025,
        weight_decay: float = 1e-4,
    ) -> Tuple[float, float]:
        """One full forward + backpropagation + AdamW update step."""
        B = X.shape[0]
        out, c = self.forward(X)

        pred_eval = out[:, 0]
        pred_blunder = out[:, 1]
        pred_weak = out[:, 2:]

        # Loss: MSE on eval + BCE on blunder risk & weakness tags
        eps = 1e-6
        eval_loss = float(np.mean((pred_eval - y_eval) ** 2))
        eval_mae = float(np.mean(np.abs(pred_eval - y_eval)))
        blunder_loss = float(
            -np.mean(
                y_blunder * np.log(np.clip(pred_blunder, eps, 1 - eps))
                + (1 - y_blunder) * np.log(np.clip(1 - pred_blunder, eps, 1 - eps))
            )
        )
        weak_loss = float(
            -np.mean(
                y_weakness * np.log(np.clip(pred_weak, eps, 1 - eps))
                + (1 - y_weakness) * np.log(np.clip(1 - pred_weak, eps, 1 - eps))
            )
        )
        total_loss = 1.6 * eval_loss + 0.7 * blunder_loss + 0.4 * weak_loss

        # Gradients wrt logits
        dlogits = np.zeros_like(c["logits"])
        dlogits[:, 0] = (2.0 * 1.6 / B) * (pred_eval - y_eval) * (1.0 - pred_eval * pred_eval)
        dlogits[:, 1] = (0.7 / B) * (pred_blunder - y_blunder)
        dlogits[:, 2:] = (0.4 / (B * 6.0)) * (pred_weak - y_weakness)

        # Backprop Layer 3
        grads: Dict[str, np.ndarray] = {}
        grads["W3"] = c["a2"].T @ dlogits
        grads["b3"] = np.sum(dlogits, axis=0)
        da2 = dlogits @ self.params["W3"].T

        # Backprop Layer 2
        dz2 = da2 * _gelu_grad(c["z2"])
        grads["W2"] = c["ar"].T @ dz2
        grads["b2"] = np.sum(dz2, axis=0)
        dar = dz2 @ self.params["W2"].T

        # Backprop Residual Block (ar = gelu(zr) + a1)
        dzr = dar * _gelu_grad(c["zr"])
        grads["Wr1"] = c["a1"].T @ dzr
        grads["br1"] = np.sum(dzr, axis=0)
        da1 = dar + (dzr @ self.params["Wr1"].T)

        # Backprop Layer 1
        dz1 = da1 * _gelu_grad(c["z1"])
        grads["W1"] = c["X"].T @ dz1
        grads["b1"] = np.sum(dz1, axis=0)

        # AdamW update with gradient clipping
        self.step_t += 1
        beta1, beta2, adam_eps = 0.9, 0.999, 1e-8
        bc1 = 1.0 - beta1 ** self.step_t
        bc2 = 1.0 - beta2 ** self.step_t

        for k, g in grads.items():
            g = np.clip(g, -2.0, 2.0)
            self.m[k] = beta1 * self.m[k] + (1.0 - beta1) * g
            self.v[k] = beta2 * self.v[k] + (1.0 - beta2) * (g * g)
            m_hat = self.m[k] / bc1
            v_hat = self.v[k] / bc2
            if k.startswith("W"):
                self.params[k] -= lr * weight_decay * self.params[k]
            self.params[k] -= lr * m_hat / (np.sqrt(v_hat) + adam_eps)

        self.meta["total_steps"] += 1
        self.meta["samples_seen"] += B
        return total_loss, eval_mae

    def train_online_sample(
        self,
        board: chess.Board,
        target_eval: float,
        blunder_label: float,
        weakness_tags: List[str],
    ) -> float:
        """Immediate 2-step online adaptation after a user move."""
        X = encode_board(board)[None, :]
        y_eval = np.array([target_eval], dtype=np.float32)
        y_blunder = np.array([blunder_label], dtype=np.float32)
        y_weak = np.zeros((1, 6), dtype=np.float32)
        for i, key in enumerate(WEAKNESS_KEYS):
            if key in weakness_tags:
                y_weak[0, i] = 1.0

        loss = 0.0
        for _ in range(2):
            loss, _ = self.train_batch(X, y_eval, y_blunder, y_weak, lr=0.0012)
        self.meta["last_loss"] = round(loss, 4)
        self.meta["last_trained_at"] = time.time()
        self.save()
        return loss

    def generate_distillation_positions(self, engine_service, count: int = 36) -> List[Dict[str, Any]]:
        """
        Generate diverse realistic chess positions (openings + tactical midgames + endgames)
        and label them with Stockfish 19 NNUE for knowledge distillation!
        """
        generated: List[Dict[str, Any]] = []
        for _ in range(count):
            board = chess.Board()
            # 50% start along real repertoire openings, 50% random opening/midgame rollout
            if random.random() < 0.6:
                line = random.choice(OPENING_REPERTOIRE)
                upto = random.randint(2, len(line.moves_uci))
                for uci in line.moves_uci[:upto]:
                    mv = chess.Move.from_uci(uci)
                    if mv in board.legal_moves:
                        board.push(mv)
                extra_plies = random.randint(0, 10)
            else:
                extra_plies = random.randint(4, 22)

            for _p in range(extra_plies):
                if board.is_game_over():
                    break
                legal = list(board.legal_moves)
                # Prefer captures/checks slightly to create richer tactical positions
                tactical = [m for m in legal if board.is_capture(m) or board.gives_check(m)]
                mv = random.choice(tactical) if (tactical and random.random() < 0.45) else random.choice(legal)
                board.push(mv)

            if board.is_game_over():
                continue

            sf_val = engine_service.quick_eval_cp(board, depth=7)
            # Estimate synthetic tactical sharpness / blunder risk from hanging pieces & check
            hanging = 0
            for sq in chess.SQUARES:
                p = board.piece_at(sq)
                if p and p.piece_type != chess.KING:
                    if board.attackers(not p.color, sq) and not board.attackers(p.color, sq):
                        hanging += 1
            blunder_prob = min(0.95, 0.12 + 0.25 * hanging + (0.25 if board.is_check() else 0.0))
            tags = []
            if board.fullmove_number <= 10:
                tags.append("openings")
            if hanging > 0:
                tags.append("piece_safety")
            if board.is_check():
                tags.append("king_safety")
            if abs(sf_val) > 0.35:
                tags.append("tactics")

            generated.append({
                "fen": board.fen(),
                "target_eval": sf_val,
                "blunder_label": blunder_prob,
                "weakness_tags": tags,
            })
        return generated

    def run_training_session(
        self,
        storage: Storage,
        engine_service,
        epochs: int = 12,
        new_distill_positions: int = 32,
        batch_size: int = 24,
    ) -> Dict[str, Any]:
        """
        Full interactive training session:
        1. Distills fresh positions from Stockfish 19 NNUE into SQLite.
        2. Loads both Stockfish-distilled samples AND all user game samples (upweighted 2x!).
        3. Runs `epochs` of mini-batch AdamW training and records live loss curve!
        """
        t0 = time.time()
        if new_distill_positions > 0:
            fresh = self.generate_distillation_positions(engine_service, count=new_distill_positions)
            for item in fresh:
                storage.add_training_sample(
                    fen=item["fen"],
                    target_eval=item["target_eval"],
                    blunder_label=item["blunder_label"],
                    weakness_tags=item["weakness_tags"],
                    source="stockfish_distill",
                )

        samples = storage.get_training_samples(limit=1200)
        if not samples:
            return {"status": "empty", "epochs_run": 0}

        # Encode dataset (upweight user's own games so the network adapts strongly to the user!)
        X_list, ye_list, yb_list, yw_list = [], [], [], []
        for s in samples:
            try:
                b = chess.Board(s["fen"])
            except Exception:
                continue
            enc = encode_board(b)
            yw = np.zeros(6, dtype=np.float32)
            for i, key in enumerate(WEAKNESS_KEYS):
                if key in s["weakness_tags"]:
                    yw[i] = 1.0
            repeat = 2 if s["source"] == "user_game" else 1
            for _ in range(repeat):
                X_list.append(enc)
                ye_list.append(s["target_eval"])
                yb_list.append(s["blunder_label"])
                yw_list.append(yw)

        X_all = np.stack(X_list, axis=0)
        ye_all = np.array(ye_list, dtype=np.float32)
        yb_all = np.array(yb_list, dtype=np.float32)
        yw_all = np.stack(yw_list, axis=0)

        n = X_all.shape[0]
        session_losses: List[float] = []
        session_maes: List[float] = []

        for ep in range(epochs):
            perm = np.random.permutation(n)
            lr = 0.003 * (0.5 * (1.0 + math.cos(math.pi * ep / max(1, epochs))))
            lr = max(0.0005, lr)
            ep_losses = []
            ep_maes = []
            for start in range(0, n, batch_size):
                idx = perm[start : start + batch_size]
                loss, mae = self.train_batch(
                    X_all[idx], ye_all[idx], yb_all[idx], yw_all[idx], lr=lr
                )
                ep_losses.append(loss)
                ep_maes.append(mae)

            avg_loss = round(float(np.mean(ep_losses)), 4)
            avg_mae = round(float(np.mean(ep_maes)), 4)
            session_losses.append(avg_loss)
            session_maes.append(avg_mae)
            self.meta["total_epochs"] += 1
            self.meta["loss_history"].append(avg_loss)
            self.meta["eval_mae_history"].append(avg_mae)

        # Keep last 60 points in history for clean charting
        self.meta["loss_history"] = self.meta["loss_history"][-60:]
        self.meta["eval_mae_history"] = self.meta["eval_mae_history"][-60:]
        self.meta["last_loss"] = session_losses[-1]
        self.meta["last_trained_at"] = time.time()
        self.save()

        return {
            "status": "trained",
            "epochs_run": epochs,
            "dataset_size": n,
            "new_distilled": new_distill_positions,
            "start_loss": session_losses[0],
            "end_loss": session_losses[-1],
            "end_mae": session_maes[-1],
            "duration_sec": round(time.time() - t0, 2),
            "stats": self.get_stats(storage),
        }

    def get_stats(self, storage: Storage) -> Dict[str, Any]:
        counts = storage.count_training_samples()
        return {
            "name": "AppleNet v1 (Residual MLP)",
            "architecture": "784 → 192 (GELU) → ResBlock(192) → 96 (GELU) → 8 (Eval + Blunder + 6 Skills)",
            "parameters": self.parameter_count(),
            "total_epochs": self.meta["total_epochs"],
            "total_steps": self.meta["total_steps"],
            "samples_seen": self.meta["samples_seen"],
            "last_loss": self.meta["last_loss"],
            "loss_history": self.meta["loss_history"],
            "eval_mae_history": self.meta["eval_mae_history"],
            "last_trained_at": self.meta["last_trained_at"],
            "dataset": counts,
        }
