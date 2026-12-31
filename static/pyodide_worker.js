/*
 * Apple Chess Coach — Pyodide Web Worker (24/7 Serverless Mode)
 * Loads numpy + sqlite3 + bundled python-chess + authentic backend/*.py + AppleNet weights
 * and bridges UCI searches asynchronously to Stockfish WASM Worker!
 */
importScripts("https://cdn.jsdelivr.net/pyodide/v0.26.4/full/pyodide.js");

let pyodide = null;
let rpcSeq = 1;
const pendingRpc = new Map();

function callMainRpc(type, payload) {
  return new Promise((resolve, reject) => {
    const rpcId = rpcSeq++;
    pendingRpc.set(rpcId, { resolve, reject });
    self.postMessage({ type, rpcId, ...payload });
  });
}

self.js_sf_analyze = async function (fen, depth, movetime, multipv, skillLevel) {
  const res = await callMainRpc("rpc_sf_analyze", { fen, depth, movetime, multipv, skillLevel });
  return JSON.stringify(res);
};

self.js_sf_newgame = async function () {
  return await callMainRpc("rpc_sf_newgame", {});
};

self.js_fetch_text = async function (url) {
  return await callMainRpc("rpc_fetch_text", { url });
};

self.js_status = function (text) {
  self.postMessage({ type: "status", text: String(text || "") });
};

