/*
 * Apple Chess Coach — Chess.com-Grade Interactive Trainer + Auto-Rollback + Arrow Navigation + Game Analyzer
 * v2: special effects (Thanos dust + sakura on mate, sakura reset, check lines, capture shatter...) via static/v2/fx.js
 */
(() => {
  const FILES = ["a", "b", "c", "d", "e", "f", "g", "h"];
  const PIECE_UNICODE = { q: "♛", r: "♜", b: "♝", n: "♞", p: "♟" };
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  function t(key, vars = null) {
    const dict = (window.I18N && window.I18N[state.lang]) || (window.I18N && window.I18N.ru) || {};
    let str = dict[key] ?? key;
    if (vars && typeof str === "string") {
      for (const [k, v] of Object.entries(vars)) str = str.replace(`{${k}}`, String(v));
    }
    return str;
  }

  function applyStaticTranslations() {
    const dict = (window.I18N && window.I18N[state.lang]) || window.I18N.ru;
    document.body.classList.toggle("rtl", dict.dir === "rtl");
    document.documentElement.lang = state.lang;
    const sel = document.getElementById("langSelect");
    if (sel) sel.value = state.lang;

    document.querySelectorAll("[data-i18n]").forEach((el) => {
      const k = el.getAttribute("data-i18n");
      if (dict[k]) el.textContent = dict[k];
    });

    const mapText = [
      [".risk-hud-lbl", "riskLabel"],
      ["#toggleAutoRollback", "toggleRollback"],
      ["#toggleEngineArrow", "toggleEngineArrow"],
      ["#toggleThreatArrow", "toggleThreats"],
      ["[data-tab='coach']", "tabPlay"],
      ["[data-tab='analyzer']", "tabAnalyze"],
      ["[data-tab='openings']", "tabOpenings"],
      ["[data-tab='neural']", "tabNeural"],
      ["[data-tab='setup']", "tabSetup"],
      [".future-title", "futureTitle"],
      ["#btnAnalyzeCurrent", "btnAnalyzeCur"],
      ["#btnExitAnalyzer", "btnClose"],
      ["#btnFetchChessCom", "btnFetchUser"],
      ["#btnAnalyzePgn", "btnAnalyzePgn"],
      ["#btnTrainNet", "nnTrainBtn"],
      ["#btnChooseWhite", "playWhite"],
      ["#btnChooseBlack", "playBlack"],
      ["#btnStartConfigured", "startGameBtn"],
      ["[data-op-filter='all']", "filterAll"],
      ["[data-op-filter='white']", "filterWhite"],
      ["[data-op-filter='black']", "filterBlack"],
    ];
    for (const [selector, key] of mapText) {
      const el = document.querySelector(selector);
      if (el && dict[key]) el.textContent = dict[key];
    }

    const soundBtn = document.getElementById("toggleSound");
    if (soundBtn) soundBtn.textContent = state.soundEnabled ? dict.soundOn : dict.soundOff;

    const uInput = document.getElementById("chesscomUsername");
    if (uInput) uInput.placeholder = dict.userPlaceholder;

    const dz = document.getElementById("pgnDropzone");
    if (dz) {
      const divs = dz.querySelectorAll("div");
      if (divs[0]) divs[0].textContent = dict.uploadTitle;
      if (divs[1]) divs[1].textContent = dict.uploadSub;
      if (divs[2]) divs[2].textContent = dict.uploadHint;
    }

    const pgnSum = document.querySelector("#tab-analyzer details summary");
    if (pgnSum) pgnSum.textContent = dict.pastePgnSummary;

    const lossWhos = document.querySelectorAll(".losses-box .loss-who");
    if (lossWhos[0]) lossWhos[0].textContent = dict.futureYouLose;
    if (lossWhos[1]) lossWhos[1].textContent = dict.futureOppLose;
    const fHint = document.querySelector(".future-footer span");
    if (fHint) fHint.textContent = dict.futureClearHint;

    const cardTitles = [
      ["#tab-coach .card:nth-of-type(2) .card-title > span:first-child", "graphTitle"],
      ["#tab-coach .card:nth-of-type(3) .card-title > span:first-child", "movesTitle"],
      ["#tab-coach .card:nth-of-type(4) .card-title > span:first-child", "radarTitle"],
      ["#tab-coach .card:nth-of-type(5) .card-title > span:first-child", "linesTitle"],
      ["#tab-analyzer > .card:first-child .card-title > span:first-child", "analyzerTitle"],
      ["#analyzerResults .card:nth-of-type(2) .card-title > span:first-child", "anGraphTitle"],
      ["#analyzerResults .card:nth-of-type(4) .card-title > span:first-child", "anCritTitle"],
      ["#currentOpeningCard .card-title > span:first-child", "openingsCurTitle"],
      ["#tab-openings > .card:nth-of-type(2) .card-title > span:first-child", "openingsLibTitle"],
      ["#tab-neural > .card:nth-of-type(1) .card-title > span:first-child", "nnTitle"],
      ["#tab-neural > .card:nth-of-type(2) .card-title > span:first-child", "skillsTitle"],
      ["#tab-neural > .card:nth-of-type(3) .card-title > span:first-child", "savedGamesTitle"],
      ["#tab-setup > .card:nth-of-type(1) .card-title > span:first-child", "setupBotTitle"],
      ["#tab-setup > .card:nth-of-type(2) .card-title > span:first-child", "setupColorTitle"],
      ["#tab-setup > .card:nth-of-type(3) .card-title > span:first-child", "themeTitle"],
      [".promo-dialog > div:first-child", "promoTitle"],
    ];
    for (const [selStr, key] of cardTitles) {
      const el = document.querySelector(selStr);
      if (el && dict[key]) el.textContent = dict[key];
    }

    const nnMetrics = document.querySelectorAll(".nn-metric-label");
    if (nnMetrics[0]) nnMetrics[0].textContent = dict.nnEpochs;
    if (nnMetrics[1]) nnMetrics[1].textContent = dict.nnLoss;
    if (nnMetrics[2]) nnMetrics[2].textContent = dict.nnTotal;
    if (nnMetrics[3]) nnMetrics[3].textContent = dict.nnUser;

    // Update review action buttons & persona dropdown labels
    const btnShowU = document.getElementById("btnShowUniverse");
    const btnExitU = document.getElementById("btnExitUniverse");
    const btnNextU = document.getElementById("btnCoachNext");
    if (btnShowU && dict.showUniverseBtn) btnShowU.textContent = dict.showUniverseBtn;
    if (btnExitU && dict.exitUniverseBtn) btnExitU.textContent = dict.exitUniverseBtn;
    if (btnNextU && dict.nextMoveBtn) btnNextU.textContent = dict.nextMoveBtn;

    const pSel = document.getElementById("personaSelect");
    if (pSel && window.COACH_PERSONAS) {
      for (const opt of pSel.options) {
        const p = window.COACH_PERSONAS[opt.value];
        if (p && p.label[state.lang]) opt.textContent = p.label[state.lang];
      }
      pSel.value = state.persona;
    }
  }

  function renderCoachVisual({ mood = "happy", headline = "", message = "", tip = "", cls = null, evalBadge = null, showReviewActions = false, inUniverse = false }) {
    const card = document.getElementById("coachCard");
    const slot = document.getElementById("coachAvatarSlot");
    const p = (window.COACH_PERSONAS && window.COACH_PERSONAS[state.persona]) || window.COACH_PERSONAS.apple;

    card.classList.remove("mood-alert", "mood-brilliant");
    if (mood === "alert") card.classList.add("mood-alert");
    else if (mood === "brilliant") card.classList.add("mood-brilliant");

    slot.innerHTML = p.getAvatar(mood);

    // Subtle persona flavor voice prepended cleanly
    const flavorBucket = mood === "alert" ? "bad" : mood === "brilliant" ? "brilliant" : "good";
    const flavorTxt = (p.flavor && p.flavor[state.lang] && p.flavor[state.lang][flavorBucket]) || "";

    const clsIcon = document.getElementById("coachClsIcon");
    if (clsIcon) {
      if (cls && cls.badge) {
        clsIcon.style.display = "inline-flex";
        clsIcon.style.background = cls.color || "#81b64c";
        clsIcon.textContent = cls.badge;
      } else {
        clsIcon.style.display = "none";
      }
    }

    const headEl = document.getElementById("coachHeadline");
    const msgEl = document.getElementById("coachMsg");
    const tipEl = document.getElementById("coachTip");
    if (headEl) headEl.textContent = headline || "";
    if (msgEl) msgEl.innerHTML = formatRichText(flavorTxt + (message || ""));
    if (tipEl) tipEl.innerHTML = formatRichText(tip || "");

    const evalPill = document.getElementById("coachEvalPill");
    if (evalBadge) {
      applyBwPill(evalPill, evalBadge);
      evalPill.style.display = "inline-block";
    } else {
      evalPill.style.display = "none";
    }

    const actions = document.getElementById("coachReviewActions");
    const btnShowU = document.getElementById("btnShowUniverse");
    const btnExitU = document.getElementById("btnExitUniverse");
    const btnNext = document.getElementById("btnCoachNext");
    if (showReviewActions) {
      actions.style.display = "flex";
      btnShowU.style.display = inUniverse ? "none" : "inline-flex";
      btnExitU.style.display = inUniverse ? "inline-flex" : "none";
      btnNext.style.display = inUniverse ? "none" : "inline-flex";
    } else {
      actions.style.display = "none";
    }
  }

  async function changeLanguage(newLang) {
    state.lang = newLang;
    localStorage.setItem("apple_chess_lang", newLang);
    applyStaticTranslations();
    try {
      await api("/api/game/settings", "POST", { lang: newLang });
      const fresh = await api("/api/state");
      state.game = fresh;
      renderAll({ skipPieceSync: true });
      refreshNeuralStatus();
      renderOpeningsLibrary();
    } catch (_) {}
  }

  const state = {
    lang: localStorage.getItem("apple_chess_lang") || "ru",
    persona: localStorage.getItem("apple_chess_persona") || "apple",
    game: null,
    flipped: false,
    selectedSq: null,
    rightDragFrom: null,
    userArrows: [],
    previewArrow: null,
    hintArrow: null,

    // New Training Concept defaults: clean board until >1.0 mistake triggers rollback hints!
    autoRollback: true,
    activeRollback: null,
    futureBranchMode: "blunder", // "blunder" | "best"
    futureStepIdx: 0,            // 0-indexed into active branch.steps
    futureExpanded10: false,     // false = first 4 key steps, true = full 10 steps!
    futurePlayTimer: null,
    importedGames: [],

    // Parallel Universe ("Новая вселенная") interactive sandbox inside Analyzer
    universe: null,

    showEngineArrow: false,
    showThreatArrow: false,
    soundEnabled: true,

    busy: false,
    selectedColor: "white",
    selectedElo: 1000,
    openings: [],
    mastery: {},
    openingFilter: "all",
    pendingPromotion: null,

    // History scrubbing & Game Analyzer state
    viewPly: null,          // null = live latest ply; integer 0..N = viewing specific historical ply
    analyzerReport: null,   // non-null when actively reviewing an analyzed game (current/saved/PGN)
    analyzerPly: 0,

    // Persistent GPU Board Layer
    squareEls: {},
    gridCells: [],
    pieceSprites: new Map(),
    displayedLastMove: null,
    drag: null,

    // v2 special effects
    fxRunning: false,
    checkSvgKey: null,
  };

  // ---------- Subtle Web Audio Sounds ----------
  let audioCtx = null;
  function playSound(type) {
    if (!state.soundEnabled) return;
    try {
      if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
      const now = audioCtx.currentTime;
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.connect(gain);
      gain.connect(audioCtx.destination);

      if (type === "move") {
        osc.type = "triangle";
        osc.frequency.setValueAtTime(215, now);
        osc.frequency.exponentialRampToValueAtTime(98, now + 0.06);
        gain.gain.setValueAtTime(0.14, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.068);
        osc.start(now);
        osc.stop(now + 0.072);
      } else if (type === "capture") {
        osc.type = "sawtooth";
        osc.frequency.setValueAtTime(165, now);
        osc.frequency.exponentialRampToValueAtTime(62, now + 0.085);
        gain.gain.setValueAtTime(0.17, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.095);
        osc.start(now);
        osc.stop(now + 0.1);
      } else if (type === "castle") {
        osc.type = "triangle";
        osc.frequency.setValueAtTime(240, now);
        osc.frequency.exponentialRampToValueAtTime(120, now + 0.055);
        osc.frequency.setValueAtTime(220, now + 0.075);
        osc.frequency.exponentialRampToValueAtTime(105, now + 0.13);
        gain.gain.setValueAtTime(0.14, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
        osc.start(now);
        osc.stop(now + 0.15);
      } else if (type === "blunder") {
        osc.type = "sine";
        osc.frequency.setValueAtTime(250, now);
        osc.frequency.linearRampToValueAtTime(155, now + 0.18);
        gain.gain.setValueAtTime(0.15, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
        osc.start(now);
        osc.stop(now + 0.23);
      } else if (type === "brilliant") {
        osc.type = "sine";
        osc.frequency.setValueAtTime(523.25, now);
        osc.frequency.setValueAtTime(659.25, now + 0.07);
        osc.frequency.setValueAtTime(783.99, now + 0.14);
        gain.gain.setValueAtTime(0.13, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.29);
        osc.start(now);
        osc.stop(now + 0.3);
      } else if (type === "check") {
        osc.type = "triangle";
        osc.frequency.setValueAtTime(440, now);
        osc.frequency.exponentialRampToValueAtTime(320, now + 0.13);
        gain.gain.setValueAtTime(0.15, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
        osc.start(now);
        osc.stop(now + 0.15);
      }
    } catch (_) {}
  }

  function getAudioCtx() {
    try {
      if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    } catch (_) {}
    return audioCtx;
  }

  // ---------- v2 Special Effects Helpers ----------
  const CHECK_ICONS = { Q: "♛", R: "♜", B: "♝", N: "♞", P: "♟" };
  const CHECK_LABELS = {
    ru: { h: "горизонталь", v: "вертикаль", d: "диагональ", N: "конь", P: "пешка" },
    en: { h: "rank", v: "file", d: "diagonal", N: "knight", P: "pawn" },
    he: { h: "שורה", v: "טור", d: "אלכסון", N: "פרש", P: "רגלי" },
  };

  function fxReady() {
    return Boolean(window.ChessFX && window.ChessFX.enabled);
  }

  function boardSqPx() {
    return document.getElementById("piecesLayer").getBoundingClientRect().width / 8;
  }

  // Board-relative pixel rect of a square (for the canvas FX layer)
  function sqRect(sq, flipped = state.flipped, size = boardSqPx()) {
    const file = FILES.indexOf(sq[0]);
    const rank = parseInt(sq[1], 10) - 1;
    const col = flipped ? 7 - file : file;
    const row = flipped ? rank : 7 - rank;
    return { x: col * size, y: row * size, s: size };
  }

  function spritePieces(filter = () => true) {
    const size = boardSqPx();
    const out = [];
    for (const [sq, sp] of state.pieceSprites.entries()) {
      if (!filter(sp.code, sq)) continue;
      out.push({ ...sqRect(sq, state.flipped, size), code: sp.code, el: sp.el, sq });
    }
    return out;
  }

  function piecesFromFen(fen, flipped, modeFn = () => "bloom") {
    const size = boardSqPx();
    return Object.entries(parseFenBoard(fen)).map(([sq, code]) => ({
      ...sqRect(sq, flipped, size),
      code,
      sq,
      mode: modeFn(code),
    }));
  }

  function forceRebuildPieces(fen) {
    document.getElementById("piecesLayer").innerHTML = "";
    state.pieceSprites.clear();
    syncPiecesToFen(fen, { instant: true });
  }

  function fxCaptureSprite(sprite, sq) {
    if (!fxReady()) return false;
    const ok = window.ChessFX.capture({ ...sqRect(sq), code: sprite.code }, { delay: 105 });
    if (ok) sprite.el.remove();
    return ok;
  }

  function showFxBanner(text, win) {
    const el = document.getElementById("fxBanner");
    if (!el) return;
    el.textContent = text;
    el.classList.remove("show", "win");
    void el.offsetWidth;
    if (win) el.classList.add("win");
    el.classList.add("show");
  }

  // Which enemy pieces give check to the side to move, and along which line.
  function computeCheckers(fen) {
    if (!fen) return null;
    const turn = fen.split(" ")[1] === "b" ? "b" : "w";
    const map = parseFenBoard(fen);
    const kingSq = Object.keys(map).find((s) => map[s] === turn + "K");
    if (!kingSq) return null;
    const enemy = turn === "w" ? "b" : "w";
    const kf = FILES.indexOf(kingSq[0]);
    const kr = parseInt(kingSq[1], 10);
    const inside = (f, r) => f >= 0 && f <= 7 && r >= 1 && r <= 8;
    const name = (f, r) => FILES[f] + r;
    const checkers = [];

    const pr = enemy === "w" ? kr - 1 : kr + 1;
    for (const df of [-1, 1]) {
      if (inside(kf + df, pr) && map[name(kf + df, pr)] === enemy + "P") {
        checkers.push({ type: "P", kind: "P", from: name(kf + df, pr), path: [] });
      }
    }
    for (const [df, dr] of [[1, 2], [2, 1], [2, -1], [1, -2], [-1, -2], [-2, -1], [-2, 1], [-1, 2]]) {
      const f0 = kf + df;
      const r0 = kr + dr;
      if (inside(f0, r0) && map[name(f0, r0)] === enemy + "N") {
        // the L: long leg from the knight first, then the short leg into the king
        const corner = Math.abs(dr) === 2 ? name(f0, kr) : name(kf, r0);
        checkers.push({ type: "N", kind: "N", from: name(f0, r0), corner, path: [corner] });
      }
    }
    for (const [df, dr, kind] of [[1, 0, "R"], [-1, 0, "R"], [0, 1, "R"], [0, -1, "R"], [1, 1, "B"], [1, -1, "B"], [-1, 1, "B"], [-1, -1, "B"]]) {
      const path = [];
      let f = kf + df;
      let r = kr + dr;
      while (inside(f, r)) {
        const pc = map[name(f, r)];
        if (pc) {
          if (pc[0] === enemy && (pc[1] === kind || pc[1] === "Q")) {
            checkers.push({
              type: pc[1],
              kind: kind === "R" ? (dr === 0 ? "h" : "v") : "d",
              from: name(f, r),
              path: path.slice().reverse(),
            });
          }
          break;
        }
        path.push(name(f, r));
        f += df;
        r += dr;
      }
    }
    return checkers.length ? { kingSq, checkers, enemy } : null;
  }

  function renderCheckLines(active) {
    const svg = document.getElementById("checkOverlay");
    if (!svg) return;
    const fen = active && state.game ? state.game.fen : null;
    const info = fxReady() ? computeCheckers(fen) : null;

    const fromSet = new Set(info ? info.checkers.map((c) => c.from) : []);
    for (const [sq, sp] of state.pieceSprites.entries()) sp.el.classList.toggle("checking-piece", fromSet.has(sq));

    const key = info ? `${fen}|${state.flipped}|${state.lang}` : "";
    if (key === state.checkSvgKey) return;
    state.checkSvgKey = key;
    if (!info) {
      svg.innerHTML = "";
      return;
    }

    const labels = CHECK_LABELS[state.lang] || CHECK_LABELS.ru;
    const k = sqToSvgCenter(info.kingSq);
    let html = `<defs><filter id="chkGlow" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="8"/></filter></defs>`;
    for (const ch of info.checkers) {
      const a = sqToSvgCenter(ch.from);
      let g = `<g class="chk">`;
      ch.path.forEach((sq, i) => {
        const c = sqToSvgCenter(sq);
        g += `<rect class="chk-sq" x="${c.x - 50}" y="${c.y - 50}" width="100" height="100" style="animation-delay:${(i * 0.09).toFixed(2)}s"/>`;
      });
      g += `<rect class="chk-src" x="${a.x - 46}" y="${a.y - 46}" width="92" height="92" rx="10"/>`;

      const dx = k.x - a.x;
      const dy = k.y - a.y;
      const dist = Math.hypot(dx, dy) || 1;
      const ux = dx / dist;
      const uy = dy / dist;
      let pts;
      if (ch.type === "N") {
        const c = sqToSvgCenter(ch.corner);
        const ex = k.x - Math.sign(k.x - c.x) * 30 * (k.x !== c.x ? 1 : 0);
        const ey = k.y - Math.sign(k.y - c.y) * 30 * (k.y !== c.y ? 1 : 0);
        pts = `${a.x},${a.y} ${c.x},${c.y} ${ex},${ey}`;
      } else {
        const back = ch.type === "P" ? 26 : 32;
        pts = `${a.x + ux * 18},${a.y + uy * 18} ${k.x - ux * back},${k.y - uy * back}`;
      }
      g += `<polyline class="chk-beam-glow" points="${pts}"/>`;
      g += `<polyline class="chk-beam" points="${pts}"/>`;
      g += `<polyline class="chk-flow" points="${pts}"/>`;

      // arrow-head into the king
      const last = pts.split(" ").slice(-2).map((p) => p.split(",").map(Number));
      const hx = last[1][0];
      const hy = last[1][1];
      const hdx = hx - last[0][0];
      const hdy = hy - last[0][1];
      const hd = Math.hypot(hdx, hdy) || 1;
      const nx = hdx / hd;
      const ny = hdy / hd;
      const hs = 20;
      g += `<polygon class="chk-head" points="${hx + nx * hs},${hy + ny * hs} ${hx - ny * hs * 0.75},${hy + nx * hs * 0.75} ${hx + ny * hs * 0.75},${hy - nx * hs * 0.75}"/>`;

      // label tag: "♜ вертикаль" / "♞ конь" / "♟ пешка"
      const icon = CHECK_ICONS[ch.type] || "";
      const txt = `${icon} ${labels[ch.kind] || ""}`;
      const tw = 22 + txt.length * 13;
      let tx = ch.type === "N" ? sqToSvgCenter(ch.corner).x : (a.x + k.x) / 2;
      let ty = ch.type === "N" ? sqToSvgCenter(ch.corner).y : (a.y + k.y) / 2;
      if (ch.type === "P") {
        tx = a.x + Math.sign(a.x - k.x) * 20;
        ty = a.y + Math.sign(a.y - k.y) * 54;
      }
      tx = Math.max(tw / 2 + 4, Math.min(800 - tw / 2 - 4, tx));
      ty = Math.max(22, Math.min(778, ty));
      g += `<g class="chk-tag"><rect x="${tx - tw / 2}" y="${ty - 18}" width="${tw}" height="36" rx="18"/><text x="${tx}" y="${ty + 1}">${txt}</text></g>`;
      g += `</g>`;
      html += g;
    }
    svg.innerHTML = html;
  }

  // ---------- Helpers ----------
  function parseFenBoard(fen) {
    const map = {};
    const rows = fen.split(" ")[0].split("/");
    for (let r = 0; r < 8; r++) {
      let c = 0;
      for (const ch of rows[r]) {
        if (ch >= "1" && ch <= "8") c += parseInt(ch, 10);
        else {
          const isWhite = ch === ch.toUpperCase();
          map[FILES[c] + (8 - r)] = (isWhite ? "w" : "b") + ch.toUpperCase();
          c++;
        }
      }
    }
    return map;
  }

  function sqToGrid(sq) {
    const file = FILES.indexOf(sq[0]);
    const rank = parseInt(sq[1], 10) - 1;
    const col = state.flipped ? 7 - file : file;
    const row = state.flipped ? rank : 7 - rank;
    return { col, row };
  }

  function gridToSq(col, row) {
    if (col < 0 || col > 7 || row < 0 || row > 7) return null;
    const fileIdx = state.flipped ? 7 - col : col;
    const rankNum = state.flipped ? row + 1 : 8 - row;
    return FILES[fileIdx] + rankNum;
  }

  function sqToSvgCenter(sq) {
    const { col, row } = sqToGrid(sq);
    return { x: col * 100 + 50, y: row * 100 + 50 };
  }

  function setSpriteTransform(el, sq, instant = false) {
    const { col, row } = sqToGrid(sq);
    if (instant) el.classList.add("no-anim");
    el.style.transform = `translate3d(${col * 100}%, ${row * 100}%, 0)`;
    if (instant) {
      void el.offsetWidth;
      el.classList.remove("no-anim");
    }
  }

  function formatRichText(text) {
    if (!text) return "";
    return text
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/\*\*(.+?)\*\*/g, "<strong style='color:#fff;'>$1</strong>");
  }

  function evalToBwBadge(ev) {
    if (!ev) return { leader: "equal", text: "0.0" };
    if (ev.badge) return ev.badge;
    if (ev.mate !== null && ev.mate !== undefined) {
      if (ev.mate > 0) return { leader: "white", text: `+M${Math.abs(ev.mate)}` };
      if (ev.mate < 0) return { leader: "black", text: `+M${Math.abs(ev.mate)}` };
    }
    const cp = ev.cp ?? 0;
    if (Math.abs(cp) < 5) return { leader: "equal", text: "0.0" };
    return {
      leader: cp > 0 ? "white" : "black",
      text: `+${(Math.abs(cp) / 100).toFixed(1)}`,
    };
  }

  function applyBwPill(el, badge) {
    if (!el || !badge) return;
    el.textContent = badge.text || "0.0";
    const isBlack = badge.leader === "black";
    el.classList.toggle("eval-bw-black", isBlack);
    el.classList.toggle("eval-bw-white", !isBlack);
  }

  function isLiveInteractive() {
    if (state.universe) return true;
    if (state.analyzerReport) return false;
    if (!state.game) return false;
    const maxPly = (state.game.moves || []).length;
    return state.viewPly === null || state.viewPly >= maxPly;
  }

  function getActiveLegalMoves() {
    if (state.universe) {
      const cur = state.universe.steps[state.universe.idx];
      return cur ? (cur.legal_moves || {}) : {};
    }
    if (isLiveInteractive() && state.game) {
      return state.game.legal_moves || {};
    }
    return {};
  }

  function getSessionId() {
    let sid = localStorage.getItem("apple_chess_sid");
    if (!sid) {
      sid = "s-" + Math.random().toString(36).slice(2) + Date.now().toString(36);
      localStorage.setItem("apple_chess_sid", sid);
    }
    return sid;
  }

  async function api(url, method = "GET", body = null) {
    if (window.APPLE_SERVERLESS_API) {
      const localRes = await window.APPLE_SERVERLESS_API(url, method, body, getSessionId());
      if (localRes !== undefined) return localRes;
    }
    const opts = {
      method,
      headers: {
        "Content-Type": "application/json",
        "X-Session-ID": getSessionId(),
      },
    };
    if (body !== null) opts.body = JSON.stringify(body);
    const res = await fetch(url, opts);
    if (!res.ok) {
      const err = await res.json().catch(() => ({ detail: res.statusText }));
      throw new Error(err.detail || "API Error");
    }
    return res.json();
  }

  // ---------- 1. Persistent 64-Square Grid ----------
  function initBoardGrid() {
    const boardEl = document.getElementById("chessboard");
    boardEl.innerHTML = "";
    state.gridCells = [];

    for (let row = 0; row < 8; row++) {
      for (let col = 0; col < 8; col++) {
        const sqEl = document.createElement("div");
        sqEl.className = "square";
        sqEl.dataset.row = row;
        sqEl.dataset.col = col;

        const rLbl = document.createElement("span");
        rLbl.className = "coord-rank";
        const fLbl = document.createElement("span");
        fLbl.className = "coord-file";
        sqEl.appendChild(rLbl);
        sqEl.appendChild(fLbl);

        sqEl.addEventListener("click", () => {
          const sq = sqEl.dataset.sq;
          if (sq) handleSquareClick(sq);
        });

        sqEl.addEventListener("contextmenu", (e) => e.preventDefault());
        sqEl.addEventListener("mousedown", (e) => {
          if (e.button === 2) {
            state.rightDragFrom = sqEl.dataset.sq;
          } else if (e.button === 0 && state.userArrows.length > 0) {
            state.userArrows = [];
            renderArrows();
          }
        });
        sqEl.addEventListener("mouseup", (e) => {
          if (e.button === 2 && state.rightDragFrom) {
            const targetSq = sqEl.dataset.sq;
            if (targetSq && state.rightDragFrom !== targetSq) {
              const idx = state.userArrows.findIndex(
                (a) => a.from === state.rightDragFrom && a.to === targetSq
              );
              if (idx >= 0) state.userArrows.splice(idx, 1);
              else state.userArrows.push({ from: state.rightDragFrom, to: targetSq, color: "orange" });
              renderArrows();
            }
            state.rightDragFrom = null;
          }
        });

        boardEl.appendChild(sqEl);
        state.gridCells.push({ el: sqEl, row, col, rLbl, fLbl });
      }
    }
    syncGridOrientation();
  }

  function syncGridOrientation() {
    state.squareEls = {};
    for (const cell of state.gridCells) {
      const fileIdx = state.flipped ? 7 - cell.col : cell.col;
      const rankNum = state.flipped ? cell.row + 1 : 8 - cell.row;
      const sqName = FILES[fileIdx] + rankNum;
      const isLight = (fileIdx + rankNum) % 2 === 1;

      cell.el.dataset.sq = sqName;
      cell.el.classList.toggle("light", isLight);
      cell.el.classList.toggle("dark", !isLight);
      cell.rLbl.textContent = cell.col === 0 ? rankNum : "";
      cell.fLbl.textContent = cell.row === 7 ? FILES[fileIdx] : "";
      state.squareEls[sqName] = cell.el;
    }
  }

  function updateSquareHighlights() {
    const live = isLiveInteractive();
    const g = state.game;
    const activeLegal = getActiveLegalMoves();
    const legalFromSelected = (live && state.selectedSq) ? (activeLegal[state.selectedSq] || []) : [];
    const legalMap = {};
    for (const m of legalFromSelected) legalMap[m.to] = m;

    const showDangers = live && !state.universe && !state.busy && (state.showThreatArrow || Boolean(state.activeRollback));
    const dangerSet = new Set(showDangers ? (g?.threats?.danger_squares || []) : []);

    const lastMove = state.displayedLastMove;
    const checkSq = (live && !state.universe && !state.busy && g) ? g.king_in_check : null;

    for (const [sqName, sqEl] of Object.entries(state.squareEls)) {
      sqEl.classList.toggle("selected", live && state.selectedSq === sqName);
      sqEl.classList.toggle("last-move", Boolean(lastMove && (lastMove.from === sqName || lastMove.to === sqName)));
      sqEl.classList.toggle("in-check", checkSq === sqName);
      sqEl.classList.toggle("danger-sq", dangerSet.has(sqName));

      const lm = legalMap[sqName];
      const hasPiece = state.pieceSprites.has(sqName);
      sqEl.classList.toggle("legal-dot", Boolean(lm && !lm.is_capture && !hasPiece));
      sqEl.classList.toggle("legal-capture", Boolean(lm && (lm.is_capture || hasPiece)));
    }

    // v2: lift the selected piece + draw the check line(s)
    for (const [sq, sp] of state.pieceSprites.entries()) {
      sp.el.classList.toggle("lifted", Boolean(live && !state.busy && state.selectedSq === sq && fxReady()));
    }
    renderCheckLines(live && !state.universe && !state.busy && !state.fxRunning);
  }

  // ---------- 2. GPU Piece Layer ----------
  function createPieceSprite(sq, code, instant = true) {
    const layer = document.getElementById("piecesLayer");
    const el = document.createElement("div");
    el.className = "piece-sprite";
    el.dataset.sq = sq;
    el.dataset.code = code;
    el.innerHTML = window.CHESS_PIECES[code];
    updateSpriteInteractivity(el, code);
    setSpriteTransform(el, sq, instant);

    el.addEventListener("pointerdown", onPiecePointerDown);
    el.addEventListener("click", onPieceClick);
    el.addEventListener("contextmenu", (e) => e.preventDefault());

    layer.appendChild(el);
    const sprite = { el, code };
    state.pieceSprites.set(sq, sprite);
    return sprite;
  }

  function updateSpriteInteractivity(el, code) {
    if (state.universe) {
      const cur = state.universe.steps[state.universe.idx];
      const turn = cur?.turn || "white";
      const isTurnPiece = (turn === "white" && code.startsWith("w")) || (turn === "black" && code.startsWith("b"));
      el.classList.toggle("not-own", !isTurnPiece);
      return;
    }
    const g = state.game;
    const isOwn = isLiveInteractive() && g && (
      (g.player_color === "white" && code.startsWith("w")) ||
      (g.player_color === "black" && code.startsWith("b"))
    );
    el.classList.toggle("not-own", !isOwn);
  }

  function fadeOutSprite(sprite) {
    if (!sprite) return;
    sprite.el.classList.add("captured-out");
    setTimeout(() => sprite.el.remove(), 190);
  }

  function syncPiecesToFen(fen, { instant = true } = {}) {
    const targetMap = parseFenBoard(fen);
    const layer = document.getElementById("piecesLayer");

    let exactMatch = state.pieceSprites.size === Object.keys(targetMap).length;
    if (exactMatch) {
      for (const [sq, code] of Object.entries(targetMap)) {
        const sp = state.pieceSprites.get(sq);
        if (!sp || sp.code !== code) {
          exactMatch = false;
          break;
        }
      }
    }

    if (exactMatch) {
      for (const [sq, sp] of state.pieceSprites.entries()) {
        updateSpriteInteractivity(sp.el, sp.code);
        setSpriteTransform(sp.el, sq, instant);
      }
      return;
    }

    layer.innerHTML = "";
    state.pieceSprites.clear();
    for (const [sq, code] of Object.entries(targetMap)) {
      createPieceSprite(sq, code, true);
    }
  }

  function animatePieceMove(fromSq, toSq, { promotionCode = null, fastSnap = false, fx = false } = {}) {
    const moving = state.pieceSprites.get(fromSq);
    if (!moving) return false;

    const captured = state.pieceSprites.get(toSq);
    let didCapture = false;
    if (captured && captured !== moving) {
      state.pieceSprites.delete(toSq);
      didCapture = true;
      if (!(fx && fxCaptureSprite(captured, toSq))) fadeOutSprite(captured);
    }

    const isPawn = moving.code[1] === "P";
    if (isPawn && fromSq[0] !== toSq[0] && !captured) {
      const epSq = toSq[0] + fromSq[1];
      const epVictim = state.pieceSprites.get(epSq);
      if (epVictim) {
        state.pieceSprites.delete(epSq);
        didCapture = true;
        if (!(fx && fxCaptureSprite(epVictim, epSq))) fadeOutSprite(epVictim);
      }
    }

    state.pieceSprites.delete(fromSq);
    state.pieceSprites.set(toSq, moving);
    moving.el.dataset.sq = toSq;
    moving.el.style.zIndex = "15";

    if (fastSnap) moving.el.classList.add("fast-snap");
    setSpriteTransform(moving.el, toSq, false);
    setTimeout(() => {
      moving.el.style.zIndex = "";
      moving.el.classList.remove("fast-snap");
    }, 220);

    if (fx && fxReady()) {
      const landRect = sqRect(toSq);
      if (!didCapture) setTimeout(() => window.ChessFX.ripple(landRect, "255,255,255", 0.28), fastSnap ? 90 : 185);
      if (promotionCode) setTimeout(() => window.ChessFX.pillar(landRect), 140);
    }

    if (promotionCode && moving.code !== promotionCode) {
      moving.code = promotionCode;
      moving.el.dataset.code = promotionCode;
      moving.el.innerHTML = window.CHESS_PIECES[promotionCode];
    }

    const isKing = moving.code[1] === "K";
    if (isKing && Math.abs(FILES.indexOf(fromSq[0]) - FILES.indexOf(toSq[0])) === 2) {
      const rank = fromSq[1];
      const kingside = toSq[0] === "g";
      const rookFrom = (kingside ? "h" : "a") + rank;
      const rookTo = (kingside ? "f" : "d") + rank;
      const rook = state.pieceSprites.get(rookFrom);
      if (rook) {
        state.pieceSprites.delete(rookFrom);
        state.pieceSprites.set(rookTo, rook);
        rook.el.dataset.sq = rookTo;
        setSpriteTransform(rook.el, rookTo, false);
        if (fx && fxReady()) {
          const kr = sqRect(toSq);
          const rr = sqRect(rookTo);
          setTimeout(() => {
            window.ChessFX.puff(kr);
            window.ChessFX.puff(rr);
          }, 200);
        }
      }
    }
    return true;
  }

  // ---------- 3. Pointer Drag & Drop (Mouse only; Tap-to-Move on Touch/Phone) ----------
  function isTouchInput(e) {
    return (
      e.pointerType === "touch" ||
      (e.pointerType !== "mouse" && window.matchMedia && window.matchMedia("(pointer: coarse)").matches)
    );
  }

  function onPieceClick(e) {
    const el = e.currentTarget;
    const tap = el._tapStart;
    if (!tap) return;
    el._tapStart = null;
    if (Math.hypot(e.clientX - tap.x, e.clientY - tap.y) > 16) return;
    if (state.userArrows.length > 0) {
      state.userArrows = [];
      renderArrows();
    }
    const sq = el.dataset.sq;
    if (sq) handleSquareClick(sq);
  }

  function onPiecePointerDown(e) {
    if (isTouchInput(e)) {
      e.currentTarget._tapStart = { x: e.clientX, y: e.clientY };
      return;
    }
    if (e.button === 2) {
      state.rightDragFrom = e.currentTarget.dataset.sq;
      return;
    }
    if (e.button !== 0) return;

    const g = state.game;
    const sq = e.currentTarget.dataset.sq;
    const code = e.currentTarget.dataset.code;
    if (!isLiveInteractive() || state.busy) return;
    if (!state.universe && (!g || g.status.over)) return;

    let isOwn = false;
    if (state.universe) {
      const turn = state.universe.steps[state.universe.idx]?.turn || "white";
      isOwn = (turn === "white" && code.startsWith("w")) || (turn === "black" && code.startsWith("b"));
    } else {
      isOwn =
        (g.player_color === "white" && code.startsWith("w")) ||
        (g.player_color === "black" && code.startsWith("b"));
    }

    if (!isOwn) {
      handleSquareClick(sq);
      return;
    }

    if (state.userArrows.length > 0) {
      state.userArrows = [];
      renderArrows();
    }

    const boardRect = document.getElementById("boardContainer").getBoundingClientRect();
    const sqSize = boardRect.width / 8;

    state.selectedSq = sq;
    updateSquareHighlights();

    state.drag = {
      el: e.currentTarget,
      fromSq: sq,
      startX: e.clientX,
      startY: e.clientY,
      boardRect,
      sqSize,
      moved: false,
      hoveredSq: null,
    };

    e.currentTarget.setPointerCapture(e.pointerId);
    window.addEventListener("pointermove", onPointerMove);
    window.addEventListener("pointerup", onPointerUp);
    window.addEventListener("pointercancel", onPointerUp);
  }

  function onPointerMove(e) {
    const d = state.drag;
    if (!d) return;

    if (!d.moved && Math.hypot(e.clientX - d.startX, e.clientY - d.startY) > 5) {
      d.moved = true;
      d.el.classList.add("dragging");
    }
    if (!d.moved) return;

    const xPct = ((e.clientX - d.boardRect.left - d.sqSize / 2) / d.sqSize) * 100;
    const yPct = ((e.clientY - d.boardRect.top - d.sqSize / 2) / d.sqSize) * 100;
    d.el.style.transform = `translate3d(${xPct}%, ${yPct}%, 0)`;

    const col = Math.floor((e.clientX - d.boardRect.left) / d.sqSize);
    const row = Math.floor((e.clientY - d.boardRect.top) / d.sqSize);
    const hoverSq = gridToSq(col, row);

    if (hoverSq !== d.hoveredSq) {
      if (d.hoveredSq && state.squareEls[d.hoveredSq]) state.squareEls[d.hoveredSq].classList.remove("drag-over");
      d.hoveredSq = hoverSq;
      if (hoverSq && state.squareEls[hoverSq]) {
        const isLegal = (getActiveLegalMoves()[d.fromSq] || []).some((m) => m.to === hoverSq);
        if (isLegal) state.squareEls[hoverSq].classList.add("drag-over");
      }
    }
  }

  function onPointerUp(e) {
    const d = state.drag;
    if (!d) return;
    state.drag = null;

    window.removeEventListener("pointermove", onPointerMove);
    window.removeEventListener("pointerup", onPointerUp);
    window.removeEventListener("pointercancel", onPointerUp);

    if (d.hoveredSq && state.squareEls[d.hoveredSq]) state.squareEls[d.hoveredSq].classList.remove("drag-over");
    d.el.classList.remove("dragging");
    if (!d.moved) return;

    const col = Math.floor((e.clientX - d.boardRect.left) / d.sqSize);
    const row = Math.floor((e.clientY - d.boardRect.top) / d.sqSize);
    const targetSq = gridToSq(col, row);

    const candidates = (getActiveLegalMoves()[d.fromSq] || []).filter((m) => m.to === targetSq);
    if (targetSq && targetSq !== d.fromSq && candidates.length > 0) {
      tryMove(d.fromSq, targetSq, true);
    } else {
      setSpriteTransform(d.el, d.fromSq, false);
    }
  }

  // ---------- 4. Move Badge & SVG Arrows ----------
  function renderMoveBadge(toSq, cls) {
    const layer = document.getElementById("badgeLayer");
    layer.innerHTML = "";
    if (!toSq || !cls) return;

    const { col, row } = sqToGrid(toSq);
    const badge = document.createElement("div");
    badge.className = "move-badge-sq";
    badge.style.background = cls.color;
    badge.style.left = `calc(${(col + 1) * 12.5}% - 20px)`;
    badge.style.top = `calc(${row * 12.5}% - 4px)`;
    badge.textContent = cls.badge;
    badge.title = `${cls.label} (точность ${cls.accuracy}%)`;
    layer.appendChild(badge);
  }

  function renderArrows() {
    const svg = document.getElementById("arrowOverlay");
    if (state.busy) {
      svg.innerHTML = "";
      return;
    }

    const arrows = [];

    // Case 0: Parallel Universe Sandbox
    if (state.universe) {
      const cur = state.universe.steps[state.universe.idx];
      if (cur && cur.best_move_uci) {
        arrows.push({ from: cur.best_move_uci.slice(0, 2), to: cur.best_move_uci.slice(2, 4), color: "#22d3ee", opacity: 0.9 });
      }
    }
    // Case A: Game Analyzer Mode
    else if (state.analyzerReport) {
      const step = state.analyzerReport.timeline[state.analyzerPly];
      if (step) {
        if (step.best_move_before_uci && step.cp_loss >= 60) {
          const b = step.best_move_before_uci;
          arrows.push({ from: b.slice(0, 2), to: b.slice(2, 4), color: "#81b64c", opacity: 0.9 });
        }
        if (step.refutation_uci && step.cp_loss >= 100) {
          const r = step.refutation_uci;
          arrows.push({ from: r.slice(0, 2), to: r.slice(2, 4), color: "#ef4444", opacity: 0.88 });
        }
      }
    }
    // Case B: Historical Ply Scrubbing in Live Game
    else if (!isLiveInteractive() && state.game) {
      const m = state.game.moves[state.viewPly - 1];
      if (m && m.best_move_before_uci && m.cp_loss >= 80) {
        const b = m.best_move_before_uci;
        arrows.push({ from: b.slice(0, 2), to: b.slice(2, 4), color: "#81b64c", opacity: 0.85 });
      }
    }
    // Case C: Live Interactive Play
    else if (state.game) {
      const g = state.game;
      if (g.mode === "opening_drill" && g.drill && g.drill.next_expected_uci && !g.drill.completed) {
        const uci = g.drill.next_expected_uci;
        arrows.push({ from: uci.slice(0, 2), to: uci.slice(2, 4), color: "#1baca6", opacity: 0.92 });
      } else if (state.activeRollback) {
        // ROLLBACK COACHING ARROWS: green best move + red theoretical cautions!
        // These automatically disappear on the very next valid move!
        if (state.activeRollback.caution_arrows) {
          for (const ca of state.activeRollback.caution_arrows) {
            arrows.push({ from: ca.from, to: ca.to, color: "#ef4444", opacity: 0.88 });
          }
        }
        if (state.activeRollback.best_arrow) {
          arrows.push({
            from: state.activeRollback.best_arrow.from,
            to: state.activeRollback.best_arrow.to,
            color: "#81b64c",
            opacity: 0.95,
          });
        }
      } else {
        // Clean normal play (arrows only appear if user toggled them ON!)
        if (state.showEngineArrow && g.engine?.best_move_uci && g.turn === g.player_color) {
          const bu = g.engine.best_move_uci;
          arrows.push({ from: bu.slice(0, 2), to: bu.slice(2, 4), color: "#81b64c", opacity: 0.82 });
        }
        if (state.showThreatArrow && g.threats?.threat_arrows?.length) {
          for (const ta of g.threats.threat_arrows.slice(0, 2)) {
            arrows.push({ from: ta.from, to: ta.to, color: "#ef4444", opacity: 0.85 });
          }
        }
      }
    }

    if (state.hintArrow) {
      arrows.push({ from: state.hintArrow.from, to: state.hintArrow.to, color: "#22d3ee", opacity: 0.95 });
    }
    if (state.previewArrow) {
      arrows.push({ from: state.previewArrow.from, to: state.previewArrow.to, color: "#facc15", opacity: 0.92 });
    }
    for (const ua of state.userArrows) {
      arrows.push({ from: ua.from, to: ua.to, color: "#f97316", opacity: 0.85 });
    }

    const dedup = new Map();
    for (const a of arrows) dedup.set(a.from + a.to, a);

    let html = `<defs>`;
    let idx = 0;
    for (const a of dedup.values()) {
      const mid = `ah-${idx++}`;
      a._mid = mid;
      html += `
        <marker id="${mid}" markerWidth="4.2" markerHeight="4.2" refX="2.7" refY="2.1" orient="auto">
          <polygon points="0 0, 4.2 2.1, 0 4.2" fill="${a.color}" />
        </marker>`;
    }
    html += `</defs>`;

    for (const a of dedup.values()) {
      const p1 = sqToSvgCenter(a.from);
      const p2 = sqToSvgCenter(a.to);
      const dx = p2.x - p1.x;
      const dy = p2.y - p1.y;
      const dist = Math.hypot(dx, dy) || 1;
      const x1 = p1.x + (dx / dist) * 14;
      const y1 = p1.y + (dy / dist) * 14;
      const x2 = p2.x - (dx / dist) * 22;
      const y2 = p2.y - (dy / dist) * 22;

      html += `
        <line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}"
              stroke="${a.color}" stroke-opacity="${a.opacity}"
              stroke-width="14" stroke-linecap="round"
              marker-end="url(#${a._mid})" />`;
    }
    svg.innerHTML = html;
  }

  // ---------- 5. Move Submission + Auto-Rollback (>1.0) + Two-Phase Glide ----------
  function handleSquareClick(sqName) {
    if (!isLiveInteractive() || state.busy) return;
    if (!state.universe && (!state.game || state.game.status.over)) return;
    const legalMoves = getActiveLegalMoves();

    if (state.selectedSq) {
      if (state.selectedSq === sqName) {
        state.selectedSq = null;
        updateSquareHighlights();
        return;
      }
      const candidates = legalMoves[state.selectedSq] || [];
      if (candidates.some((m) => m.to === sqName)) {
        tryMove(state.selectedSq, sqName, false);
        return;
      }
    }

    if (legalMoves[sqName] && legalMoves[sqName].length > 0) {
      state.selectedSq = sqName;
      updateSquareHighlights();
    } else {
      state.selectedSq = null;
      updateSquareHighlights();
    }
  }

  function tryMove(fromSq, toSq, fromDrag = false) {
    if (state.busy) return;
    const legalMoves = getActiveLegalMoves();
    const candidates = (legalMoves[fromSq] || []).filter((m) => m.to === toSq);
    if (!candidates.length) {
      state.selectedSq = null;
      updateSquareHighlights();
      return;
    }

    if (candidates.some((m) => m.is_promotion)) {
      const promoColor = state.universe
        ? (state.universe.steps[state.universe.idx]?.turn || "white")
        : state.game.player_color;
      openPromotionModal(fromSq, toSq, promoColor, fromDrag);
      return;
    }

    const mv = candidates[0];
    if (state.universe) {
      submitUniverseMove(mv.uci, { fromSq, toSq, isCapture: mv.is_capture, fromDrag, promotionCode: null });
      return;
    }
    submitMove(mv.uci, { fromSq, toSq, isCapture: mv.is_capture, fromDrag, promotionCode: null });
  }

  function openPromotionModal(fromSq, toSq, color, fromDrag) {
    state.pendingPromotion = { fromSq, toSq, fromDrag };
    const modal = document.getElementById("promoModal");
    const box = document.getElementById("promoChoices");
    const prefix = color === "white" ? "w" : "b";
    box.innerHTML = "";
    for (const pt of ["q", "r", "b", "n"]) {
      const btn = document.createElement("button");
      btn.className = "promo-btn";
      btn.innerHTML = window.CHESS_PIECES[prefix + pt.toUpperCase()];
      btn.onclick = () => {
        modal.classList.remove("open");
        const payload = {
          fromSq,
          toSq,
          isCapture: state.pieceSprites.has(toSq),
          fromDrag,
          promotionCode: prefix + pt.toUpperCase(),
        };
        if (state.universe) submitUniverseMove(fromSq + toSq + pt, payload);
        else submitMove(fromSq + toSq + pt, payload);
      };
      box.appendChild(btn);
    }
    modal.classList.add("open");
  }

  async function submitMove(uci, { fromSq, toSq, isCapture, fromDrag, promotionCode }) {
    const fenBefore = state.game.fen;
    state.busy = true;
    state.selectedSq = null;
    state.hintArrow = null;
    state.previewArrow = null;
    state.userArrows = [];

    // Immediately hide previous rollback hints when player tries the next move!
    state.activeRollback = null;
    renderRollbackCard();

    const movedSprite = state.pieceSprites.get(fromSq);
    const isCastle =
      movedSprite && movedSprite.code[1] === "K" && Math.abs(FILES.indexOf(fromSq[0]) - FILES.indexOf(toSq[0])) === 2;

    animatePieceMove(fromSq, toSq, { promotionCode, fastSnap: fromDrag, fx: true });
    state.displayedLastMove = { from: fromSq, to: toSq };
    updateSquareHighlights();
    renderArrows();
    document.getElementById("badgeLayer").innerHTML = "";
    playSound(isCastle ? "castle" : isCapture ? "capture" : "move");
    document.getElementById("statusMini").textContent = "Stockfish 19 проверяет ход...";

    const tStart = performance.now();
    let res = null;
    try {
      res = await api("/api/game/move", "POST", { uci });
    } catch (err) {
      console.error(err);
      // Only roll back board visuals if the move API itself rejected the move!
      syncPiecesToFen(fenBefore, { instant: true });
      state.busy = false;
      updateSquareHighlights();
      renderArrows();
      document.getElementById("statusMini").textContent = err.message;
      return;
    }

    try {
      // --- CASE 1: AUTO-ROLLBACK (> 1.0 advantage mistake!) ---
      if (res.rollback && res.rollback.rolled_back) {
        const rb = res.rollback;
        renderMoveBadge(rb.to, rb.classification);
        playSound("blunder");
        if (fxReady()) window.ChessFX.crack(sqRect(rb.to));
        await sleep(430);

        document.getElementById("badgeLayer").innerHTML = "";
        animatePieceMove(rb.to, rb.from);
        playSound("move");
        await sleep(230);

        state.game = res;
        state.viewPly = null;
        state.activeRollback = rb;
        state.futureBranchMode = "blunder";
        const bSteps = rb.blunder_branch?.steps || [];
        state.futureStepIdx = bSteps.length >= 2 ? 1 : 0;
        state.futureExpanded10 = false;
        stopFutureAutoPlay();

        state.displayedLastMove = res.last_move;
        syncPiecesToFen(res.fen, { instant: true });
        state.busy = false;
        renderAll({ skipPieceSync: true });
        refreshNeuralStatus();
        return;
      }

      // --- CASE 2: Opening Drill wrong move ---
      if (res.drill?.feedback?.status === "wrong") {
        await sleep(180);
        playSound("blunder");
        animatePieceMove(toSq, fromSq);
        await sleep(220);
        state.game = res;
        state.displayedLastMove = res.last_move;
        syncPiecesToFen(res.fen, { instant: true });
        state.busy = false;
        renderAll({ skipPieceSync: true });
        return;
      }

      // --- CASE 3: Valid Move Accepted! Hints stay CLEARED! ---
      state.activeRollback = null;
      const anim = res.turn_animation || {};
      const pMove = anim.player_move;
      const bMove = anim.bot_move;

      if (pMove) {
        renderMoveBadge(pMove.to, pMove.classification);
        if (pMove.eval_after) {
          renderEvalBarValues(pMove.eval_after.win_percent, pMove.eval_after.eval_text);
          applyBwPill(document.getElementById("botEvalPill"), pMove.eval_after.badge || evalToBwBadge(pMove.eval_after));
        }
        const clsKey = pMove.classification?.key;
        if (clsKey === "brilliant" || clsKey === "great") playSound("brilliant");
        else if (clsKey === "blunder") playSound("blunder");
        if (fxReady()) {
          if (clsKey === "brilliant" || clsKey === "great") window.ChessFX.sparkle(sqRect(pMove.to), clsKey);
          else if (clsKey === "blunder") window.ChessFX.crack(sqRect(pMove.to));
        }
      }

      if (bMove) {
        const elapsed = performance.now() - tStart;
        await sleep(Math.max(200, 340 - elapsed));

        let botPromo = null;
        if (bMove.uci.length === 5) {
          const botPrefix = res.player_color === "white" ? "b" : "w";
          botPromo = botPrefix + bMove.uci[4].toUpperCase();
        }
        animatePieceMove(bMove.from, bMove.to, { promotionCode: botPromo, fx: true });
        state.displayedLastMove = { from: bMove.from, to: bMove.to };
        updateSquareHighlights();

        if (res.king_in_check && fxReady()) {
          const kingRect = sqRect(res.king_in_check);
          setTimeout(() => window.ChessFX.pulse(kingRect), 160);
        }
        if (res.king_in_check) playSound("check");
        else if (bMove.is_castling) playSound("castle");
        else playSound(bMove.is_capture ? "capture" : "move");

        await sleep(220);
      }

      state.game = res;
      state.viewPly = null;
      state.displayedLastMove = res.last_move;
      syncPiecesToFen(res.fen, { instant: true });
      state.busy = false;
      renderAll({ skipPieceSync: true });
      refreshNeuralStatus();

      // v2: CHECKMATE -> Thanos dust for the loser, sakura rebirth for the winner, fresh board
      if (res.status?.over && res.status?.winner && fxReady() && res.mode !== "opening_drill") {
        await runMateSequence(res);
      }
    } catch (renderErr) {
      console.error("Post-move render error:", renderErr);
      state.game = res;
      state.busy = false;
      syncPiecesToFen(res.fen, { instant: true });
      updateSquareHighlights();
      renderArrows();
    }
  }

  // ---------- 6. Arrow-Key & Transport History Navigation (+ Parallel Universe Auto-Return!) ----------
  function getMaxPly() {
    if (state.universe) return state.universe.steps.length - 1;
    if (state.analyzerReport) return state.analyzerReport.total_plies;
    return (state.game?.moves || []).length;
  }

  function getCurrentPly() {
    if (state.universe) return state.universe.idx;
    if (state.analyzerReport) return state.analyzerPly;
    const max = getMaxPly();
    return state.viewPly === null ? max : state.viewPly;
  }

  async function jumpToPly(targetPly) {
    if (state.busy) return;

    // --- Parallel Universe Arrow Navigation: stepping ← past step 1 AUTOMATICALLY returns to original board! ---
    if (state.universe) {
      const u = state.universe;
      if (targetPly <= 0) {
        const prev = u.steps[u.idx];
        if (prev && prev.from && prev.to && u.idx === 1) {
          animatePieceMove(prev.to, prev.from);
          playSound("move");
          await sleep(165);
        }
        await exitParallelUniverse();
        return;
      }
      const clamped = Math.max(1, Math.min(u.steps.length - 1, targetPly));
      if (clamped === u.idx) return;

      const prevIdx = u.idx;
      const prev = u.steps[prevIdx];
      const next = u.steps[clamped];
      u.idx = clamped;

      if (clamped === prevIdx + 1 && next.from && next.to) {
        animatePieceMove(next.from, next.to);
        playSound("move");
        await sleep(170);
      } else if (clamped === prevIdx - 1 && prev.from && prev.to) {
        animatePieceMove(prev.to, prev.from);
        playSound("move");
        await sleep(165);
      }
      syncPiecesToFen(next.fen, { instant: true });
      renderUniverseState();
      return;
    }

    const maxPly = getMaxPly();
    const clamped = Math.max(0, Math.min(maxPly, targetPly));
    const curPly = getCurrentPly();
    if (clamped === curPly) return;

    state.selectedSq = null;
    state.hintArrow = null;

    if (state.analyzerReport) {
      const prevStep = state.analyzerReport.timeline[curPly];
      const nextStep = state.analyzerReport.timeline[clamped];
      state.analyzerPly = clamped;

      // Smooth 1-step piece glide when stepping with ← or →!
      if (clamped === curPly + 1 && nextStep.from && nextStep.to) {
        animatePieceMove(nextStep.from, nextStep.to);
        playSound("move");
        await sleep(180);
      } else if (clamped === curPly - 1 && prevStep.from && prevStep.to) {
        animatePieceMove(prevStep.to, prevStep.from);
        playSound("move");
        await sleep(170);
      }
      syncPiecesToFen(nextStep.fen, { instant: true });
      renderAnalyzerBoardStep();
      return;
    }

    // Live Game History Navigation
    const g = state.game;
    if (!g) return;

    const targetFen = clamped === 0 ? (g.initial_fen || "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1") : g.moves[clamped - 1].fen_after;

    if (clamped === curPly + 1 && clamped > 0) {
      const m = g.moves[clamped - 1];
      if (m && m.from && m.to) {
        animatePieceMove(m.from, m.to);
        playSound("move");
        await sleep(175);
      }
    } else if (clamped === curPly - 1 && curPly > 0) {
      const prevM = g.moves[curPly - 1];
      if (prevM && prevM.from && prevM.to) {
        animatePieceMove(prevM.to, prevM.from);
        playSound("move");
        await sleep(170);
      }
    }

    state.viewPly = clamped >= maxPly ? null : clamped;
    syncPiecesToFen(targetFen, { instant: true });

    if (isLiveInteractive()) {
      state.displayedLastMove = g.last_move;
      renderAll({ skipPieceSync: true });
    } else {
      const m = clamped > 0 ? g.moves[clamped - 1] : null;
      state.displayedLastMove = m ? { from: m.from, to: m.to } : null;
      updateSquareHighlights();
      renderArrows();
      renderMoveBadge(m?.to, m?.classification);
      const ev = m?.eval_after || g.eval_history[clamped] || { win_percent: 50, eval_text: "0.0" };
      renderEvalBarValues(ev.win_percent, ev.eval_text);
      applyBwPill(document.getElementById("botEvalPill"), evalToBwBadge(ev));
      renderNavControls();
      renderModeBanner();
      renderMoveList();
      renderAdvantageGraph();
    }
  }

  function renderNavControls() {
    const cur = getCurrentPly();
    const max = getMaxPly();
    document.getElementById("navPlyLabel").textContent = `${cur}/${max}`;
    document.getElementById("navFirst").disabled = !state.universe && cur <= 0;
    document.getElementById("navPrev").disabled = !state.universe && cur <= 0;
    document.getElementById("navNext").disabled = cur >= max;
    document.getElementById("navLast").disabled = cur >= max;
  }

  // ---------- 7. Full Game Analyzer UI ----------
  async function runAnalyzeCurrent() {
    const status = document.getElementById("analyzerStatus");
    status.textContent = "⏳ Stockfish 19 NNUE анализирует каждый ход партии...";
    try {
      const rep = await api("/api/analyze/current", "POST");
      openAnalyzerReport(rep);
      status.textContent = `✅ Готово! Проанализировано ${rep.total_plies} полуходов. Используй ← → для разбора.`;
    } catch (e) {
      status.textContent = "⚠️ " + e.message;
    }
  }

  async function runAnalyzePgn() {
    const pgn = document.getElementById("pgnInput").value.trim();
    const status = document.getElementById("analyzerStatus");
    if (!pgn) {
      status.textContent = "⚠️ Вставь PGN партии в поле выше.";
      return;
    }
    status.textContent = "⏳ Stockfish 19 NNUE разбирает PGN...";
    try {
      const rep = await api("/api/analyze/pgn", "POST", { pgn });
      openAnalyzerReport(rep);
      status.textContent = `✅ PGN проанализирован (${rep.total_plies} полуходов)! Жми ← → чтобы смотреть ходы.`;
    } catch (e) {
      status.textContent = "⚠️ " + e.message;
    }
  }

  async function runAnalyzeSaved(gameId) {
    switchTab("analyzer");
    const status = document.getElementById("analyzerStatus");
    status.textContent = "⏳ Stockfish 19 NNUE разбирает сохранённую партию...";
    try {
      const rep = await api(`/api/analyze/saved/${gameId}`);
      openAnalyzerReport(rep);
      status.textContent = `✅ Партия разобрана (${rep.total_plies} полуходов)!`;
    } catch (e) {
      status.textContent = "⚠️ " + e.message;
    }
  }

  function openAnalyzerReport(rep) {
    state.analyzerReport = rep;
    state.analyzerPly = Math.min(rep.total_plies, rep.critical_moments?.[0]?.ply || rep.total_plies);
    state.selectedSq = null;
    state.activeRollback = null;

    document.getElementById("analyzerResults").style.display = "flex";
    document.getElementById("btnExitAnalyzer").style.display = "inline-flex";
    document.getElementById("anTitle").textContent = rep.title || "Разбор партии";
    document.getElementById("anOpeningTag").textContent = `${rep.opening.eco} ${rep.opening.name}`;
    document.getElementById("anWhiteAcc").textContent = `${rep.white.accuracy}%`;
    document.getElementById("anWhiteElo").textContent = rep.white.estimated_elo ? `~${rep.white.estimated_elo} ELO` : "—";
    document.getElementById("anBlackAcc").textContent = `${rep.black.accuracy}%`;
    document.getElementById("anBlackElo").textContent = rep.black.estimated_elo ? `~${rep.black.estimated_elo} ELO` : "—";

    const rows = [
      ["brilliant", "!!", "#1baca6", t("clsLabels").brilliant || "Brilliant"],
      ["great", "!", "#5c8bb0", t("clsLabels").great || "Great"],
      ["best", "★", "#81b64c", t("clsLabels").best || "Best"],
      ["excellent", "✓", "#96bc4b", t("clsLabels").excellent || "Excellent"],
      ["book", "📖", "#a88865", t("clsLabels").book || "Book"],
      ["inaccuracy", "?!", "#f7c631", t("clsLabels").inaccuracy || "Inaccuracy"],
      ["mistake", "?", "#e58f2a", t("clsLabels").mistake || "Mistake"],
      ["miss", "✕", "#ef6b63", t("clsLabels").miss || "Miss"],
      ["blunder", "??", "#ca3431", t("clsLabels").blunder || "Blunder"],
    ];
    document.getElementById("anBreakdown").innerHTML = rows
      .map(
        ([k, sym, col, lbl]) => `
      <div class="an-bd-row">
        <span class="an-bd-num">${rep.white.counts[k] || 0}</span>
        <span class="an-bd-label"><span class="cls-dot" style="background:${col}">${sym}</span> ${lbl}</span>
        <span class="an-bd-num">${rep.black.counts[k] || 0}</span>
      </div>`
      )
      .join("");

    renderAnalyzerCriticalList();
    renderAnalyzerBoardStep();
  }

  function exitAnalyzer() {
    state.universe = null;
    state.analyzerReport = null;
    state.viewPly = null;
    document.getElementById("btnExitAnalyzer").style.display = "none";
    if (state.game) {
      state.displayedLastMove = state.game.last_move;
      syncPiecesToFen(state.game.fen, { instant: true });
      renderAll({ skipPieceSync: true });
    }
  }

  // ---------- Parallel Universe ("Новая вселенная") Interactive Best-Line Sandbox ----------
  async function enterParallelUniverse() {
    if (!state.analyzerReport || state.busy) return;
    const step = state.analyzerReport.timeline[state.analyzerPly];
    if (!step) return;

    const originFen = step.ply === 0 ? step.fen : (step.fen_before || state.analyzerReport.timeline[step.ply - 1].fen);
    const bestUci = step.ply === 0 ? step.best_move_uci : (step.best_move_before_uci || null);
    if (!originFen) return;

    state.busy = true;
    document.getElementById("statusMini").textContent = "🌌 Создаю новую вселенную...";
    try {
      const data = await api("/api/analyze/universe", "POST", {
        fen: originFen,
        best_move_uci: bestUci,
        max_plies: 6,
        lang: state.lang,
      });

      const br = data.branch;
      const steps = [
        {
          fen: data.origin_fen,
          san: null,
          from: null,
          to: null,
          turn: data.mover_color,
          legal_moves: {},
          eval_badge: br.end_badge,
          comment: data.reason,
        },
        ...br.steps.map((s) => ({
          fen: s.fen,
          san: s.san,
          uci: s.uci,
          from: s.from,
          to: s.to,
          turn: s.turn,
          legal_moves: s.legal_moves,
          eval_badge: br.end_badge,
          comment: `${s.step}. **${s.san}** — ${(br.reasons || []).join(" ")}`,
        })),
      ];

      state.universe = {
        originPly: state.analyzerPly,
        bestSan: data.best_san,
        reason: data.reason,
        reasons: br.reasons || [],
        endWinPct: br.end_win_percent ?? 50,
        endEvalText: br.end_eval_text || "0.0",
        endBadge: br.end_badge,
        steps,
        idx: 0,
      };

      // Snap cleanly to origin position right before the best move, then animate 4-6 steps smoothly!
      syncPiecesToFen(data.origin_fen, { instant: true });
      document.getElementById("badgeLayer").innerHTML = "";
      renderArrows();
      await sleep(160);

      for (let i = 1; i < steps.length; i++) {
        if (!state.universe) break;
        const mv = steps[i];
        state.universe.idx = i;
        animatePieceMove(mv.from, mv.to);
        state.displayedLastMove = { from: mv.from, to: mv.to };
        updateSquareHighlights();
        playSound(mv.captured ? "capture" : "move");
        renderUniverseState({ skipPieceSync: true });
        await sleep(560);
      }

      if (state.universe) {
        const finalStep = state.universe.steps[state.universe.idx];
        syncPiecesToFen(finalStep.fen, { instant: true });
        state.busy = false;
        renderUniverseState({ skipPieceSync: true });
      }
    } catch (e) {
      console.error(e);
      state.busy = false;
    } finally {
      state.busy = false;
    }
  }

  async function submitUniverseMove(uci, { fromSq, toSq, isCapture, fromDrag, promotionCode }) {
    if (!state.universe || state.busy) return;
    const curStep = state.universe.steps[state.universe.idx];
    state.busy = true;
    state.selectedSq = null;

    animatePieceMove(fromSq, toSq, { promotionCode, fastSnap: fromDrag });
    state.displayedLastMove = { from: fromSq, to: toSq };
    updateSquareHighlights();
    playSound(isCapture ? "capture" : "move");

    try {
      const res = await api("/api/analyze/universe_move", "POST", {
        fen: curStep.fen,
        uci,
        lang: state.lang,
      });

      // Truncate any future branch beyond current idx and append player's custom exploration move!
      state.universe.steps = state.universe.steps.slice(0, state.universe.idx + 1);
      state.universe.steps.push({
        fen: res.fen,
        san: res.san,
        uci: res.uci,
        from: res.from,
        to: res.to,
        turn: res.turn,
        legal_moves: res.legal_moves,
        eval_badge: res.eval.badge,
        win_percent: res.eval.win_percent,
        eval_text: res.eval.eval_text,
        best_move_uci: res.eval.best_move_uci,
        comment: res.comment,
      });
      state.universe.idx = state.universe.steps.length - 1;
      syncPiecesToFen(res.fen, { instant: true });
      state.busy = false;
      renderUniverseState({ skipPieceSync: true });
    } catch (e) {
      console.error(e);
      syncPiecesToFen(curStep.fen, { instant: true });
      state.busy = false;
      renderUniverseState({ skipPieceSync: true });
    }
  }

  async function exitParallelUniverse() {
    if (!state.universe) return;
    const backPly = state.universe.originPly;
    state.universe = null;
    state.selectedSq = null;
    state.analyzerPly = backPly;
    playSound("move");
    renderAnalyzerBoardStep();
  }

  function renderUniverseState({ skipPieceSync = false } = {}) {
    const u = state.universe;
    if (!u) return;
    const cur = u.steps[u.idx];
    if (!skipPieceSync) syncPiecesToFen(cur.fen, { instant: true });
    state.displayedLastMove = cur.from && cur.to ? { from: cur.from, to: cur.to } : null;
    updateSquareHighlights();
    renderArrows();
    renderNavControls();
    renderModeBanner();

    const winPct = cur.win_percent ?? u.endWinPct;
    const evText = cur.eval_text || u.endEvalText;
    const evBadge = cur.eval_badge || u.endBadge;
    renderEvalBarValues(winPct, evText);
    applyBwPill(document.getElementById("botEvalPill"), evBadge);

    renderCoachVisual({
      mood: "brilliant",
      headline: `🌌 ${u.bestSan} (${u.idx}/${u.steps.length - 1})`,
      message: cur.comment || u.reason,
      tip: (u.reasons || []).slice(0, 2).join(" "),
      cls: { badge: "★", color: "#81b64c" },
      evalBadge: evBadge,
      showReviewActions: true,
      inUniverse: true,
    });
  }

  function renderAnalyzerCriticalList() {
    const rep = state.analyzerReport;
    const box = document.getElementById("anCriticalList");
    if (!rep || !rep.critical_moments.length) {
      box.innerHTML = `<div style="font-size:12px; color:var(--text-muted);">Серьёзных ошибок и резких переломов не найдено — очень ровная партия!</div>`;
      return;
    }
    box.innerHTML = "";
    rep.critical_moments.forEach((cm) => {
      const div = document.createElement("div");
      div.className = "critical-item" + (state.analyzerPly === cm.ply ? " active" : "");
      const sideDot = cm.side === "white" ? "⬜" : "⬛";
      div.innerHTML = `
        <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:3px;">
          <strong style="font-size:12.5px;">${sideDot} ${cm.move_number}. ${cm.san}</strong>
          <span class="cls-dot" style="background:${cm.classification.color}">${cm.classification.badge} ${cm.classification.label}</span>
        </div>
        <div style="font-size:11.5px; color:var(--text-muted);">${formatRichText(cm.comment)}</div>
      `;
      div.onclick = () => jumpToPly(cm.ply);
      box.appendChild(div);
    });
  }

  function renderAnalyzerBoardStep() {
    const rep = state.analyzerReport;
    if (!rep) return;
    const step = rep.timeline[state.analyzerPly];
    if (!step) return;

    syncPiecesToFen(step.fen, { instant: true });
    state.displayedLastMove = step.from && step.to ? { from: step.from, to: step.to } : null;
    updateSquareHighlights();
    renderArrows();
    renderMoveBadge(step.to, step.classification);
    renderNavControls();
    renderModeBanner();

    renderEvalBarValues(step.eval.win_percent, step.eval.eval_text);
    const bw = evalToBwBadge(step.eval);
    applyBwPill(document.getElementById("botEvalPill"), bw);
    applyBwPill(document.getElementById("anStepEvalPill"), bw);

    const sideTxt = step.side === "white" ? t("white") : step.side === "black" ? t("black") : "";
    document.getElementById("anStepHeader").textContent =
      step.ply === 0 ? "0" : `${step.move_number}. ${step.san} (${sideTxt})`;
    document.getElementById("anStepComment").innerHTML = formatRichText(step.comment);

    // Update Chess.com-style Coach Speech Bubble with Persona + "Show Best Line (Parallel Universe)" button!
    const clsKey = step.classification?.key;
    const mood = (clsKey === "blunder" || clsKey === "mistake" || clsKey === "miss")
      ? "alert"
      : (clsKey === "brilliant" || clsKey === "great")
      ? "brilliant"
      : "happy";

    renderCoachVisual({
      mood,
      headline: step.ply === 0 ? (rep.title || "Review") : `${step.classification?.label || step.san}`,
      message: step.comment,
      tip: step.best_move_before_san && step.cp_loss >= 45
        ? `★ ${step.best_move_before_san} — ${t("showUniverseBtn")}`
        : "⌨️ ← →",
      cls: step.classification,
      evalBadge: bw,
      showReviewActions: true,
      inUniverse: false,
    });

    renderSvgEvalGraph(
      document.getElementById("anGraphSvg"),
      rep.timeline.map((tStep) => ({ ply: tStep.ply, win_percent: tStep.eval.win_percent })),
      state.analyzerPly
    );
    renderAnalyzerCriticalList();
  }

  // ---------- 8. Render All Live Panels ----------
  function renderAll({ skipPieceSync = false, animatePiecePositions = false } = {}) {
    const g = state.game;
    if (!g) return;

    if (!skipPieceSync) {
      syncPiecesToFen(g.fen, { instant: !animatePiecePositions });
    }
    updateSquareHighlights();
    renderArrows();
    renderNavControls();
    renderModeBanner();
    renderRollbackCard();

    const lastPlayerMove = [...(g.moves || [])].reverse().find((m) => m.by_player && m.classification);
    if (lastPlayerMove && g.moves.length - lastPlayerMove.ply <= 1 && !state.activeRollback) {
      renderMoveBadge(lastPlayerMove.to, lastPlayerMove.classification);
    } else {
      document.getElementById("badgeLayer").innerHTML = "";
    }

    renderEvalBarValues(g.engine?.win_percent ?? 50, g.engine?.eval_text || "0.0");
    renderBotHud();
    renderPlayerBars();
    renderCoachApple();
    renderThreatRadar();
    renderEngineLines();
    renderAdvantageGraph();
    renderMoveList();
    renderCurrentOpening();
    renderSkills(g.skills);

    document.getElementById("engineNameBadge").textContent = g.engine?.engine_name || "Stockfish 19 NNUE";
    if (g.status.over) {
      document.getElementById("statusMini").textContent = `${g.status.reason} (${g.status.result})`;
    } else {
      document.getElementById("statusMini").textContent = g.turn === g.player_color ? "Твой ход" : "Ход бота...";
    }
  }

  function renderBotHud() {
    const g = state.game;
    if (!g) return;

    // 1. Inline ELO dropdown sync (500-2500)
    const sel = document.getElementById("inlineEloSelect");
    const closestOpt = [...sel.options].reduce((best, opt) =>
      Math.abs(parseInt(opt.value, 10) - g.bot_elo) < Math.abs(parseInt(best.value, 10) - g.bot_elo) ? opt : best
    );
    if (closestOpt) sel.value = closestOpt.value;

    // 2. Blunder Risk % right next to Bot
    const risk = g.applenet?.combined_risk_pct ?? Math.round(g.applenet?.blunder_risk_pct ?? 20);
    const riskPill = document.getElementById("botRiskHud");
    document.getElementById("botRiskVal").textContent = `${risk}%`;
    riskPill.classList.remove("risk-low", "risk-med", "risk-high");
    riskPill.classList.add(risk >= 60 ? "risk-high" : risk >= 35 ? "risk-med" : "risk-low");

    // 3. Pure Black/White +number Advantage Pill right next to Bot
    const badge = g.engine?.badge || evalToBwBadge(g.engine);
    applyBwPill(document.getElementById("botEvalPill"), badge);
  }

  // ---------- Interactive 10-Step Future Mini-Board Simulator ----------
  function stopFutureAutoPlay() {
    if (state.futurePlayTimer) {
      clearInterval(state.futurePlayTimer);
      state.futurePlayTimer = null;
    }
    const playBtn = document.getElementById("miniPlayBtn");
    if (playBtn) playBtn.textContent = "▶ Пуск";
  }

  function getActiveFutureBranch() {
    const rb = state.activeRollback;
    if (!rb) return null;
    return state.futureBranchMode === "best" && rb.best_branch ? rb.best_branch : rb.blunder_branch;
  }

  function getVisibleFutureCount(branch) {
    if (!branch || !branch.steps) return 0;
    return state.futureExpanded10 ? branch.steps.length : Math.min(4, branch.steps.length);
  }

  function renderMiniBoard(fen, fromSq, toSq, isGoodMode) {
    const grid = document.getElementById("miniBoardGrid");
    const svg = document.getElementById("miniArrowOverlay");
    const pieces = parseFenBoard(fen);
    const flipped = state.game?.player_color === "black";

    grid.innerHTML = "";
    for (let row = 0; row < 8; row++) {
      for (let col = 0; col < 8; col++) {
        const fileIdx = flipped ? 7 - col : col;
        const rankNum = flipped ? row + 1 : 8 - row;
        const sq = FILES[fileIdx] + rankNum;
        const isLight = (fileIdx + rankNum) % 2 === 1;

        const sqEl = document.createElement("div");
        sqEl.className = "mini-sq " + (isLight ? "light" : "dark");
        if (sq === fromSq || sq === toSq) {
          sqEl.classList.add(isGoodMode ? "hl-good" : "hl-bad");
        }
        if (pieces[sq]) {
          sqEl.innerHTML = window.CHESS_PIECES[pieces[sq]];
        }
        grid.appendChild(sqEl);
      }
    }

    // Crisp arrow on mini-board showing the exact move of this step
    if (fromSq && toSq) {
      const center = (s) => {
        const f = FILES.indexOf(s[0]);
        const r = parseInt(s[1], 10) - 1;
        const c = flipped ? 7 - f : f;
        const rw = flipped ? r : 7 - r;
        return { x: c * 100 + 50, y: rw * 100 + 50 };
      };
      const p1 = center(fromSq);
      const p2 = center(toSq);
      const dx = p2.x - p1.x;
      const dy = p2.y - p1.y;
      const dist = Math.hypot(dx, dy) || 1;
      const color = isGoodMode ? "#81b64c" : "#ef4444";
      svg.innerHTML = `
        <defs>
          <marker id="mini-ah" markerWidth="4.2" markerHeight="4.2" refX="2.7" refY="2.1" orient="auto">
            <polygon points="0 0, 4.2 2.1, 0 4.2" fill="${color}" />
          </marker>
        </defs>
        <line x1="${p1.x + (dx / dist) * 14}" y1="${p1.y + (dy / dist) * 14}"
              x2="${p2.x - (dx / dist) * 24}" y2="${p2.y - (dy / dist) * 24}"
              stroke="${color}" stroke-opacity="0.92" stroke-width="18" stroke-linecap="round"
              marker-end="url(#mini-ah)" />
      `;
    } else {
      svg.innerHTML = "";
    }
  }

  function renderRollbackCard() {
    const card = document.getElementById("rollbackCard");
    const rb = state.activeRollback;
    if (!rb) {
      stopFutureAutoPlay();
      card.style.display = "none";
      return;
    }

    const branch = getActiveFutureBranch();
    if (!branch || !branch.steps || !branch.steps.length) {
      card.style.display = "none";
      return;
    }

    card.style.display = "block";
    const isGood = state.futureBranchMode === "best";
    const visibleCount = getVisibleFutureCount(branch);
    state.futureStepIdx = Math.max(0, Math.min(visibleCount - 1, state.futureStepIdx));
    const step = branch.steps[state.futureStepIdx];

    // Update branch tab labels & styles
    const btnBad = document.getElementById("btnBranchBlunder");
    const btnGood = document.getElementById("btnBranchBest");
    btnBad.textContent = `❌ ${rb.played_san}`;
    btnGood.textContent = rb.best_san ? `✅ ${rb.best_san}` : "✅ Лучший";
    btnBad.className = "branch-tab" + (!isGood ? " active-bad" : "");
    btnGood.className = "branch-tab" + (isGood ? " active-good" : "");
    btnGood.style.display = rb.best_branch ? "inline-flex" : "none";

    // Render mini-board for this exact future step!
    renderMiniBoard(step.fen, step.from, step.to, isGood);

    // Step counter & move name
    document.getElementById("miniStepLbl").textContent = `${state.futureStepIdx + 1} / ${visibleCount}`;
    const whoTxt = step.by_player ? t("you") : t("botName");
    document.getElementById("miniCurMove").textContent = `${t("stepWord")} ${step.step}: ${step.san} (${whoTxt})`;
    applyBwPill(document.getElementById("miniEndEvalPill"), branch.end_badge);

    // Per-side losses UP TO THIS STEP (so watching steps 1..10 dynamically reveals every capture!)
    const fmtLost = (arr, pts) => {
      if (!arr || !arr.length) return "0";
      const icons = arr.map((x) => PIECE_UNICODE[x.symbol] || x.symbol).join("");
      return `${icons} (-${pts})`;
    };
    document.getElementById("miniPlayerLost").textContent = fmtLost(step.player_lost, step.player_lost_pts);
    document.getElementById("miniEnemyLost").textContent = fmtLost(step.enemy_lost, step.enemy_lost_pts);

    const netEl = document.getElementById("miniNetMat");
    const net = step.net_material_for_player;
    if (net < 0) {
      netEl.textContent = t("futureNetNeg", { n: net });
      netEl.style.color = "#ff7b73";
    } else if (net > 0) {
      netEl.textContent = t("futureNetPos", { n: net });
      netEl.style.color = "#9de05c";
    } else {
      netEl.textContent = t("futureNetEq");
      netEl.style.color = "#f5b935";
    }

    // Clear positional explanation ("Почему их позиция лучше / Почему этот ход лучше")
    document.getElementById("miniWhyTitle").textContent = isGood
      ? t("futureWhyGood", { san: rb.best_san })
      : t("futureWhyBad", { san: rb.played_san });
    document.getElementById("miniReasonsList").innerHTML = (branch.reasons || [])
      .map((r) => `<li>${formatRichText(r)}</li>`)
      .join("");

    // Clickable future step pills (1..4 or 1..10)
    const strip = document.getElementById("miniStepsStrip");
    strip.innerHTML = "";
    for (let i = 0; i < visibleCount; i++) {
      const s = branch.steps[i];
      const pill = document.createElement("button");
      pill.className =
        "step-pill" +
        (i === state.futureStepIdx ? " active" + (isGood ? " good-mode" : "") : "");
      pill.textContent = `${s.step}.${s.san}`;
      pill.onclick = () => {
        stopFutureAutoPlay();
        state.futureStepIdx = i;
        renderRollbackCard();
      };
      strip.appendChild(pill);
    }

    // Expand up to 10 steps toggle button
    const expBtn = document.getElementById("btnExpand10");
    if (branch.steps.length <= 4) {
      expBtn.style.display = "none";
    } else {
      expBtn.style.display = "inline-flex";
      expBtn.textContent = state.futureExpanded10
        ? t("futureCollapse")
        : t("futureExpand", { n: branch.steps.length });
    }
  }

  function stepFutureMini(delta) {
    const branch = getActiveFutureBranch();
    if (!branch) return;
    const max = getVisibleFutureCount(branch);
    state.futureStepIdx = Math.max(0, Math.min(max - 1, state.futureStepIdx + delta));
    renderRollbackCard();
  }

  function toggleFutureAutoPlay() {
    if (state.futurePlayTimer) {
      stopFutureAutoPlay();
      return;
    }
    const branch = getActiveFutureBranch();
    if (!branch) return;
    // Automatically expand to all steps when user presses Play so they watch the full sequence!
    if (!state.futureExpanded10 && branch.steps.length > 4) {
      state.futureExpanded10 = true;
    }
    state.futureStepIdx = 0;
    renderRollbackCard();
    document.getElementById("miniPlayBtn").textContent = "⏸ Стоп";

    state.futurePlayTimer = setInterval(() => {
      const b = getActiveFutureBranch();
      if (!b) {
        stopFutureAutoPlay();
        return;
      }
      const max = getVisibleFutureCount(b);
      if (state.futureStepIdx + 1 >= max) {
        stopFutureAutoPlay();
        return;
      }
      state.futureStepIdx++;
      playSound("move");
      renderRollbackCard();
    }, 680);
  }

  // ---------- Chess.com File Upload (.pgn / .txt / .zip) & Username Import ----------
  async function handleChessComFile(file) {
    if (!file) return;
    const status = document.getElementById("analyzerStatus");
    status.textContent = `⏳ Читаю файл ${file.name}...`;
    try {
      const b64 = await new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => {
          const res = String(reader.result || "");
          resolve(res.includes(",") ? res.split(",")[1] : res);
        };
        reader.onerror = reject;
        reader.readAsDataURL(file);
      });

      const data = await api("/api/chesscom/upload", "POST", {
        filename: file.name,
        content_base64: b64,
      });
      state.importedGames = data.games || [];
      renderImportedGamesList(data.source, state.importedGames);
      status.textContent = `✅ Загружено партий: ${data.count}! Нажми «Разобрать» на любой из списка ниже.`;

      // If file has exactly 1 game, analyze it automatically right away!
      if (state.importedGames.length === 1) {
        await runAnalyzeImported(0);
      }
    } catch (e) {
      status.textContent = "⚠️ " + e.message;
    }
  }

  async function handleFetchChessComUser() {
    const input = document.getElementById("chesscomUsername");
    const username = input.value.trim();
    const status = document.getElementById("analyzerStatus");
    if (!username) {
      status.textContent = "⚠️ Введи свой ник на Chess.com.";
      return;
    }
    localStorage.setItem("apple_chess_cc_user", username);
    status.textContent = `⏳ Загружаю последние партии @${username} с Chess.com...`;
    try {
      const data = await api("/api/chesscom/fetch_user", "POST", { username });
      state.importedGames = data.games || [];
      renderImportedGamesList(data.source, state.importedGames);
      status.textContent = `✅ Найдено ${data.count} партий (@${username})! Выбери любую для разбора.`;
    } catch (e) {
      status.textContent = "⚠️ " + e.message;
    }
  }

  function renderImportedGamesList(sourceLabel, games) {
    const card = document.getElementById("importedGamesCard");
    const list = document.getElementById("importedGamesList");
    if (!games || !games.length) {
      card.style.display = "none";
      return;
    }
    card.style.display = "block";
    document.getElementById("importedGamesTitle").textContent = `📂 ${sourceLabel}`;
    document.getElementById("importedGamesCount").textContent = `${games.length} шт.`;

    list.innerHTML = "";
    games.forEach((gm) => {
      const row = document.createElement("div");
      row.className = "imported-game-row";
      const wElo = gm.white_elo ? ` (${gm.white_elo})` : "";
      const bElo = gm.black_elo ? ` (${gm.black_elo})` : "";
      row.innerHTML = `
        <div style="min-width:0;">
          <div style="font-size:12px; font-weight:800; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">
            ⬜ ${gm.white}${wElo} — ⬛ ${gm.black}${bElo}
          </div>
          <div style="font-size:11px; color:var(--text-muted);">
            <strong style="color:var(--accent-gold);">${gm.result}</strong> • ${gm.opening} • ${Math.ceil(gm.plies / 2)} ходов ${gm.date ? "• " + gm.date : ""}
          </div>
        </div>
        <button class="btn btn-primary btn-sm" style="padding:4px 9px; font-size:11px; flex-shrink:0;">🔬 Разобрать</button>
      `;
      row.querySelector("button").onclick = () => runAnalyzeImported(gm.index);
      list.appendChild(row);
    });
  }

  async function runAnalyzeImported(index) {
    const status = document.getElementById("analyzerStatus");
    status.textContent = "⏳ Stockfish 19 NNUE разбирает партию с Chess.com...";
    try {
      const rep = await api(`/api/analyze/imported/${index}`, "POST");
      openAnalyzerReport(rep);
      status.textContent = `✅ Партия разобрана (${rep.total_plies} полуходов)! Жми ← → для просмотра.`;
    } catch (e) {
      status.textContent = "⚠️ " + e.message;
    }
  }

  function renderModeBanner() {
    const banner = document.getElementById("modeBanner");
    const title = document.getElementById("modeBannerTitle");
    const sub = document.getElementById("modeBannerSub");
    const btn = document.getElementById("btnExitBanner");

    if (state.universe) {
      banner.classList.add("visible");
      title.textContent = t("universeBannerTitle", { san: state.universe.bestSan });
      sub.textContent = t("universeBannerSub", { cur: state.universe.idx, max: state.universe.steps.length - 1 });
      btn.textContent = t("exitUniverseBtn");
      btn.onclick = exitParallelUniverse;
      return;
    }

    if (state.analyzerReport) {
      banner.classList.add("visible");
      title.textContent = `🔬 ${state.analyzerReport.title}`;
      sub.textContent = `${state.analyzerPly} / ${state.analyzerReport.total_plies} • ← →`;
      btn.textContent = t("backToGame");
      btn.onclick = exitAnalyzer;
      return;
    }

    if (!isLiveInteractive() && state.game) {
      banner.classList.add("visible");
      title.textContent = `🔍 Просмотр истории партии`;
      sub.textContent = `Ход ${state.viewPly} из ${state.game.moves.length} • Нажми → или End чтобы вернуться к игре`;
      btn.textContent = "▶ Вернуться к игре";
      btn.onclick = () => jumpToPly(state.game.moves.length);
      return;
    }

    if (state.game?.mode === "opening_drill" && state.game.drill) {
      const d = state.game.drill;
      banner.classList.add("visible");
      title.textContent = `📖 Тренировка дебюта: ${d.name} (${d.eco})`;
      sub.textContent = d.completed
        ? `🎉 Линия освоена! Ошибок: ${d.mistakes}`
        : `Шаг ${d.current_ply + 1} из ${d.total_plies} • Ошибок: ${d.mistakes}`;
      btn.textContent = "Выйти в обычную игру";
      btn.onclick = () => startNewGame();
      return;
    }

    banner.classList.remove("visible");
  }

  function renderEvalBarValues(winPct, evalText) {
    const wrap = document.getElementById("evalBarWrap");
    const fill = document.getElementById("evalFillWhite");
    const topLbl = document.getElementById("evalLabelTop");
    const botLbl = document.getElementById("evalLabelBottom");

    wrap.classList.toggle("flipped", state.flipped);
    fill.style.height = `${winPct}%`;

    const whiteAhead = winPct >= 50;
    if (!state.flipped) {
      topLbl.style.color = "#f3f1ed";
      botLbl.style.color = "#1e1c1a";
      botLbl.textContent = whiteAhead ? evalText : "";
      topLbl.textContent = whiteAhead ? "" : evalText;
    } else {
      topLbl.style.color = "#1e1c1a";
      botLbl.style.color = "#f3f1ed";
      topLbl.textContent = whiteAhead ? evalText : "";
      botLbl.textContent = whiteAhead ? "" : evalText;
    }
  }

  function renderPlayerBars() {
    const g = state.game;
    const mat = g.material || { diff_white: 0, captured_by_white: [], captured_by_black: [] };
    const botSide = g.player_color === "white" ? "black" : "white";

    const fmtCap = (arr, diff) => {
      const icons = arr.map((p) => PIECE_UNICODE[p] || "").join("");
      return icons + (diff > 0 ? `<span class="mat-diff">+${diff}</span>` : "");
    };
    const whiteHtml = fmtCap(mat.captured_by_white, mat.diff_white);
    const blackHtml = fmtCap(mat.captured_by_black, -mat.diff_white);

    document.getElementById("topName").textContent = g.mode === "opening_drill" ? t("sparringBot") : t("botName");
    document.getElementById("topCaptured").innerHTML = botSide === "white" ? whiteHtml : blackHtml;
    document.getElementById("bottomName").textContent = t("you");
    document.getElementById("bottomElo").textContent = g.player_color === "white" ? `(${t("white")})` : `(${t("black")})`;
    document.getElementById("bottomCaptured").innerHTML = g.player_color === "white" ? whiteHtml : blackHtml;

    document.getElementById("accuracyBadge").textContent =
      g.accuracy !== null && g.accuracy !== undefined ? `${t("accuracy")}: ${g.accuracy}%` : `${t("accuracy")}: —`;
  }

  function renderCoachApple() {
    const g = state.game;
    const c = g.coach || {};
    const lastPlayer = [...(g.moves || [])].reverse().find((m) => m.by_player && m.classification);
    const activeCls = state.activeRollback
      ? state.activeRollback.classification
      : (lastPlayer && g.moves.length - lastPlayer.ply <= 1 ? lastPlayer.classification : null);

    renderCoachVisual({
      mood: c.mood || "happy",
      headline: c.headline || "",
      message: c.message || "",
      tip: c.tip || "",
      cls: activeCls,
      evalBadge: g.engine?.badge || evalToBwBadge(g.engine),
      showReviewActions: false,
      inUniverse: false,
    });
  }

  function renderThreatRadar() {
    const tRadar = state.game.threats || { danger_level: "safe", dangers: [] };
    const pill = document.getElementById("dangerPill");
    const list = document.getElementById("dangerList");

    const map = {
      safe: [t("radarSafe"), "danger-safe"],
      medium: [t("radarMed"), "danger-medium"],
      high: [t("radarHigh"), "danger-high"],
      critical: [t("radarCrit"), "danger-critical"],
    };
    const [lbl, cls] = map[tRadar.danger_level] || map.safe;
    pill.textContent = lbl;
    pill.className = "danger-pill " + cls;

    if (!tRadar.dangers || tRadar.dangers.length === 0) {
      list.innerHTML = `<div style="font-size:12px; color:var(--text-muted);">${t("radarNone")}</div>`;
      return;
    }

    list.innerHTML = tRadar.dangers
      .map(
        (d) => `
      <div class="danger-item">
        <div class="danger-item-title">⚠️ ${d.title}</div>
        <div class="danger-item-desc">${d.detail}</div>
      </div>`
      )
      .join("");
  }

  function renderEngineLines() {
    const eng = state.game.engine || {};
    const lines = eng.lines || [];
    document.getElementById("engineDepthText").textContent = eng.depth ? `Глубина ${eng.depth}` : "Готово";

    const box = document.getElementById("engineLines");
    if (!lines.length) {
      box.innerHTML = `<div style="font-size:12px; color:var(--text-muted);">Партия завершена.</div>`;
      return;
    }

    box.innerHTML = "";
    lines.forEach((line, idx) => {
      const row = document.createElement("div");
      row.className = "engine-line";
      const bw = evalToBwBadge(line);
      row.innerHTML = `
        <span class="eval-chip ${bw.leader === "black" ? "black-adv" : "white-adv"}">${bw.text}</span>
        <span class="pv-text">${idx === 0 ? "★ " : ""}${(line.pv_san || []).join(" ")}</span>
      `;
      row.addEventListener("mouseenter", () => {
        if (line.uci) {
          state.previewArrow = { from: line.uci.slice(0, 2), to: line.uci.slice(2, 4) };
          renderArrows();
        }
      });
      row.addEventListener("mouseleave", () => {
        state.previewArrow = null;
        renderArrows();
      });
      box.appendChild(row);
    });
  }

  function renderSvgEvalGraph(svg, hist, activePly) {
    const w = 380, h = 76;
    if (!hist || hist.length < 2) {
      svg.innerHTML = `<line x1="0" y1="${h / 2}" x2="${w}" y2="${h / 2}" stroke="#444" stroke-dasharray="4 4"/>`;
      return;
    }

    const pts = hist.map((p, i) => {
      const x = (i / Math.max(1, hist.length - 1)) * w;
      const y = h - (Math.max(2, Math.min(98, p.win_percent)) / 100) * h;
      return [x, y];
    });
    const linePath = pts.map((p, i) => `${i === 0 ? "M" : "L"}${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(" ");
    const areaPath = `${linePath} L${w},${h} L0,${h} Z`;

    const curIdx = Math.max(0, Math.min(pts.length - 1, activePly ?? (pts.length - 1)));
    const [cx, cy] = pts[curIdx];

    svg.innerHTML = `
      <rect x="0" y="0" width="${w}" height="${h}" fill="#1b1917" />
      <path d="${areaPath}" fill="rgba(243, 241, 237, 0.85)" />
      <line x1="0" y1="${h / 2}" x2="${w}" y2="${h / 2}" stroke="#e04f47" stroke-opacity="0.55" stroke-width="1" stroke-dasharray="3 3" />
      <path d="${linePath}" fill="none" stroke="#81b64c" stroke-width="2" />
      <line x1="${cx.toFixed(1)}" y1="0" x2="${cx.toFixed(1)}" y2="${h}" stroke="#4c9be8" stroke-width="1.5" />
      <circle cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="4" fill="#4c9be8" stroke="#fff" stroke-width="1.5" />
    `;

    svg.onclick = (e) => {
      const rect = svg.getBoundingClientRect();
      const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
      const idx = Math.round(ratio * (hist.length - 1));
      jumpToPly(idx);
    };
  }

  function renderAdvantageGraph() {
    renderSvgEvalGraph(
      document.getElementById("evalGraphSvg"),
      state.game.eval_history || [],
      getCurrentPly()
    );
  }

  function renderMoveList() {
    const moves = state.game.moves || [];
    const curPly = getCurrentPly();
    document.getElementById("moveCountText").textContent = `${Math.ceil(moves.length / 2)} ходов`;
    const grid = document.getElementById("movesGrid");
    if (!moves.length) {
      grid.innerHTML = `<div style="grid-column:1/-1; font-size:12px; color:var(--text-muted);">Сделай первый ход — e2-e4 или d2-d4!</div>`;
      return;
    }

    grid.innerHTML = "";
    for (let i = 0; i < moves.length; i += 2) {
      const m1 = moves[i];
      const m2 = moves[i + 1];
      const numEl = document.createElement("div");
      numEl.className = "move-num";
      numEl.textContent = `${Math.floor(i / 2) + 1}.`;
      grid.appendChild(numEl);

      [m1, m2].forEach((m) => {
        if (!m) {
          grid.appendChild(document.createElement("div"));
          return;
        }
        const cell = document.createElement("div");
        const isViewing = !state.analyzerReport && m.ply === curPly;
        cell.className = "move-cell" + (isViewing ? " viewing" : m.ply === moves.length ? " latest" : "");
        const badge = m.classification
          ? `<span class="cls-dot" style="background:${m.classification.color}" title="${m.classification.label}">${m.classification.badge}</span>`
          : "";
        cell.innerHTML = `<span>${m.san}</span>${badge}`;
        cell.onclick = () => jumpToPly(m.ply);
        grid.appendChild(cell);
      });
    }
    if (isLiveInteractive()) grid.scrollTop = grid.scrollHeight;
  }

  function renderCurrentOpening() {
    const op = state.game.opening || {};
    document.getElementById("openingInlineBadge").textContent = op.name || "Дебют";
    document.getElementById("curEco").textContent = op.eco || "A00";
    document.getElementById("curOpeningName").textContent = op.name || "Начальная стадия";
    document.getElementById("curOpeningSummary").textContent = op.summary || "";
    document.getElementById("curOpeningIdeas").innerHTML = (op.key_ideas || []).map((i) => `<li>${i}</li>`).join("");
    document.getElementById("curOpeningTraps").innerHTML = (op.traps || []).map((t) => `<li>${t}</li>`).join("");
  }

  function renderSkills(skills) {
    if (!skills) return;
    document.getElementById("skillsContainer").innerHTML = Object.values(skills)
      .map(
        (s) => `
      <div class="skill-bar-row">
        <div class="skill-bar-head"><span>${s.label}</span><strong>${Math.round(s.score)} / 100</strong></div>
        <div class="skill-track"><div class="skill-fill" style="width:${Math.min(100, Math.max(5, s.score))}%"></div></div>
      </div>`
      )
      .join("");
  }

  // ---------- Openings & Neural Lab ----------
  async function loadOpenings() {
    try {
      const data = await api("/api/openings");
      state.openings = data.repertoire || [];
      state.mastery = data.mastery || {};
      renderOpeningsLibrary();
    } catch (_) {}
  }

  function renderOpeningsLibrary() {
    const box = document.getElementById("openingsLibrary");
    const filtered = state.openings.filter((op) =>
      state.openingFilter === "all" ? true : op.side === state.openingFilter
    );
    box.innerHTML = "";
    filtered.forEach((op) => {
      const mast = state.mastery[op.id];
      const sideLabel = op.side === "white" ? "⬜ За белых" : "⬛ За чёрных";
      const masteredBadge = mast && mast.completions > 0
        ? `<span class="engine-pill">✓ Пройден (${mast.completions}x)</span>`
        : `<span style="font-size:11px; color:var(--text-muted);">${op.difficulty}</span>`;

      const card = document.createElement("div");
      card.className = "opening-card";
      card.innerHTML = `
        <div class="opening-card-head">
          <div>
            <div class="opening-name">${op.name}</div>
            <div style="font-size:11px; color:var(--text-muted); margin-top:2px;">${sideLabel} • <span class="eco-tag">${op.eco}</span></div>
          </div>
          ${masteredBadge}
        </div>
        <div class="opening-moves-preview">${op.moves_san.slice(0, 8).join(" ")}</div>
        <div class="opening-desc">${op.summary}</div>
        <button class="btn btn-primary btn-sm" style="width:100%; justify-content:center;">🍎 Тренировать дебют</button>
      `;
      card.querySelector("button").addEventListener("click", () => startOpeningDrill(op.id, op.side));
      box.appendChild(card);
    });
  }

  async function startOpeningDrill(openingId, side) {
    exitAnalyzer();
    state.busy = true;
    try {
      const res = await api("/api/game/new", "POST", {
        player_color: side,
        bot_elo: state.selectedElo,
        mode: "opening_drill",
        opening_id: openingId,
        auto_rollback: state.autoRollback,
      });
      state.game = res;
      state.viewPly = null;
      state.activeRollback = null;
      state.flipped = side === "black";
      state.displayedLastMove = res.last_move;
      syncGridOrientation();
      state.busy = false;
      renderAll();
      switchTab("coach");
    } finally {
      state.busy = false;
    }
  }

  async function refreshNeuralStatus() {
    try {
      const data = await api("/api/neural/status");
      const nn = data.applenet;
      document.getElementById("nnParamsBadge").textContent = `${(nn.parameters / 1000).toFixed(1)}K весов`;
      document.getElementById("nnEpochs").textContent = nn.total_epochs;
      document.getElementById("nnLoss").textContent = nn.last_loss !== null ? nn.last_loss.toFixed(4) : "—";
      document.getElementById("nnDatasetTotal").textContent = nn.dataset.total;
      document.getElementById("nnUserSamples").textContent = nn.dataset.user_samples;
      renderLossChart(nn.loss_history || []);
      renderSkills(data.skills);
      renderGamesHistory(data.games || []);
    } catch (_) {}
  }

  function renderLossChart(history) {
    const svg = document.getElementById("nnLossSvg");
    const w = 380, h = 76;
    if (!history.length) {
      svg.innerHTML = `<text x="190" y="42" fill="#888" font-size="12" text-anchor="middle">Нажми «Обучить нейросеть»</text>`;
      return;
    }
    const maxV = Math.max(...history, 0.5);
    const minV = Math.min(...history, 0.05);
    const span = Math.max(0.05, maxV - minV);
    const pts = history.map((v, i) => [
      history.length === 1 ? w / 2 : 8 + (i / (history.length - 1)) * (w - 16),
      h - 10 - ((v - minV) / span) * (h - 20),
    ]);
    const d = pts.map((p, i) => `${i === 0 ? "M" : "L"}${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(" ");
    const area = `${d} L${pts[pts.length - 1][0].toFixed(1)},${h} L${pts[0][0].toFixed(1)},${h} Z`;
    svg.innerHTML = `
      <rect x="0" y="0" width="${w}" height="${h}" fill="#1b1917" />
      <path d="${area}" fill="rgba(224, 79, 71, 0.22)" />
      <path d="${d}" fill="none" stroke="#e04f47" stroke-width="2.2" />
      <text x="${w - 8}" y="${h - 6}" fill="#81b64c" font-size="10" text-anchor="end">Loss: ${history[history.length - 1].toFixed(3)}</text>
    `;
  }

  function renderGamesHistory(games) {
    const box = document.getElementById("gamesHistoryList");
    if (!games.length) {
      box.innerHTML = `<div style="font-size:12px; color:var(--text-muted);">Сыграй полную партию — она появится здесь!</div>`;
      return;
    }
    box.innerHTML = "";
    games.forEach((gm) => {
      const row = document.createElement("div");
      row.style.cssText = "display:flex; justify-content:space-between; align-items:center; padding:7px 8px; background:var(--bg-card); border-radius:7px; margin-bottom:5px; gap:8px;";
      row.innerHTML = `
        <div>
          <div style="font-weight:700; font-size:12px;">${gm.opening_name || "Партия"} <span style="color:var(--accent-gold);">(${gm.result})</span></div>
          <div style="font-size:11px; color:var(--text-muted);">Бот ${gm.bot_elo} ELO • Точность ${gm.accuracy}%</div>
        </div>
        <button class="btn btn-sm" style="padding:4px 8px; font-size:11px;">🔬 Анализ</button>
      `;
      row.querySelector("button").onclick = () => runAnalyzeSaved(gm.id);
      box.appendChild(row);
    });
  }

  async function runNeuralTraining() {
    const btn = document.getElementById("btnTrainNet");
    const log = document.getElementById("nnTrainLog");
    btn.disabled = true;
    btn.innerHTML = `<span class="spinner"></span> Обучаю AppleNet...`;
    try {
      const res = await api("/api/neural/train", "POST", { epochs: 12, new_distill_positions: 28 });
      log.textContent = `✅ Готово за ${res.duration_sec}с! Loss: ${res.start_loss} → ${res.end_loss} (${res.dataset_size} позиций)`;
      playSound("move");
      await refreshNeuralStatus();
    } catch (err) {
      log.textContent = "Ошибка: " + err.message;
    } finally {
      btn.disabled = false;
      btn.innerHTML = `⚡ Обучить нейросеть (Stockfish + мои партии)`;
    }
  }

  // ---------- Actions & Bindings ----------
  function switchTab(tabName) {
    document.querySelectorAll(".tab-btn").forEach((b) => b.classList.toggle("active", b.dataset.tab === tabName));
    document.querySelectorAll(".tab-panel").forEach((p) => p.classList.toggle("active", p.id === "tab-" + tabName));
    if (tabName === "neural") refreshNeuralStatus();
    if (tabName === "openings") loadOpenings();
  }

  function applyFreshGame(res, color) {
    state.game = res;
    state.viewPly = null;
    state.activeRollback = null;
    state.hintArrow = null;
    state.selectedSq = null;
    state.userArrows = [];
    state.flipped = color === "black";
    state.displayedLastMove = res.last_move;
    state.checkSvgKey = null;
    syncGridOrientation();
    forceRebuildPieces(res.fen);
  }

  function newGamePayload(color, elo) {
    return {
      player_color: color,
      bot_elo: elo,
      mode: "play",
      auto_rollback: state.autoRollback,
      lang: state.lang,
    };
  }

  async function runMateSequence(finalRes) {
    if (state.fxRunning) return;
    const winner = finalRes.status.winner === "white" ? "w" : "b";
    const color = finalRes.player_color || state.selectedColor;
    const elo = finalRes.bot_elo || state.selectedElo;
    const playerWon = (color === "white" ? "w" : "b") === winner;
    state.fxRunning = true;
    state.busy = true;
    try {
      // let the mating line glow for a moment before the snap
      await sleep(850);
      state.checkSvgKey = null;
      updateSquareHighlights();
      renderArrows();
      document.getElementById("badgeLayer").innerHTML = "";
      const winTxt = { ru: "🌸 МАТ! Победа!", en: "🌸 CHECKMATE! You win!", he: "🌸 מט! ניצחון!" };
      const loseTxt = { ru: "🫰 МАТ…", en: "🫰 CHECKMATE…", he: "🫰 מט…" };
      showFxBanner((playerWon ? winTxt : loseTxt)[state.lang] || (playerWon ? winTxt.ru : loseTxt.ru), playerWon);

      const req = api("/api/game/new", "POST", newGamePayload(color, elo));
      const targets = req.then((res) =>
        piecesFromFen(res.fen, color === "black", (code) => (code[0] === winner ? "bloom" : "fade"))
      );
      try {
        await window.ChessFX.mateSequence({
          dust: spritePieces((code) => code[0] !== winner),
          petals: spritePieces((code) => code[0] === winner),
          targets,
          duration: 3000,
        });
      } catch (e) {
        console.error("[fx] mate", e);
      }
      let res = null;
      try {
        res = await req;
      } catch (e) {
        console.error(e);
      }
      if (res) applyFreshGame(res, color);
      else forceRebuildPieces(finalRes.fen);
    } finally {
      window.ChessFX.release();
      state.fxRunning = false;
      state.busy = false;
      if (state.game) renderAll({ skipPieceSync: true });
      refreshNeuralStatus();
    }
  }

  async function startNewGame(color = state.selectedColor, elo = state.selectedElo, { fx = true } = {}) {
    if (state.fxRunning) return;
    state.analyzerReport = null;
    document.getElementById("btnExitAnalyzer").style.display = "none";
    state.busy = true;
    state.hintArrow = null;
    state.selectedSq = null;
    state.userArrows = [];
    state.activeRollback = null;
    state.viewPly = null;

    const req = api("/api/game/new", "POST", newGamePayload(color, elo));

    if (!(fx && fxReady())) {
      try {
        const res = await req;
        applyFreshGame(res, color);
        state.busy = false;
        renderAll({ skipPieceSync: true });
      } finally {
        state.busy = false;
      }
      return;
    }

    // v2: every piece bursts into sakura petals and re-blooms on its new square
    state.fxRunning = true;
    state.checkSvgKey = null;
    updateSquareHighlights();
    renderArrows();
    document.getElementById("badgeLayer").innerHTML = "";
    renderRollbackCard();
    try {
      const targets = req.then((res) => piecesFromFen(res.fen, color === "black"));
      try {
        await window.ChessFX.sakuraReset({ petals: spritePieces(), targets });
      } catch (e) {
        console.error("[fx] reset", e);
      }
      try {
        applyFreshGame(await req, color);
      } catch (e) {
        console.error(e);
        if (state.game) forceRebuildPieces(state.game.fen);
      }
    } finally {
      window.ChessFX.release();
      state.fxRunning = false;
      state.busy = false;
      if (state.game) renderAll({ skipPieceSync: true });
    }
  }

  async function undoLastTurn() {
    if (state.busy || state.analyzerReport) return;
    state.busy = true;
    state.hintArrow = null;
    state.selectedSq = null;
    state.activeRollback = null;
    state.viewPly = null;
    document.getElementById("badgeLayer").innerHTML = "";
    renderArrows();

    try {
      const res = await api("/api/game/undo", "POST");
      const reverted = res.reverted_moves || [];
      for (const rm of reverted) {
        animatePieceMove(rm.from, rm.to);
        playSound("move");
        await sleep(170);
        syncPiecesToFen(rm.fen_after, { instant: true });
      }
      state.game = res;
      state.displayedLastMove = res.last_move;
      state.busy = false;
      renderAll({ skipPieceSync: true });
    } finally {
      state.busy = false;
    }
  }

  async function requestHint() {
    if (state.busy || !isLiveInteractive() || !state.game || state.game.status.over) return;
    document.getElementById("statusMini").textContent = "Яблоко ищет лучшую идею...";
    try {
      const res = await api("/api/game/hint", "POST");
      if (res && res.from && res.to) {
        state.hintArrow = { from: res.from, to: res.to };
        renderCoachVisual({
          mood: "happy",
          headline: `💡 ${res.san}`,
          message: res.explanation,
          tip: "",
          cls: { badge: "★", color: "#81b64c" },
          evalBadge: state.game?.engine?.badge || null,
          showReviewActions: false,
        });
        renderArrows();
        playSound("move");
      }
    } finally {
      document.getElementById("statusMini").textContent = "Твой ход";
    }
  }

  function syncEloEverywhere(val) {
    state.selectedElo = Math.max(500, Math.min(2500, parseInt(val, 10)));
    document.getElementById("eloSlider").value = state.selectedElo;
    document.getElementById("eloValueDisplay").textContent = `${state.selectedElo} ELO`;
    document.querySelectorAll(".elo-preset").forEach((b) =>
      b.classList.toggle("active", parseInt(b.dataset.elo, 10) === state.selectedElo)
    );
    const sel = document.getElementById("inlineEloSelect");
    const match = [...sel.options].find((o) => parseInt(o.value, 10) === state.selectedElo);
    if (match) sel.value = match.value;

    api("/api/game/settings", "POST", { bot_elo: state.selectedElo }).catch(() => {});
    if (state.game) state.game.bot_elo = state.selectedElo;
  }

  function bindEvents() {
    document.getElementById("langSelect").addEventListener("change", (e) => {
      changeLanguage(e.target.value);
    });

    document.getElementById("personaSelect").addEventListener("change", (e) => {
      state.persona = e.target.value;
      localStorage.setItem("apple_chess_persona", state.persona);
      if (state.universe) renderUniverseState({ skipPieceSync: true });
      else if (state.analyzerReport) renderAnalyzerBoardStep();
      else if (state.game) renderCoachApple();
    });

    document.getElementById("btnShowUniverse").addEventListener("click", enterParallelUniverse);
    document.getElementById("btnExitUniverse").addEventListener("click", exitParallelUniverse);
    document.getElementById("btnCoachNext").addEventListener("click", () => {
      jumpToPly(getCurrentPly() + 1);
    });

    document.querySelectorAll(".tab-btn").forEach((btn) =>
      btn.addEventListener("click", () => switchTab(btn.dataset.tab))
    );

    document.getElementById("btnHint").addEventListener("click", requestHint);
    document.getElementById("btnPhoneLink").addEventListener("click", async () => {
      try {
        const res = await api("/api/public_url");
        const url = res.public_url || window.location.origin;
        if (navigator.clipboard) {
          await navigator.clipboard.writeText(url).catch(() => {});
        }
        window.prompt("📱 Ссылка для iPhone (работает вне дома! Открой в Safari → Поделиться → На экран Домой):", url);
      } catch (_) {}
    });
    document.getElementById("btnUndo").addEventListener("click", undoLastTurn);
    document.getElementById("btnQuickNew").addEventListener("click", () => startNewGame());

    document.getElementById("btnFlip").addEventListener("click", () => {
      if (state.fxRunning) return;
      state.flipped = !state.flipped;
      syncGridOrientation();
      if (state.analyzerReport) renderAnalyzerBoardStep();
      else renderAll({ animatePiecePositions: true });
    });

    // Keyboard Arrow Navigation (← → ↑ ↓ Home End)
    window.addEventListener("keydown", (e) => {
      const tag = (e.target?.tagName || "").toLowerCase();
      if (tag === "textarea" || tag === "input" || tag === "select") return;

      if (e.key === "ArrowLeft") {
        e.preventDefault();
        jumpToPly(getCurrentPly() - 1);
      } else if (e.key === "ArrowRight") {
        e.preventDefault();
        jumpToPly(getCurrentPly() + 1);
      } else if (e.key === "ArrowUp" || e.key === "Home") {
        e.preventDefault();
        if (state.universe) exitParallelUniverse();
        else jumpToPly(0);
      } else if (e.key === "ArrowDown" || e.key === "End") {
        e.preventDefault();
        jumpToPly(getMaxPly());
      }
    });

    // Transport buttons
    document.getElementById("navFirst").addEventListener("click", () => jumpToPly(0));
    document.getElementById("navPrev").addEventListener("click", () => jumpToPly(getCurrentPly() - 1));
    document.getElementById("navNext").addEventListener("click", () => jumpToPly(getCurrentPly() + 1));
    document.getElementById("navLast").addEventListener("click", () => jumpToPly(getMaxPly()));

    // Inline ELO select next to Bot
    document.getElementById("inlineEloSelect").addEventListener("change", (e) => {
      syncEloEverywhere(e.target.value);
    });

    // Auto-rollback & overlay toggles
    document.getElementById("toggleAutoRollback").addEventListener("click", (e) => {
      state.autoRollback = !state.autoRollback;
      e.currentTarget.classList.toggle("active", state.autoRollback);
      api("/api/game/settings", "POST", { auto_rollback: state.autoRollback }).catch(() => {});
      if (state.game) renderCoachApple();
    });

    document.getElementById("toggleEngineArrow").addEventListener("click", (e) => {
      state.showEngineArrow = !state.showEngineArrow;
      e.currentTarget.classList.toggle("active", state.showEngineArrow);
      renderArrows();
    });

    document.getElementById("toggleThreatArrow").addEventListener("click", (e) => {
      state.showThreatArrow = !state.showThreatArrow;
      e.currentTarget.classList.toggle("active-red", state.showThreatArrow);
      updateSquareHighlights();
      renderArrows();
    });

    const fxChip = document.getElementById("toggleFx");
    if (fxChip) {
      fxChip.classList.toggle("active", fxReady());
      fxChip.addEventListener("click", () => {
        if (!window.ChessFX) return;
        window.ChessFX.enabled = !window.ChessFX.enabled;
        fxChip.classList.toggle("active", window.ChessFX.enabled);
        state.checkSvgKey = null;
        updateSquareHighlights();
      });
    }

    document.getElementById("toggleSound").addEventListener("click", (e) => {
      state.soundEnabled = !state.soundEnabled;
      e.currentTarget.classList.toggle("active", state.soundEnabled);
      e.currentTarget.textContent = state.soundEnabled ? t("soundOn") : t("soundOff");
    });

    // Game Analyzer & Chess.com Upload buttons
    document.getElementById("btnAnalyzeCurrent").addEventListener("click", runAnalyzeCurrent);
    document.getElementById("btnAnalyzePgn").addEventListener("click", runAnalyzePgn);
    document.getElementById("btnExitAnalyzer").addEventListener("click", exitAnalyzer);
    document.getElementById("btnFetchChessCom").addEventListener("click", handleFetchChessComUser);
    document.getElementById("chesscomUsername").addEventListener("keydown", (e) => {
      if (e.key === "Enter") handleFetchChessComUser();
    });

    const dropzone = document.getElementById("pgnDropzone");
    const fileInput = document.getElementById("pgnFileInput");
    dropzone.addEventListener("click", () => fileInput.click());
    fileInput.addEventListener("change", () => {
      if (fileInput.files && fileInput.files[0]) {
        handleChessComFile(fileInput.files[0]);
        fileInput.value = "";
      }
    });
    dropzone.addEventListener("dragover", (e) => {
      e.preventDefault();
      dropzone.classList.add("dragover");
    });
    dropzone.addEventListener("dragleave", () => dropzone.classList.remove("dragover"));
    dropzone.addEventListener("drop", (e) => {
      e.preventDefault();
      dropzone.classList.remove("dragover");
      if (e.dataTransfer.files && e.dataTransfer.files[0]) {
        handleChessComFile(e.dataTransfer.files[0]);
      }
    });

    // Future 10-step Mini-Board controls
    document.getElementById("btnBranchBlunder").addEventListener("click", () => {
      stopFutureAutoPlay();
      state.futureBranchMode = "blunder";
      const b = getActiveFutureBranch();
      state.futureStepIdx = b && b.steps.length >= 2 ? 1 : 0;
      renderRollbackCard();
    });
    document.getElementById("btnBranchBest").addEventListener("click", () => {
      stopFutureAutoPlay();
      state.futureBranchMode = "best";
      state.futureStepIdx = 0;
      renderRollbackCard();
    });
    document.getElementById("miniPrev").addEventListener("click", () => {
      stopFutureAutoPlay();
      stepFutureMini(-1);
    });
    document.getElementById("miniNext").addEventListener("click", () => {
      stopFutureAutoPlay();
      stepFutureMini(1);
    });
    document.getElementById("miniPlayBtn").addEventListener("click", toggleFutureAutoPlay);
    document.getElementById("btnExpand10").addEventListener("click", () => {
      state.futureExpanded10 = !state.futureExpanded10;
      renderRollbackCard();
    });

    // Openings & Neural
    document.querySelectorAll("[data-op-filter]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.openingFilter = btn.dataset.opFilter;
        document.querySelectorAll("[data-op-filter]").forEach((b) => b.classList.remove("btn-primary"));
        btn.classList.add("btn-primary");
        renderOpeningsLibrary();
      });
    });

    document.getElementById("btnTrainNet").addEventListener("click", runNeuralTraining);

    // Setup ELO presets & slider (500-2500)
    document.querySelectorAll(".elo-preset").forEach((btn) =>
      btn.addEventListener("click", () => syncEloEverywhere(btn.dataset.elo))
    );
    document.getElementById("eloSlider").addEventListener("input", (e) => syncEloEverywhere(e.target.value));

    document.getElementById("btnChooseWhite").addEventListener("click", () => {
      state.selectedColor = "white";
      document.getElementById("btnChooseWhite").classList.add("btn-primary");
      document.getElementById("btnChooseBlack").classList.remove("btn-primary");
    });
    document.getElementById("btnChooseBlack").addEventListener("click", () => {
      state.selectedColor = "black";
      document.getElementById("btnChooseBlack").classList.add("btn-primary");
      document.getElementById("btnChooseWhite").classList.remove("btn-primary");
    });
    document.getElementById("btnStartConfigured").addEventListener("click", () => {
      startNewGame(state.selectedColor, state.selectedElo);
      switchTab("coach");
    });

    document.querySelectorAll("[data-theme]").forEach((btn) => {
      btn.addEventListener("click", () => {
        document.body.classList.remove("theme-wood", "theme-midnight", "theme-orchard");
        if (btn.dataset.theme !== "classic") document.body.classList.add("theme-" + btn.dataset.theme);
      });
    });
  }

  async function init() {
    initBoardGrid();
    if (window.ChessFX) {
      window.ChessFX.init({
        originEl: document.getElementById("piecesLayer"),
        boardEl: document.getElementById("boardContainer"),
        soundOn: () => state.soundEnabled,
        getAudio: getAudioCtx,
      });
    }
    bindEvents();
    applyStaticTranslations();
    const savedUser = localStorage.getItem("apple_chess_cc_user");
    if (savedUser) document.getElementById("chesscomUsername").value = savedUser;
    await Promise.all([startNewGame("white", 1000), loadOpenings(), refreshNeuralStatus()]);
  }

  // v2 debug / demo hooks (console): ChessV2.mateDemo("white") , ChessV2.checkDemo()
  window.ChessV2 = {
    mateDemo(winner = "white") {
      if (!state.game || state.fxRunning) return;
      return runMateSequence({
        status: { over: true, winner },
        player_color: state.game.player_color,
        bot_elo: state.game.bot_elo,
      });
    },
    checkDemo(fen = "4k3/8/8/1B6/8/8/8/4K2R b - - 0 1") {
      if (!state.game) return;
      state.game = { ...state.game, fen };
      forceRebuildPieces(fen);
      updateSquareHighlights();
    },
  };

  document.addEventListener("DOMContentLoaded", init);
})();
