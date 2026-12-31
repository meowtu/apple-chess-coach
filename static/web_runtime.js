/*
 * Apple Chess Coach — Hybrid Runtime Bridge
 * - When served by FastAPI (localhost, Cloudflare Tunnel, Render/Docker):
 *   transparently defers to native /api/* HTTP endpoints (Stockfish 19 NNUE).
 * - When served statically (GitHub Pages 24/7 permanent site):
 *   boots Stockfish WASM Web Worker + Pyodide Web Worker running the full
 *   authentic Python backend (python-chess + NumPy AppleNet + Coach Apple + Analyzer).
 */
(() => {
  let modePromise = null;
  let bootPromise = null;
  let pyWorker = null;
  let sfWorker = null;
  let reqSeq = 1;
  const pendingPy = new Map();

  // ---------- Stockfish WASM UCI Client (Dedicated Worker) ----------
  class StockfishWasmClient {
    constructor() {
      this.worker = null;
      this.readyPromise = null;
      this.queue = Promise.resolve();
      this.listener = null;
      this.engineName = "Stockfish WASM (24/7 Cloud)";
    }

    init() {
      if (this.readyPromise) return this.readyPromise;
      const bootOne = (url) =>
        new Promise((resolve, reject) => {
          let w;
          try {
            w = new Worker(url);
          } catch (err) {
            reject(err);
            return;
          }
          let uciDone = false;
          const timer = setTimeout(() => {
            if (!uciDone) {
              try { w.terminate(); } catch (_) {}
              reject(new Error("Stockfish worker timeout: " + url));
            }
          }, 22000);
          w.onmessage = (e) => {
            const line = String(e.data || "").trim();
            if (!uciDone) {
              if (line.startsWith("id name ")) {
                this.engineName = line.slice(8).trim() + " (24/7 Web)";
              }
              if (line === "uciok") {
                w.postMessage("isready");
              } else if (line === "readyok") {
                uciDone = true;
                clearTimeout(timer);
                this.worker = w;
                resolve(this.engineName);
              }
              return;
            }
            if (this.listener) this.listener(line);
          };
          w.onerror = (err) => {
            if (!uciDone) {
              clearTimeout(timer);
              try { w.terminate(); } catch (_) {}
              reject(err);
            }
          };
          w.postMessage("uci");
        });

      const wasmSupported =
        typeof WebAssembly === "object" &&
        WebAssembly.validate(Uint8Array.of(0x0, 0x61, 0x73, 0x6d, 0x01, 0x00, 0x00, 0x00));

      this.readyPromise = wasmSupported
        ? bootOne("./static/vendor/stockfish-19-lite-single.js")
            .catch(() => bootOne("./static/vendor/stockfish.wasm.js"))
            .catch(() => bootOne("./static/vendor/stockfish.js"))
        : bootOne("./static/vendor/stockfish.js");
      return this.readyPromise;
    }

    async newGame() {
      await this.init();
      return this.enqueue(() => this._runCommand(["ucinewgame", "isready"], "readyok"));
    }

    enqueue(taskFn) {
      const next = this.queue.then(taskFn, taskFn);
      this.queue = next.catch(() => {});
      return next;
    }

    _runCommand(commands, stopPrefix, onLine) {
      return new Promise((resolve) => {
        const timer = setTimeout(() => {
          this.listener = null;
          resolve(null);
        }, 12000);
        this.listener = (line) => {
          if (onLine) onLine(line);
          if (line.startsWith(stopPrefix)) {
            clearTimeout(timer);
            this.listener = null;
            resolve(line);
          }
        };
        for (const cmd of commands) this.worker.postMessage(cmd);
      });
    }

    async analyze(fen, depth = 11, movetimeMs = 180, multipv = 3, skillLevel = 20) {
      await this.init();
      return this.enqueue(async () => {
        const isBlackTurn = (fen.split(" ")[1] || "w") === "b";
        const mpv = Math.max(1, Math.min(6, Number(multipv) || 1));
        const d = Math.max(1, Math.min(18, Number(depth) || 10));
        const mt = Math.max(25, Math.min(2500, Number(movetimeMs) || 180));
        const sk = Math.max(0, Math.min(20, Number(skillLevel ?? 20)));

        await this._runCommand(
          [
            `setoption name Skill Level value ${sk}`,
            `setoption name MultiPV value ${mpv}`,
            "isready",
          ],
          "readyok"
        );

        const byMpv = new Map();
        const bestLine = await this._runCommand(
          [`position fen ${fen}`, `go depth ${d} movetime ${mt}`],
          "bestmove ",
          (line) => {
            if (!line.startsWith("info ") || !line.includes(" score ") || !line.includes(" pv ")) return;
            const dMatch = line.match(/\bdepth (\d+)/);
            const mMatch = line.match(/\bmultipv (\d+)/);
            const sMatch = line.match(/\bscore (cp|mate) (-?\d+)/);
            const pvIdx = line.indexOf(" pv ");
            if (!sMatch || pvIdx < 0) return;

            const infoDepth = dMatch ? parseInt(dMatch[1], 10) : 1;
            const idx = mMatch ? parseInt(mMatch[1], 10) : 1;
            const isBound = line.includes(" upperbound") || line.includes(" lowerbound");
            const prev = byMpv.get(idx);
            if (isBound && prev && !prev.isBound) return;
            if (prev && prev.depth > infoDepth && !prev.isBound) return;

            const rawVal = parseInt(sMatch[2], 10);
            const signedWhite = isBlackTurn ? -rawVal : rawVal;
            const cpWhite = sMatch[1] === "cp" ? signedWhite : null;
            const mateWhite = sMatch[1] === "mate" ? signedWhite : null;
            const pvMoves = line.slice(pvIdx + 4).trim().split(/\s+/).filter(Boolean);
            if (!pvMoves.length) return;

            byMpv.set(idx, {
              multipv: idx,
              depth: infoDepth,
              cp: cpWhite,
              mate: mateWhite,
              pv_uci: pvMoves,
              isBound,
            });
          }
        );

        let bestmove = null;
        if (bestLine && bestLine.startsWith("bestmove ")) {
          const tok = bestLine.split(/\s+/)[1];
          if (tok && tok !== "(none)") bestmove = tok;
        }

        const infos = Array.from(byMpv.values()).sort((a, b) => a.multipv - b.multipv);
        if (!infos.length && bestmove) {
          infos.push({ multipv: 1, depth: 1, cp: 0, mate: null, pv_uci: [bestmove] });
        }
        return {
          engine_name: this.engineName,
          bestmove,
          infos,
        };
      });
    }
  }

  function setStatusText(msg) {
    const el = document.getElementById("coachMsg");
    if (el && msg) el.textContent = msg;
    const anEl = document.getElementById("analyzerStatus");
    if (anEl && msg && msg.includes("Stockfish")) anEl.textContent = msg;
  }

  async function detectBackendMode() {
    if (modePromise) return modePromise;
    modePromise = (async () => {
      if (location.hostname.endsWith(".github.io") || location.search.includes("serverless=1")) {
        return "serverless";
      }
      try {
        const ctrl = new AbortController();
        const tid = setTimeout(() => ctrl.abort(), 2000);
        const res = await fetch("./api/health", { cache: "no-store", signal: ctrl.signal });
        clearTimeout(tid);
        if (res.ok) {
          const ct = res.headers.get("content-type") || "";
          if (ct.includes("application/json")) return "server";
        }
      } catch (_) {}
      return "serverless";
    })();
    return modePromise;
  }

  function bootServerlessWorkers() {
    if (bootPromise) return bootPromise;
    bootPromise = (async () => {
      setStatusText("⚡ Загружаю Stockfish WASM + Python AppleNet прямо в браузере (24/7 сайт)...");
      sfWorker = new StockfishWasmClient();
      const sfReady = sfWorker.init().catch((e) => {
        console.error("Stockfish WASM init error:", e);
        return "Stockfish WASM";
      });

      pyWorker = new Worker("./static/pyodide_worker.js?v=10");

      const pyReady = new Promise((resolve, reject) => {
        pyWorker.onmessage = async (e) => {
          const msg = e.data || {};
          if (msg.type === "status") {
            setStatusText(msg.text);
            return;
          }
          if (msg.type === "ready") {
            resolve();
            return;
          }
          if (msg.type === "boot_error") {
            reject(new Error(msg.error || "Pyodide boot failed"));
            return;
          }
          if (msg.type === "api_result") {
            const p = pendingPy.get(msg.id);
            if (p) {
              pendingPy.delete(msg.id);
              if (msg.error) p.reject(new Error(msg.error));
              else p.resolve(msg.data);
            }
            return;
          }
          if (msg.type === "rpc_sf_newgame") {
            try {
              await sfWorker.newGame();
              pyWorker.postMessage({ type: "rpc_reply", rpcId: msg.rpcId, data: true });
            } catch (err) {
              pyWorker.postMessage({ type: "rpc_reply", rpcId: msg.rpcId, error: String(err) });
            }
            return;
          }
          if (msg.type === "rpc_sf_analyze") {
            try {
              const res = await sfWorker.analyze(
                msg.fen,
                msg.depth,
                msg.movetime,
                msg.multipv,
                msg.skillLevel
              );
              pyWorker.postMessage({ type: "rpc_reply", rpcId: msg.rpcId, data: res });
            } catch (err) {
              pyWorker.postMessage({ type: "rpc_reply", rpcId: msg.rpcId, error: String(err) });
            }
            return;
          }
          if (msg.type === "rpc_fetch_text") {
            const fetchOnce = async () => {
              const resp = await fetch(msg.url, { cache: "no-store" });
              if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
              return await resp.text();
            };
            try {
              let text;
              try {
                text = await fetchOnce();
              } catch (_) {
                await new Promise((r) => setTimeout(r, 400));
                text = await fetchOnce();
              }
              pyWorker.postMessage({ type: "rpc_reply", rpcId: msg.rpcId, data: text });
            } catch (err) {
              pyWorker.postMessage({ type: "rpc_reply", rpcId: msg.rpcId, error: String(err) });
            }
            return;
          }
        };
        pyWorker.onerror = (err) => reject(err);
      });

      const baseUrl = new URL("./", window.location.href).href;
      pyWorker.postMessage({
        type: "boot",
        baseUrl,
        publicUrl: window.location.href.split("#")[0].split("?")[0],
      });

      try {
        await Promise.all([sfReady, pyReady]);
        const badge = document.getElementById("engineNameBadge");
        if (badge) badge.textContent = sfWorker.engineName;
      } catch (err) {
        bootPromise = null;
        try { if (pyWorker) pyWorker.terminate(); } catch (_) {}
        pyWorker = null;
        setStatusText(`⚠️ Ошибка загрузки движка: ${err.message || err}. Нажми «Новая партия» или обнови страницу.`);
        throw err;
      }
    })();
    return bootPromise;
  }

  window.APPLE_SERVERLESS_API = async function (url, method = "GET", body = null, sid = "default") {
    const mode = await detectBackendMode();
    if (mode === "server") return undefined;

    await bootServerlessWorkers();
    return new Promise((resolve, reject) => {
      const id = reqSeq++;
      pendingPy.set(id, { resolve, reject });
      pyWorker.postMessage({
        type: "api_call",
        id,
        url,
        method,
        body,
        sid,
      });
    });
  };
})();