const PY_BRIDGE_CODE = `
import io
import json
import math
import os
import random
import sys
import types
import js

os.environ["APPLE_SERVERLESS"] = "1"
sys.path.insert(0, "/app")

# Lightweight FastAPI & Pydantic shims so authentic backend/server.py imports directly with zero extra wheels
fastapi_mod = types.ModuleType("fastapi")
class HTTPException(Exception):
    def __init__(self, status_code=400, detail="Error"):
        super().__init__(detail)
        self.status_code = status_code
        self.detail = detail

class Request:
    pass

class FastAPI:
    def __init__(self, *a, **kw):
        pass
    def add_middleware(self, *a, **kw):
        pass
    def middleware(self, *a, **kw):
        def deco(fn): return fn
        return deco
    def get(self, *a, **kw):
        def deco(fn): return fn
        return deco
    def post(self, *a, **kw):
        def deco(fn): return fn
        return deco
    def mount(self, *a, **kw):
        pass

fastapi_mod.FastAPI = FastAPI
fastapi_mod.HTTPException = HTTPException
fastapi_mod.Request = Request
sys.modules["fastapi"] = fastapi_mod

class _AnyShim:
    def __init__(self, *a, **kw):
        pass

for sub in ("fastapi.middleware", "fastapi.middleware.cors", "fastapi.responses", "fastapi.staticfiles"):
    m = types.ModuleType(sub)
    m.CORSMiddleware = _AnyShim
    m.FileResponse = _AnyShim
    m.StaticFiles = _AnyShim
    sys.modules[sub] = m

pydantic_mod = types.ModuleType("pydantic")
class BaseModel:
    def __init__(self, **kwargs):
        cls = self.__class__
        for k in getattr(cls, "__annotations__", {}):
            if k in kwargs:
                setattr(self, k, kwargs[k])
            elif hasattr(cls, k):
                setattr(self, k, getattr(cls, k))
            else:
                setattr(self, k, None)
        for k, v in kwargs.items():
            setattr(self, k, v)
pydantic_mod.BaseModel = BaseModel
sys.modules["pydantic"] = pydantic_mod

import chess
import chess.pgn
import backend.server as srv
from backend.engine_service import cp_to_win_percent, format_eval_text
from backend.game_analyzer import parse_multi_pgn, parse_pgn_to_uci
from backend.openings import get_opening_by_id


class BrowserStockfishService:
    """Async-warmed Stockfish WASM adapter matching StockfishService's exact interface."""
    def __init__(self):
        self.engine_name = "Stockfish WASM (24/7 Cloud)"
        self._cache = {}
        self._bot_cache = {}

    async def warm(self, board: chess.Board, depth=11, movetime=170, multipv=3, include_null_threat=False):
        if board.is_game_over():
            return
        fen = board.fen()
        existing = self._cache.get(fen)
        if not existing or len(existing.get("lines", [])) < min(multipv, board.legal_moves.count()):
            raw = json.loads(await js.js_sf_analyze(fen, int(depth), int(movetime), int(multipv), 20))
            if raw.get("engine_name"):
                self.engine_name = raw["engine_name"]
            lines = []
            for inf in raw.get("infos", []):
                pv_uci = inf.get("pv_uci") or []
                if not pv_uci:
                    continue
                tmp = board.copy()
                san_moves = []
                valid_uci = []
                for u in pv_uci[:10]:
                    try:
                        mv = chess.Move.from_uci(u)
                        if mv in tmp.legal_moves:
                            san_moves.append(tmp.san(mv))
                            valid_uci.append(u)
                            tmp.push(mv)
                        else:
                            break
                    except Exception:
                        break
                if not valid_uci:
                    continue
                cp = inf.get("cp")
                mate = inf.get("mate")
                lines.append({
                    "uci": valid_uci[0],
                    "san": san_moves[0],
                    "pv_san": san_moves,
                    "pv_uci": valid_uci,
                    "cp": cp,
                    "mate": mate,
                    "eval_text": format_eval_text(cp, mate),
                    "win_percent": cp_to_win_percent(cp, mate),
                    "depth": inf.get("depth", depth),
                })
            top = lines[0] if lines else None
            cp = top["cp"] if top else 0
            mate = top["mate"] if top else None
            win_pct = top["win_percent"] if top else 50.0
            self._cache[fen] = {
                "engine_name": self.engine_name,
                "cp": cp,
                "mate": mate,
                "eval_text": format_eval_text(cp, mate),
                "win_percent": win_pct,
                "depth": top["depth"] if top else depth,
                "lines": lines,
                "best_move_uci": top["uci"] if top else None,
                "best_move_san": top["san"] if top else None,
                "null_move_threat": None,
            }

        if include_null_threat and not board.is_check():
            entry = self._cache.get(fen)
            if entry and entry.get("null_move_threat") is None:
                try:
                    null_board = chess.Board(fen)
                    null_board.turn = not board.turn
                    null_board.ep_square = None
                    if null_board.is_valid() and not null_board.is_game_over():
                        nraw = json.loads(await js.js_sf_analyze(null_board.fen(), 8, 65, 1, 20))
                        infs = nraw.get("infos") or []
                        if infs and infs[0].get("pv_uci"):
                            tuci = infs[0]["pv_uci"][0]
                            tmv = chess.Move.from_uci(tuci)
                            if tmv in null_board.legal_moves:
                                tcp = infs[0].get("cp")
                                tmate = infs[0].get("mate")
                                cp = entry["cp"]
                                mate = entry["mate"]
                                base_cp = cp if cp is not None else (10000 if (mate or 0) > 0 else -10000)
                                thr_cp = tcp if tcp is not None else (10000 if (tmate or 0) > 0 else -10000)
                                if board.turn == chess.WHITE:
                                    swing = base_cp - thr_cp
                                    enemy_mate = abs(tmate) if (tmate is not None and tmate < 0) else None
                                else:
                                    swing = thr_cp - base_cp
                                    enemy_mate = tmate if (tmate is not None and tmate > 0) else None
                                entry["null_move_threat"] = {
                                    "uci": tuci,
                                    "san": null_board.san(tmv),
                                    "threat_cp": int(swing),
                                    "mate_in": enemy_mate,
                                }
                except Exception:
                    pass

        if len(self._cache) > 500:
            for k in list(self._cache.keys())[:150]:
                self._cache.pop(k, None)

    async def warm_bot_move(self, board: chess.Board, elo: int = 1000):
        if board.is_game_over():
            return None
        legal = list(board.legal_moves)
        if len(legal) == 1:
            mv = legal[0]
            self._bot_cache[(board.fen(), int(elo))] = mv
            return mv
        fen = board.fen()
        if elo <= 1000:
            raw = json.loads(await js.js_sf_analyze(fen, 5, 80, min(6, len(legal)), 0))
            cands = []
            for inf in raw.get("infos", []):
                if inf.get("pv_uci"):
                    try:
                        m = chess.Move.from_uci(inf["pv_uci"][0])
                        if m in board.legal_moves:
                            cands.append(m)
                    except Exception:
                        pass
            if not cands:
                mv = random.choice(legal)
            else:
                roll = random.random()
                if elo <= 500:
                    mv = cands[0] if roll < 0.30 else (random.choice(cands[1:] if len(cands) > 1 else cands) if roll < 0.72 else random.choice(legal))
                elif elo <= 750:
                    mv = cands[0] if roll < 0.48 else (random.choice(cands[:4]) if roll < 0.88 else random.choice(legal))
                else:
                    mv = cands[0] if roll < 0.65 else random.choice(cands[:3])
        else:
            skill = max(1, min(20, int(round((elo - 800) / 85.0))))
            depth = max(6, min(14, int(round((elo - 600) / 140.0))))
            mt = 140 if elo < 1800 else 240
            raw = json.loads(await js.js_sf_analyze(fen, depth, mt, 1, skill))
            bm = raw.get("bestmove")
            mv = None
            if bm:
                try:
                    cand = chess.Move.from_uci(bm)
                    if cand in board.legal_moves:
                        mv = cand
                except Exception:
                    pass
            if mv is None:
                mv = random.choice(legal)
        self._bot_cache[(fen, int(elo))] = mv
        return mv

    async def warm_future_branch(self, board_before: chess.Board, first_uci: str, max_plies: int = 10):
        if not first_uci:
            return
        tmp = board_before.copy()
        try:
            fmv = chess.Move.from_uci(first_uci)
        except Exception:
            return
        if fmv not in tmp.legal_moves:
            return
        tmp.push(fmv)
        if tmp.is_game_over():
            return
        await self.warm(tmp, depth=12, movetime=190, multipv=1, include_null_threat=False)
        ev = self.analyze_position(tmp, depth=12, multipv=1, include_null_threat=False, pv_len=max_plies)
        pv = (ev.get("lines") or [{}])[0].get("pv_uci", [])
        plies = 1
        for u in pv[: max_plies - 1]:
            m = chess.Move.from_uci(u)
            if m in tmp.legal_moves:
                tmp.push(m)
                plies += 1
            else:
                break
        guard = 0
        while plies < max_plies and not tmp.is_game_over() and guard < 6:
            guard += 1
            await self.warm(tmp, depth=8, movetime=50, multipv=1, include_null_threat=False)
            ev2 = self.analyze_position(tmp, depth=8, multipv=1, include_null_threat=False, pv_len=max_plies - plies)
            pv2 = (ev2.get("lines") or [{}])[0].get("pv_uci", [])
            if not pv2:
                break
            progressed = False
            for u in pv2[: max_plies - plies]:
                m = chess.Move.from_uci(u)
                if m in tmp.legal_moves:
                    tmp.push(m)
                    plies += 1
                    progressed = True
                else:
                    break
            if not progressed:
                break

    def close(self):
        pass

    def analyze_position(self, board: chess.Board, depth=13, time_limit=0.22, multipv=3, include_null_threat=True, pv_len=6, game_token=None):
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
        entry = self._cache.get(board.fen())
        if entry:
            res = dict(entry)
            res["lines"] = [
                {**ln, "pv_uci": ln["pv_uci"][:pv_len], "pv_san": ln["pv_san"][:pv_len]}
                for ln in entry["lines"][:multipv]
            ]
            if not include_null_threat:
                res["null_move_threat"] = None
            return res
        # Fallback if uncached
        legal = list(board.legal_moves)
        mv = legal[0] if legal else None
        san = board.san(mv) if mv else None
        return {
            "engine_name": self.engine_name,
            "cp": 0,
            "mate": None,
            "eval_text": "0.0",
            "win_percent": 50.0,
            "depth": 1,
            "lines": ([{"uci": mv.uci(), "san": san, "pv_san": [san], "pv_uci": [mv.uci()], "cp": 0, "mate": None, "eval_text": "0.0", "win_percent": 50.0, "depth": 1}] if mv else []),
            "best_move_uci": mv.uci() if mv else None,
            "best_move_san": san,
            "null_move_threat": None,
        }

    def quick_eval_cp(self, board: chess.Board, depth=8) -> float:
        ev = self.analyze_position(board, depth=depth, multipv=1, include_null_threat=False)
        if ev.get("mate") is not None:
            return 1.0 if ev["mate"] > 0 else -1.0
        return float(math.tanh((ev.get("cp") or 0) / 400.0))

    def choose_bot_move(self, board: chess.Board, elo=1200):
        mv = self._bot_cache.pop((board.fen(), int(elo)), None)
        if mv and mv in board.legal_moves:
            return mv
        legal = list(board.legal_moves)
        return random.choice(legal) if legal else None


browser_engine = BrowserStockfishService()
srv.engine_service = browser_engine


async def _warm_game_timeline(moves_uci, initial_fen=chess.STARTING_FEN, depth=12):
    try:
        await js.js_sf_newgame()
    except Exception:
        pass
    browser_engine._cache.clear()
    b = chess.Board(initial_fen)
    fens = [b.fen()]
    valid = []
    for u in moves_uci:
        try:
            mv = chess.Move.from_uci(u)
            if mv in b.legal_moves:
                b.push(mv)
                valid.append(u)
                fens.append(b.fen())
            else:
                break
        except Exception:
            break
    total = len(fens)
    for idx, f in enumerate(fens):
        if idx % 3 == 0 or idx == total - 1:
            js.js_status(f"⚡ Stockfish анализирует позицию {idx + 1} / {total}...")
        fb = chess.Board(f)
        if fb.legal_moves.count() <= 1:
            await browser_engine.warm(fb, depth=depth, movetime=30, multipv=1, include_null_threat=False)
        else:
            await browser_engine.warm(fb, depth=depth, movetime=550, multipv=3, include_null_threat=False)


async def dispatch_api(url: str, method: str, body_json: str, sid: str, public_url: str):
    token = srv._current_sid.set(sid or "default")
    srv.set_public_url(public_url)
    try:
        body = json.loads(body_json) if body_json else {}
        sess = srv.get_session()

        if url == "/api/health":
            return json.dumps(srv.health(), ensure_ascii=False)
        if url == "/api/public_url":
            return json.dumps({"public_url": public_url}, ensure_ascii=False)
        if url == "/api/openings":
            return json.dumps(srv.get_openings(), ensure_ascii=False)
        if url == "/api/neural/status":
            return json.dumps(srv.neural_status(), ensure_ascii=False)
        if url == "/api/game/settings":
            return json.dumps(srv.update_settings(srv.SettingsRequest(**body)), ensure_ascii=False)
        if url == "/api/game/elo":
            return json.dumps(srv.set_elo(srv.EloRequest(**body)), ensure_ascii=False)
        if url == "/api/chesscom/upload":
            return json.dumps(srv.upload_chesscom_file(srv.UploadPgnFileRequest(**body)), ensure_ascii=False)

        if url == "/api/chesscom/fetch_user":
            from datetime import datetime as _dt, timezone as _tz
            username = (body.get("username") or "").strip().lower()
            if not username or len(username) > 40:
                raise HTTPException(400, "Укажи корректный ник на Chess.com")
            try:
                arch_raw = await js.js_fetch_text(f"https://api.chess.com/pub/player/{username}/games/archives")
                archives = json.loads(arch_raw).get("archives", [])
            except Exception as exc:
                raise HTTPException(404, f"Не удалось найти игрока «{username}» на Chess.com ({exc})")
            if not archives:
                raise HTTPException(404, f"У игрока «{username}» нет публичных партий в архиве")

            # Fetch newest monthly archive FIRST (never silently skip it!)
            newest_url = archives[-1]
            newest_data = None
            last_err = None
            for _attempt in range(2):
                try:
                    newest_data = json.loads(await js.js_fetch_text(newest_url))
                    break
                except Exception as exc:
                    last_err = exc
            if newest_data is None:
                raise HTTPException(
                    502,
                    f"Не удалось загрузить свежий архив Chess.com ({newest_url}): {last_err}",
                )

            raw_games = [
                gm for gm in (newest_data.get("games") or [])
                if gm.get("pgn") and gm.get("rules", "chess") == "chess"
            ]
            # Top up from previous month only if current month has fewer than 30 standard games
            if len(raw_games) < 30 and len(archives) >= 2:
                try:
                    prev_data = json.loads(await js.js_fetch_text(archives[-2]))
                    for gm in (prev_data.get("games") or []):
                        if gm.get("pgn") and gm.get("rules", "chess") == "chess":
                            raw_games.append(gm)
                except Exception:
                    pass

            raw_games.sort(key=lambda g: int(g.get("end_time") or 0), reverse=True)
            games = []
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
                        item["date_time"] = _dt.fromtimestamp(et, tz=_tz.utc).strftime("%d.%m %H:%M")
                    item["index"] = len(games)
                    games.append(item)
                except Exception:
                    continue

            if not games:
                raise HTTPException(404, "Не удалось извлечь PGN из архива Chess.com")
            srv._set_imported_cache(games)
            summaries = [{k: v for k, v in g.items() if k != "moves_uci"} for g in games]
            return json.dumps({"count": len(summaries), "source": f"Chess.com (@{username})", "games": summaries}, ensure_ascii=False)

        if url == "/api/state":
            is_pt = (sess.board.turn == sess.player_color) and not sess.board.is_game_over()
            await browser_engine.warm(sess.board, depth=11, movetime=170, multipv=3, include_null_threat=is_pt)
            return json.dumps(srv.get_state(), ensure_ascii=False)

        if url == "/api/game/hint":
            await browser_engine.warm(sess.board, depth=13, movetime=280, multipv=3, include_null_threat=False)
            return json.dumps(srv.get_hint(), ensure_ascii=False)

        if url == "/api/game/new":
            req = srv.NewGameRequest(**body)
            p_color = req.player_color
            if req.mode == "opening_drill" and req.opening_id:
                line = get_opening_by_id(req.opening_id)
                if line:
                    p_color = line.side
            b0 = chess.Board()
            if p_color == "black":
                if req.mode == "opening_drill" and req.opening_id:
                    line = get_opening_by_id(req.opening_id)
                    if line and line.moves_uci:
                        b0.push(chess.Move.from_uci(line.moves_uci[0]))
                else:
                    bmv = await browser_engine.warm_bot_move(b0, int(req.bot_elo))
                    if bmv:
                        b0.push(bmv)
            await browser_engine.warm(b0, depth=11, movetime=160, multipv=3, include_null_threat=True)
            return json.dumps(srv.new_game(req), ensure_ascii=False)

        if url == "/api/game/undo":
            b_tmp = sess.board.copy()
            recs = list(sess.move_records)
            popped = 0
            while recs and popped < 2:
                b_tmp.pop()
                rec = recs.pop()
                popped += 1
                if rec.get("by_player") and b_tmp.turn == sess.player_color:
                    break
            await browser_engine.warm(b_tmp, depth=11, movetime=160, multipv=3, include_null_threat=True)
            return json.dumps(srv.undo_move(), ensure_ascii=False)

        if url == "/api/game/move":
            req = srv.MoveRequest(**body)
            board_before = sess.board.copy()
            if not board_before.is_game_over() and board_before.turn == sess.player_color:
                mv = chess.Move.from_uci(req.uci)
                if mv not in board_before.legal_moves:
                    q_mv = chess.Move(mv.from_square, mv.to_square, promotion=chess.QUEEN)
                    if q_mv in board_before.legal_moves:
                        mv = q_mv
                if mv in board_before.legal_moves:
                    if sess.mode == "opening_drill" and sess.opening_id:
                        line = get_opening_by_id(sess.opening_id)
                        ply = len(sess.move_records)
                        b_after = board_before.copy()
                        if line and ply < len(line.moves_uci) and mv.uci() == line.moves_uci[ply]:
                            b_after.push(mv)
                            if ply + 1 < len(line.moves_uci):
                                bmv = chess.Move.from_uci(line.moves_uci[ply + 1])
                                if bmv in b_after.legal_moves:
                                    b_after.push(bmv)
                        await browser_engine.warm(b_after, depth=10, movetime=130, multipv=3, include_null_threat=True)
                    else:
                        if not sess.last_eval:
                            await browser_engine.warm(board_before, depth=11, movetime=170, multipv=3, include_null_threat=True)
                        before_eval = sess.last_eval or browser_engine.analyze_position(board_before, depth=11, multipv=3, include_null_threat=True)
                        best_before_uci = before_eval.get("best_move_uci")

                        b_after_p = board_before.copy()
                        b_after_p.push(mv)
                        await browser_engine.warm(b_after_p, depth=11, movetime=170, multipv=2, include_null_threat=False)
                        after_p_eval = browser_engine.analyze_position(b_after_p, depth=11, multipv=2, include_null_threat=False)

                        cp_b = srv._cp_for_loss(before_eval)
                        cp_a = srv._cp_for_loss(after_p_eval)
                        if sess.player_color == chess.WHITE:
                            cp_loss = max(0, cp_b - cp_a)
                            walked_mate = (after_p_eval.get("mate") is not None and after_p_eval["mate"] < 0 and (before_eval.get("mate") is None or before_eval["mate"] >= 0))
                        else:
                            cp_loss = max(0, cp_a - cp_b)
                            walked_mate = (after_p_eval.get("mate") is not None and after_p_eval["mate"] > 0 and (before_eval.get("mate") is None or before_eval["mate"] <= 0))

                        is_big_error = (cp_loss > 100 or walked_mate) and (mv.uci() != best_before_uci)
                        if sess.auto_rollback and is_big_error:
                            await browser_engine.warm_future_branch(board_before, mv.uci(), 10)
                            if best_before_uci:
                                await browser_engine.warm_future_branch(board_before, best_before_uci, 10)
                            await browser_engine.warm(board_before, depth=11, movetime=160, multipv=3, include_null_threat=True)
                        else:
                            b_final = b_after_p.copy()
                            if not b_final.is_game_over():
                                bmv = await browser_engine.warm_bot_move(b_final, sess.bot_elo)
                                if bmv:
                                    b_final.push(bmv)
                            await browser_engine.warm(b_final, depth=11, movetime=160, multipv=3, include_null_threat=(not b_final.is_game_over()))
            return json.dumps(srv.make_move(req), ensure_ascii=False)

        if url == "/api/analyze/current":
            moves_uci = [m["uci"] for m in sess.move_records]
            await _warm_game_timeline(moves_uci, sess.initial_fen, depth=12)
            return json.dumps(srv.analyze_current_game(), ensure_ascii=False)

        if url == "/api/analyze/pgn":
            req = srv.AnalyzePgnRequest(**body)
            parsed = parse_pgn_to_uci(req.pgn)
            await _warm_game_timeline(parsed["moves_uci"], parsed["initial_fen"], depth=12)
            return json.dumps(srv.analyze_pgn(req), ensure_ascii=False)

        if url.startswith("/api/analyze/saved/"):
            gid = int(url.rsplit("/", 1)[-1])
            gm = srv.storage.get_game_by_id(gid)
            if gm:
                moves_uci = [m["uci"] for m in gm.get("moves", []) if m.get("uci")]
                await _warm_game_timeline(moves_uci, chess.STARTING_FEN, depth=12)
            return json.dumps(srv.analyze_saved_game(gid), ensure_ascii=False)

        if url.startswith("/api/analyze/imported/"):
            idx = int(url.rsplit("/", 1)[-1])
            cache = srv._get_imported_cache()
            if 0 <= idx < len(cache):
                gm = cache[idx]
                await _warm_game_timeline(gm["moves_uci"], gm.get("initial_fen", chess.STARTING_FEN), depth=12)
            return json.dumps(srv.analyze_imported_game(idx), ensure_ascii=False)

        if url == "/api/analyze/universe":
            req = srv.UniverseRequest(**body)
            b = chess.Board(req.fen)
            best_uci = req.best_move_uci
            if not best_uci:
                await browser_engine.warm(b, depth=12, movetime=190, multipv=1, include_null_threat=False)
                best_uci = browser_engine.analyze_position(b, depth=12, multipv=1, include_null_threat=False).get("best_move_uci")
            if best_uci:
                await browser_engine.warm_future_branch(b, best_uci, max(2, min(8, int(req.max_plies))))
            return json.dumps(srv.create_parallel_universe(req), ensure_ascii=False)

        if url == "/api/analyze/universe_move":
            req = srv.UniverseMoveRequest(**body)
            b = chess.Board(req.fen)
            mv = chess.Move.from_uci(req.uci)
            if mv not in b.legal_moves:
                q_mv = chess.Move(mv.from_square, mv.to_square, promotion=chess.QUEEN)
                if q_mv in b.legal_moves:
                    mv = q_mv
            if mv in b.legal_moves:
                b.push(mv)
                await browser_engine.warm(b, depth=11, movetime=160, multipv=2, include_null_threat=False)
            return json.dumps(srv.play_in_parallel_universe(req), ensure_ascii=False)

        if url == "/api/neural/train":
            req = srv.TrainRequest(**body)
            cnt = max(0, min(20, int(req.new_distill_positions)))
            # Pre-warm random opening/tactical boards for Stockfish distillation
            from backend.openings import OPENING_REPERTOIRE
            pre_boards = []
            for i in range(cnt):
                b = chess.Board()
                line = random.choice(OPENING_REPERTOIRE)
                for u in line.moves_uci[: random.randint(2, min(8, len(line.moves_uci)))]:
                    m = chess.Move.from_uci(u)
                    if m in b.legal_moves:
                        b.push(m)
                for _ in range(random.randint(1, 5)):
                    if b.is_game_over():
                        break
                    b.push(random.choice(list(b.legal_moves)))
                if not b.is_game_over():
                    pre_boards.append(b)
                    if i % 4 == 0:
                        js.js_status(f"🧠 Stockfish размечает позиции для AppleNet ({i + 1}/{cnt})...")
                    await browser_engine.warm(b, depth=7, movetime=45, multipv=1, include_null_threat=False)
                    sf_val = browser_engine.quick_eval_cp(b, depth=7)
                    srv.storage.add_training_sample(
                        fen=b.fen(),
                        target_eval=sf_val,
                        blunder_label=0.25 if b.is_check() else 0.15,
                        weakness_tags=["openings"] if b.fullmove_number <= 10 else ["tactics"],
                        source="stockfish_distill",
                    )
            req.new_distill_positions = 0
            return json.dumps(srv.train_neural(req), ensure_ascii=False)

        raise HTTPException(404, f"Unknown endpoint: {url}")
    finally:
        srv._current_sid.reset(token)
`;

