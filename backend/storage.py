"""SQLite persistence for games, AppleNet training data, and user skill profile."""
from __future__ import annotations

import json
import os
import sqlite3
import time
from pathlib import Path
from typing import Any, Dict, List, Optional


DATA_DIR = Path(__file__).resolve().parent.parent / "data"
DB_PATH = DATA_DIR / "apple_chess.db"


class Storage:
    def __init__(self, db_path: Path = DB_PATH):
        self.db_path = db_path
        self.db_path.parent.mkdir(parents=True, exist_ok=True)
        self._init_db()

    def _connect(self) -> sqlite3.Connection:
        conn = sqlite3.connect(self.db_path)
        conn.row_factory = sqlite3.Row
        return conn

    def _init_db(self) -> None:
        with self._connect() as conn:
            conn.executescript(
                """
                CREATE TABLE IF NOT EXISTS games (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    created_at REAL NOT NULL,
                    player_color TEXT NOT NULL,
                    bot_elo INTEGER NOT NULL,
                    result TEXT NOT NULL,
                    opening_name TEXT,
                    accuracy REAL,
                    blunders INTEGER DEFAULT 0,
                    mistakes INTEGER DEFAULT 0,
                    inaccuracies INTEGER DEFAULT 0,
                    brilliants INTEGER DEFAULT 0,
                    moves_json TEXT NOT NULL
                );

                CREATE TABLE IF NOT EXISTS training_samples (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    created_at REAL NOT NULL,
                    fen TEXT NOT NULL,
                    target_eval REAL NOT NULL,
                    blunder_label REAL NOT NULL,
                    weakness_tags TEXT NOT NULL,
                    source TEXT NOT NULL
                );

                CREATE TABLE IF NOT EXISTS skill_stats (
                    category TEXT PRIMARY KEY,
                    score REAL NOT NULL,
                    events INTEGER NOT NULL DEFAULT 0,
                    updated_at REAL NOT NULL
                );

                CREATE TABLE IF NOT EXISTS opening_mastery (
                    opening_id TEXT PRIMARY KEY,
                    attempts INTEGER NOT NULL DEFAULT 0,
                    completions INTEGER NOT NULL DEFAULT 0,
                    best_accuracy REAL NOT NULL DEFAULT 0.0,
                    updated_at REAL NOT NULL
                );
                """
            )
            now = time.time()
            defaults = [
                ("openings", 55.0),
                ("tactics", 50.0),
                ("piece_safety", 52.0),
                ("king_safety", 58.0),
                ("development", 56.0),
                ("endgame", 50.0),
            ]
            for cat, score in defaults:
                conn.execute(
                    "INSERT OR IGNORE INTO skill_stats (category, score, events, updated_at) VALUES (?, ?, 0, ?)",
                    (cat, score, now),
                )

    def add_training_sample(
        self,
        fen: str,
        target_eval: float,
        blunder_label: float,
        weakness_tags: List[str],
        source: str = "user_game",
    ) -> None:
        with self._connect() as conn:
            conn.execute(
                """
                INSERT INTO training_samples (created_at, fen, target_eval, blunder_label, weakness_tags, source)
                VALUES (?, ?, ?, ?, ?, ?)
                """,
                (time.time(), fen, float(target_eval), float(blunder_label), json.dumps(weakness_tags), source),
            )

    def get_training_samples(self, limit: int = 1500) -> List[Dict[str, Any]]:
        with self._connect() as conn:
            rows = conn.execute(
                "SELECT * FROM training_samples ORDER BY id DESC LIMIT ?",
                (limit,),
            ).fetchall()
            out = []
            for r in rows:
                out.append(
                    {
                        "id": r["id"],
                        "fen": r["fen"],
                        "target_eval": r["target_eval"],
                        "blunder_label": r["blunder_label"],
                        "weakness_tags": json.loads(r["weakness_tags"]),
                        "source": r["source"],
                    }
                )
            return out

    def count_training_samples(self) -> Dict[str, int]:
        with self._connect() as conn:
            total = conn.execute("SELECT COUNT(*) FROM training_samples").fetchone()[0]
            user_cnt = conn.execute(
                "SELECT COUNT(*) FROM training_samples WHERE source = 'user_game'"
            ).fetchone()[0]
            sf_cnt = conn.execute(
                "SELECT COUNT(*) FROM training_samples WHERE source != 'user_game'"
            ).fetchone()[0]
            return {"total": total, "user_samples": user_cnt, "engine_samples": sf_cnt}

    def update_skill(self, category: str, delta: float) -> None:
        with self._connect() as conn:
            row = conn.execute(
                "SELECT score, events FROM skill_stats WHERE category = ?", (category,)
            ).fetchone()
            if not row:
                return
            new_score = max(10.0, min(99.0, float(row["score"]) + delta))
            conn.execute(
                "UPDATE skill_stats SET score = ?, events = ?, updated_at = ? WHERE category = ?",
                (new_score, int(row["events"]) + 1, time.time(), category),
            )

    def get_skills(self, lang: str = "ru") -> Dict[str, Dict[str, Any]]:
        from .i18n import SKILL_LABELS, norm_lang
        labels = SKILL_LABELS[norm_lang(lang)]
        with self._connect() as conn:
            rows = conn.execute("SELECT * FROM skill_stats").fetchall()
            return {
                r["category"]: {
                    "label": labels.get(r["category"], r["category"]),
                    "score": round(float(r["score"]), 1),
                    "events": int(r["events"]),
                }
                for r in rows
            }

    def save_game(
        self,
        player_color: str,
        bot_elo: int,
        result: str,
        opening_name: str,
        accuracy: float,
        blunders: int,
        mistakes: int,
        inaccuracies: int,
        brilliants: int,
        moves: List[Dict[str, Any]],
    ) -> int:
        with self._connect() as conn:
            cur = conn.execute(
                """
                INSERT INTO games (
                    created_at, player_color, bot_elo, result, opening_name,
                    accuracy, blunders, mistakes, inaccuracies, brilliants, moves_json
                )
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (
                    time.time(),
                    player_color,
                    bot_elo,
                    result,
                    opening_name,
                    round(accuracy, 1),
                    blunders,
                    mistakes,
                    inaccuracies,
                    brilliants,
                    json.dumps(moves, ensure_ascii=False),
                ),
            )
            return int(cur.lastrowid)

    def list_games(self, limit: int = 20) -> List[Dict[str, Any]]:
        with self._connect() as conn:
            rows = conn.execute(
                "SELECT id, created_at, player_color, bot_elo, result, opening_name, accuracy, blunders, mistakes, inaccuracies, brilliants FROM games ORDER BY id DESC LIMIT ?",
                (limit,),
            ).fetchall()
            return [dict(r) for r in rows]

    def get_game_by_id(self, game_id: int) -> Optional[Dict[str, Any]]:
        with self._connect() as conn:
            row = conn.execute("SELECT * FROM games WHERE id = ?", (game_id,)).fetchone()
            if not row:
                return None
            d = dict(row)
            d["moves"] = json.loads(d["moves_json"])
            return d

    def record_opening_mastery(self, opening_id: str, completed: bool, accuracy: float) -> None:
        with self._connect() as conn:
            row = conn.execute(
                "SELECT attempts, completions, best_accuracy FROM opening_mastery WHERE opening_id = ?",
                (opening_id,),
            ).fetchone()
            now = time.time()
            if not row:
                conn.execute(
                    "INSERT INTO opening_mastery (opening_id, attempts, completions, best_accuracy, updated_at) VALUES (?, 1, ?, ?, ?)",
                    (opening_id, 1 if completed else 0, accuracy, now),
                )
            else:
                conn.execute(
                    "UPDATE opening_mastery SET attempts = ?, completions = ?, best_accuracy = ?, updated_at = ? WHERE opening_id = ?",
                    (
                        int(row["attempts"]) + 1,
                        int(row["completions"]) + (1 if completed else 0),
                        max(float(row["best_accuracy"]), accuracy),
                        now,
                        opening_id,
                    ),
                )

    def get_opening_mastery(self) -> Dict[str, Dict[str, Any]]:
        with self._connect() as conn:
            rows = conn.execute("SELECT * FROM opening_mastery").fetchall()
            return {r["opening_id"]: dict(r) for r in rows}