let publicSiteUrl = "";

self.onmessage = async (e) => {
  const msg = e.data || {};
  if (msg.type === "rpc_reply") {
    const p = pendingRpc.get(msg.rpcId);
    if (p) {
      pendingRpc.delete(msg.rpcId);
      if (msg.error) p.reject(new Error(msg.error));
      else p.resolve(msg.data);
    }
    return;
  }

  if (msg.type === "boot") {
    publicSiteUrl = msg.publicUrl || "";
    try {
      self.postMessage({ type: "status", text: "🐍 Загружаю Python (Pyodide + NumPy + AppleNet)..." });
      pyodide = await loadPyodide({ indexURL: "https://cdn.jsdelivr.net/pyodide/v0.26.4/full/" });
      await pyodide.loadPackage(["numpy", "sqlite3"]);

      self.postMessage({ type: "status", text: "📦 Распаковываю Apple Chess Coach + веса нейросети..." });
      const bundleResp = await fetch(msg.baseUrl + "static/vendor/app_bundle.zip?v=8");
      if (!bundleResp.ok) throw new Error(`Bundle HTTP ${bundleResp.status}`);
      const buf = await bundleResp.arrayBuffer();
      pyodide.FS.mkdirTree("/app");
      pyodide.unpackArchive(buf, "zip", { extractDir: "/app" });

      self.postMessage({ type: "status", text: "🧠 Инициализирую AppleNet (207K весов) и Тренера Яблоко..." });
      await pyodide.runPythonAsync(PY_BRIDGE_CODE);
      self.postMessage({ type: "ready" });
    } catch (err) {
      self.postMessage({ type: "boot_error", error: String(err) });
    }
    return;
  }

  if (msg.type === "api_call") {
    try {
      const dispatch = pyodide.globals.get("dispatch_api");
      const resJson = await dispatch(
        msg.url,
        msg.method || "GET",
        msg.body ? JSON.stringify(msg.body) : "",
        msg.sid || "default",
        publicSiteUrl
      );
      self.postMessage({ type: "api_result", id: msg.id, data: JSON.parse(resJson) });
    } catch (err) {
      self.postMessage({ type: "api_result", id: msg.id, error: String(err && err.message ? err.message : err) });
    }
  }
};
