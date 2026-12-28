/*
 * Apple Chess Coach v2 — Special Effects Engine
 * Pure 2D canvas, 100% offline, no dependencies. Tuned for iPhone Safari.
 *
 *  - mateSequence(): loser's pieces are erased into red dust ("Thanos snap"),
 *    winner dissolves into sakura petals that fly home and bloom every piece back.
 *  - sakuraReset():  every piece turns into petals and re-blooms on its starting square.
 *  - capture / ripple / sparkle / crack / pillar / puff / pulse / shake: small move effects.
 *
 * All coordinates are board-relative CSS pixels (origin = top-left of the pieces layer),
 * so effects stay glued to the board even if the page scrolls mid-animation.
 */
(() => {
  "use strict";

  const TAU = Math.PI * 2;
  const rand = (a, b) => a + Math.random() * (b - a);
  const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
  const lerp = (a, b, t) => a + (b - a) * t;
  const easeOutCubic = (t) => 1 - Math.pow(1 - t, 3);
  const easeInOutCubic = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
  const easeOutBack = (t) => {
    const c1 = 1.70158;
    const c3 = c1 + 1;
    return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
  };

  const PIECE_CODES = ["wK", "wQ", "wR", "wB", "wN", "wP", "bK", "bQ", "bR", "bB", "bN", "bP"];
  // .piece-sprite has padding 0.7% of the board == 5.6% of one square on each side.
  const SPRITE_INSET = 0.056;
  const ALPHA_SOLID = 110;

  let canvas = null;
  let ctx = null;
  let dpr = 1;
  let originEl = null;
  let boardEl = null;
  let cfg = { soundOn: () => true, getAudio: () => null };
  const effects = new Set();
  let held = [];
  let rafId = 0;
  let enabled = localStorage.getItem("apple_chess_fx") !== "0";

  // ---------------------------------------------------------------------------
  // Canvas + render loop
  // ---------------------------------------------------------------------------
  function resizeCanvas() {
    if (!canvas) return;
    dpr = Math.min(2, window.devicePixelRatio || 1);
    const w = window.innerWidth;
    const h = window.innerHeight;
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    canvas.style.width = w + "px";
    canvas.style.height = h + "px";
  }

  function boardView() {
    const r = originEl.getBoundingClientRect();
    return { ox: r.left, oy: r.top, sq: r.width / 8 };
  }

  function resetTransform(view) {
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = "source-over";
    ctx.setTransform(dpr, 0, 0, dpr, dpr * view.ox, dpr * view.oy);
  }

  function frame(now) {
    rafId = 0;
    const view = boardView();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    resetTransform(view);

    for (const h of held) ctx.drawImage(h.img, h.x, h.y, h.s, h.s);

    for (const e of effects) {
      let alive = false;
      try {
        alive = e.update(now, view);
      } catch (err) {
        console.error("[fx]", err);
        alive = false;
      }
      resetTransform(view);
      if (!alive) {
        effects.delete(e);
        try {
          if (e.onEnd) e.onEnd();
        } catch (err) {
          console.error("[fx]", err);
        }
      }
    }

    if (effects.size || held.length) {
      rafId = requestAnimationFrame(frame);
    } else {
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, canvas.width, canvas.height);
    }
  }

  function kick() {
    if (!rafId && canvas) rafId = requestAnimationFrame(frame);
  }

  function addEffect(e) {
    effects.add(e);
    kick();
    return e;
  }

  // Simple timed effect helper: draw(k, e, view) where k = 0..1 progress
  function timed(duration, draw, onEnd) {
    const t0 = performance.now();
    return addEffect({
      update(now, view) {
        const e = now - t0;
        const k = clamp01(e / duration);
        draw(k, e, view);
        return e < duration;
      },
      onEnd,
    });
  }

  // ---------------------------------------------------------------------------
  // Piece sprite cache (rasterized from the same SVGs used by the DOM board)
  // ---------------------------------------------------------------------------
  let cache = null;

  function loadImage(src) {
    return new Promise((resolve, reject) => {
      const im = new Image();
      im.onload = () => resolve(im);
      im.onerror = reject;
      im.src = src;
    });
  }

  function ensureSprites(sqCss) {
    const px = Math.max(16, Math.round(sqCss * dpr));
    if (cache && cache.px === px) return cache.promise;
    const c = { px, imgs: {}, pink: {}, data: {}, solid: {}, ready: false };
    c.promise = (async () => {
      const inner = Math.round(px * (1 - 2 * SPRITE_INSET));
      const off = Math.round((px - inner) / 2);
      await Promise.all(
        PIECE_CODES.map(async (code) => {
          const raw = (window.CHESS_PIECES && window.CHESS_PIECES[code]) || "";
          const svg = raw.replace("<svg ", `<svg width="${inner}" height="${inner}" `);
          const img = await loadImage("data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg));

          const cv = document.createElement("canvas");
          cv.width = cv.height = px;
          const g = cv.getContext("2d");
          g.shadowColor = "rgba(0,0,0,0.28)";
          g.shadowBlur = 3 * dpr;
          g.shadowOffsetY = 2 * dpr;
          g.drawImage(img, off, off, inner, inner);
          c.imgs[code] = cv;

          const pk = document.createElement("canvas");
          pk.width = pk.height = px;
          const pg = pk.getContext("2d");
          pg.drawImage(img, off, off, inner, inner);
          pg.globalCompositeOperation = "source-in";
          const grad = pg.createLinearGradient(0, 0, 0, px);
          grad.addColorStop(0, "#fff3f8");
          grad.addColorStop(0.5, "#ffbcd6");
          grad.addColorStop(1, "#ff7fb2");
          pg.fillStyle = grad;
          pg.fillRect(0, 0, px, px);
          c.pink[code] = pk;

          let data = null;
          try {
            data = g.getImageData(0, 0, px, px).data;
          } catch (_) {
            data = null; // tainted canvas fallback (very old Safari)
          }
          c.data[code] = data;
          // Pre-collect a list of solid pixel coordinates for quick random sampling
          const solid = [];
          if (data) {
            const stride = Math.max(1, Math.round(px / 40));
            for (let y = 0; y < px; y += stride) {
              for (let x = 0; x < px; x += stride) {
                if (data[(y * px + x) * 4 + 3] > ALPHA_SOLID) solid.push(x, y);
              }
            }
          }
          c.solid[code] = solid;
        })
      );
      c.ready = true;
      return c;
    })();
    cache = c;
    return c.promise;
  }

  function spritesReady() {
    return Boolean(cache && cache.ready);
  }

  // Random point inside the opaque body of a piece, in board-relative px
  function randomPointOnPiece(p) {
    const c = cache;
    const solid = c && c.solid[p.code];
    if (solid && solid.length) {
      const i = (Math.random() * (solid.length / 2)) | 0;
      const k = p.s / c.px;
      return { x: p.x + solid[i * 2] * k, y: p.y + solid[i * 2 + 1] * k };
    }
    return { x: p.x + p.s * rand(0.3, 0.7), y: p.y + p.s * rand(0.25, 0.85) };
  }

  function pixelColor(p, x, y) {
    const c = cache;
    const data = c && c.data[p.code];
    if (!data) return p.code[0] === "w" ? [244, 242, 238] : [32, 32, 32];
    const k = c.px / p.s;
    const gx = Math.max(0, Math.min(c.px - 1, Math.round((x - p.x) * k)));
    const gy = Math.max(0, Math.min(c.px - 1, Math.round((y - p.y) * k)));
    const i = (gy * c.px + gx) * 4;
    return [data[i], data[i + 1], data[i + 2]];
  }

  // ---------------------------------------------------------------------------
  // Sakura petal sprites
  // ---------------------------------------------------------------------------
  let petalSprites = null;

  function buildPetals() {
    const variants = [
      ["#ffe1ec", "#ff8fb6"],
      ["#fff0f5", "#ffadc9"],
      ["#fff7fa", "#f6a3c5"],
      ["#ffc9db", "#ff6e9f"],
      ["#ffffff", "#ffc3d8"],
    ];
    petalSprites = variants.map(([tip, base]) => {
      const S = 64;
      const cv = document.createElement("canvas");
      cv.width = cv.height = S;
      const g = cv.getContext("2d");
      g.translate(S / 2, S / 2);
      g.scale((S / 2) * 0.94, (S / 2) * 0.94);
      g.beginPath();
      g.moveTo(0, 0.95);
      g.bezierCurveTo(0.72, 0.55, 0.8, -0.45, 0.25, -0.9);
      g.lineTo(0, -0.64);
      g.lineTo(-0.25, -0.9);
      g.bezierCurveTo(-0.8, -0.45, -0.72, 0.55, 0, 0.95);
      g.closePath();
      const gr = g.createLinearGradient(0, 0.95, 0, -0.9);
      gr.addColorStop(0, base);
      gr.addColorStop(1, tip);
      g.fillStyle = gr;
      g.fill();
      g.lineWidth = 0.035;
      g.strokeStyle = "rgba(255,255,255,0.6)";
      g.beginPath();
      g.moveTo(0, 0.82);
      g.quadraticCurveTo(0.06, 0.1, 0, -0.5);
      g.stroke();
      g.strokeStyle = "rgba(214,72,128,0.28)";
      g.lineWidth = 0.03;
      g.beginPath();
      g.moveTo(0, 0.95);
      g.bezierCurveTo(0.72, 0.55, 0.8, -0.45, 0.25, -0.9);
      g.stroke();
      return cv;
    });
  }

  function makePetal(x, y, sq) {
    return {
      x,
      y,
      vx: 0,
      vy: 0,
      rot: rand(0, TAU),
      vrot: rand(-4, 4),
      flip: rand(0, TAU),
      vflip: rand(3, 7.5),
      size: sq * rand(0.17, 0.27),
      sprite: petalSprites[(Math.random() * petalSprites.length) | 0],
      phase: rand(0, TAU),
      alpha: 0,
      state: "pending",
      spawnT: 0,
      target: null,
      flyT0: 0,
      flyDur: 0,
      fx0: 0,
      fy0: 0,
      cx: 0,
      cy: 0,
      tx: 0,
      ty: 0,
      endT: 0,
    };
  }

  function drawPetal(p, view) {
    const f = Math.cos(p.flip);
    const sx = Math.abs(f) < 0.16 ? (f < 0 ? -0.16 : 0.16) : f;
    const cr = Math.cos(p.rot);
    const sr = Math.sin(p.rot);
    ctx.setTransform(
      dpr * cr * sx,
      dpr * sr * sx,
      -dpr * sr,
      dpr * cr,
      dpr * (view.ox + p.x),
      dpr * (view.oy + p.y)
    );
    ctx.globalAlpha = p.alpha * (f < 0 ? 0.82 : 1);
    ctx.drawImage(p.sprite, -p.size / 2, -p.size / 2, p.size, p.size);
  }

  // ---------------------------------------------------------------------------
  // Audio (synthesized, no files)
  // ---------------------------------------------------------------------------
  let noiseBuf = null;

  function audio() {
    if (!cfg.soundOn || !cfg.soundOn()) return null;
    const a = cfg.getAudio ? cfg.getAudio() : null;
    if (!a) return null;
    if (a.state === "suspended") a.resume().catch(() => {});
    return a;
  }

  function getNoise(a) {
    if (noiseBuf && noiseBuf.sampleRate === a.sampleRate) return noiseBuf;
    const len = Math.floor(a.sampleRate * 2);
    noiseBuf = a.createBuffer(1, len, a.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    return noiseBuf;
  }

  function sndSnap() {
    const a = audio();
    if (!a) return;
    try {
      const now = a.currentTime;
      const src = a.createBufferSource();
      src.buffer = getNoise(a);
      const bp = a.createBiquadFilter();
      bp.type = "bandpass";
      bp.frequency.value = 2300;
      bp.Q.value = 1.4;
      const g = a.createGain();
      g.gain.setValueAtTime(0.0001, now);
      g.gain.exponentialRampToValueAtTime(0.55, now + 0.004);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.07);
      src.connect(bp).connect(g).connect(a.destination);
      src.start(now);
      src.stop(now + 0.09);
    } catch (_) {}
  }

  function sndDust(duration = 1.7) {
    const a = audio();
    if (!a) return;
    try {
      const now = a.currentTime;
      const src = a.createBufferSource();
      src.buffer = getNoise(a);
      src.loop = true;
      const lp = a.createBiquadFilter();
      lp.type = "lowpass";
      lp.frequency.setValueAtTime(500, now);
      lp.frequency.exponentialRampToValueAtTime(3200, now + duration * 0.35);
      lp.frequency.exponentialRampToValueAtTime(350, now + duration);
      const g = a.createGain();
      g.gain.setValueAtTime(0.0001, now);
      g.gain.exponentialRampToValueAtTime(0.16, now + duration * 0.25);
      g.gain.exponentialRampToValueAtTime(0.0001, now + duration);
      src.connect(lp).connect(g).connect(a.destination);
      src.start(now);
      src.stop(now + duration + 0.05);

      const o = a.createOscillator();
      const og = a.createGain();
      o.type = "sine";
      o.frequency.setValueAtTime(70, now);
      o.frequency.exponentialRampToValueAtTime(38, now + 0.5);
      og.gain.setValueAtTime(0.22, now);
      og.gain.exponentialRampToValueAtTime(0.0001, now + 0.55);
      o.connect(og).connect(a.destination);
      o.start(now);
      o.stop(now + 0.6);
    } catch (_) {}
  }

  // Hirajoshi (Japanese pentatonic) koto-like pluck
  const HIRAJOSHI = [0, 2, 3, 7, 8, 12, 14, 15, 19, 20];
  let pluckIdx = 0;
  let lastPluck = 0;
  function sndPluck(force = false) {
    const nowMs = performance.now();
    if (!force && nowMs - lastPluck < 70) return;
    lastPluck = nowMs;
    const a = audio();
    if (!a) return;
    try {
      const now = a.currentTime;
      const semi = HIRAJOSHI[pluckIdx++ % HIRAJOSHI.length];
      const f = 440 * Math.pow(2, semi / 12);
      const o1 = a.createOscillator();
      const o2 = a.createOscillator();
      const g = a.createGain();
      o1.type = "triangle";
      o2.type = "sine";
      o1.frequency.setValueAtTime(f * 1.012, now);
      o1.frequency.exponentialRampToValueAtTime(f, now + 0.05);
      o2.frequency.setValueAtTime(f * 2, now);
      g.gain.setValueAtTime(0.0001, now);
      g.gain.exponentialRampToValueAtTime(0.07, now + 0.006);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.7);
      o1.connect(g);
      o2.connect(g);
      g.connect(a.destination);
      o1.start(now);
      o2.start(now);
      o1.stop(now + 0.75);
      o2.stop(now + 0.75);
    } catch (_) {}
  }

  function sndShimmer() {
    const a = audio();
    if (!a) return;
    try {
      const now = a.currentTime;
      [0, 4, 7, 12].forEach((s, i) => {
        const o = a.createOscillator();
        const g = a.createGain();
        o.type = "sine";
        o.frequency.value = 880 * Math.pow(2, s / 12);
        const t = now + i * 0.05;
        g.gain.setValueAtTime(0.0001, t);
        g.gain.exponentialRampToValueAtTime(0.045, t + 0.01);
        g.gain.exponentialRampToValueAtTime(0.0001, t + 0.45);
        o.connect(g).connect(a.destination);
        o.start(t);
        o.stop(t + 0.5);
      });
    } catch (_) {}
  }

  // ---------------------------------------------------------------------------
  // Thanos dust component
  // ---------------------------------------------------------------------------
  function createDust(piece, opts) {
    const c = cache;
    const px = c.px;
    const off = document.createElement("canvas");
    off.width = off.height = px;
    const og = off.getContext("2d");
    og.drawImage(c.imgs[piece.code], 0, 0);
    const data = c.data[piece.code];
    const isWhite = piece.code[0] === "w";

    let solidCount = 0;
    if (data) {
      for (let i = 3; i < data.length; i += 4) if (data[i] > ALPHA_SOLID) solidCount++;
    } else {
      solidCount = px * px * 0.35;
    }
    const step = Math.max(1, Math.round(Math.sqrt(solidCount / (opts.maxParticles || 360))));
    const k = piece.s / px;
    const sc = piece.s / 60;
    const parts = [];
    for (let gy = 0; gy < px; gy += step) {
      for (let gx = 0; gx < px; gx += step) {
        let r;
        let g;
        let b;
        if (data) {
          const sy = Math.min(px - 1, gy + (step >> 1));
          const sx = Math.min(px - 1, gx + (step >> 1));
          const i = (sy * px + sx) * 4;
          if (data[i + 3] <= ALPHA_SOLID) continue;
          r = data[i];
          g = data[i + 1];
          b = data[i + 2];
        } else {
          const nx = (gx / px - 0.5) / 0.32;
          const ny = (gy / px - 0.55) / 0.4;
          if (nx * nx + ny * ny > 1) continue;
          r = g = b = isWhite ? 240 : 30;
        }
        const sweep = (1 - gx / px) * 0.5 + (gy / px) * 0.5; // top-right edge goes first
        parts.push({
          gx,
          gy,
          r,
          g,
          b,
          rel: piece.delay + clamp01(sweep + rand(-0.13, 0.13)) * opts.releaseSpan,
          x0: piece.x + gx * k,
          y0: piece.y + gy * k,
          vx: 0,
          vy: 0,
          life: rand(0.6, 1.1),
          ph: rand(0, TAU),
          amp: rand(5, 20) * sc,
          ember: Math.random() < 0.17,
          sz: Math.max(1, step * k),
        });
      }
    }
    parts.sort((a, b) => a.rel - b.rel);
    const embers = parts.filter((p) => p.ember);
    let next = 0;

    return {
      update(e) {
        // release particles whose time has come and erase them from the intact body
        while (next < parts.length && parts[next].rel <= e) {
          const p = parts[next++];
          og.clearRect(p.gx, p.gy, step, step);
          p.vx = rand(28, 115) * sc;
          p.vy = rand(-80, -18) * sc;
        }
        const progress = parts.length ? next / parts.length : 1;
        if (next < parts.length) ctx.drawImage(off, piece.x, piece.y, piece.s, piece.s);

        // heat glow behind the disintegrating piece
        if (progress > 0 && progress < 1) {
          const a = Math.sin(progress * Math.PI) * 0.5;
          const cx = piece.x + piece.s / 2;
          const cy = piece.y + piece.s / 2;
          const gr = ctx.createRadialGradient(cx, cy, 0, cx, cy, piece.s * 0.75);
          gr.addColorStop(0, `rgba(255,40,30,${a})`);
          gr.addColorStop(1, "rgba(255,0,0,0)");
          ctx.globalCompositeOperation = "lighter";
          ctx.fillStyle = gr;
          ctx.fillRect(piece.x - piece.s * 0.3, piece.y - piece.s * 0.3, piece.s * 1.6, piece.s * 1.6);
          ctx.globalCompositeOperation = "source-over";
        }

        let alive = next < parts.length;
        for (let i = 0; i < next; i++) {
          const p = parts[i];
          const age = (e - p.rel) / 1000;
          if (age >= p.life) continue;
          alive = true;
          const u = age / p.life;
          const x = p.x0 + p.vx * age + Math.sin(age * 4 + p.ph) * p.amp * u;
          const y = p.y0 + p.vy * age - 22 * sc * age * age + Math.cos(age * 3 + p.ph) * p.amp * 0.5 * u;
          const kc = clamp01(age / 0.26);
          let r = lerp(p.r, 205, kc);
          let g = lerp(p.g, 20, kc);
          let b = lerp(p.b, 28, kc);
          if (u > 0.5) {
            const kd = (u - 0.5) / 0.5;
            r = lerp(r, 95, kd);
            g = lerp(g, 6, kd);
            b = lerp(b, 10, kd);
          }
          ctx.globalAlpha = 1 - Math.pow(u, 1.7);
          ctx.fillStyle = `rgb(${r | 0},${g | 0},${b | 0})`;
          const s = p.sz * (1 - 0.45 * u);
          ctx.fillRect(x, y, s, s);
        }

        ctx.globalCompositeOperation = "lighter";
        for (const p of embers) {
          const age = (e - p.rel) / 1000;
          if (age < 0 || age >= p.life) continue;
          const u = age / p.life;
          const x = p.x0 + p.vx * age + Math.sin(age * 4 + p.ph) * p.amp * u;
          const y = p.y0 + p.vy * age - 22 * sc * age * age + Math.cos(age * 3 + p.ph) * p.amp * 0.5 * u;
          ctx.globalAlpha = (1 - u) * 0.85;
          ctx.fillStyle = u < 0.4 ? "rgb(255,120,70)" : "rgb(255,45,35)";
          const s = p.sz * 1.4;
          ctx.fillRect(x - s * 0.2, y - s * 0.2, s, s);
        }
        ctx.globalCompositeOperation = "source-over";
        ctx.globalAlpha = 1;
        return alive;
      },
    };
  }

  // ---------------------------------------------------------------------------
  // Sakura component: sources dissolve into petals -> petals fly -> targets bloom
  // ---------------------------------------------------------------------------
  function createSakura(scene, opt) {
    const S = Object.assign(
      {
        sources: [],
        targets: [],
        sq: 60,
        srcStart: 0,
        srcStagger: 160,
        dissolveDur: 380,
        minSwirl: 400,
        maxWait: 2600,
        flySpread: 300,
        bloomLag: 620,
        bloomDur: 380,
        perTarget: 8,
        perSource: 8,
        fadeT0: null,
        fadeT1: null,
      },
      opt
    );
    const sq = S.sq;
    const bx = sq * 4;
    const by = sq * 4;
    const sources = S.sources.map((src) => Object.assign({}, src, { t0: S.srcStart + rand(0, S.srcStagger) }));
    const petals = [];
    const free = [];
    const rings = [];
    let targets = null;
    let fadeTargets = [];
    let resolvedAt = null;
    let failed = false;
    let flyStart = null;
    let finishedAt = null;

    // petals born from each source during its dissolve window
    for (const src of sources) {
      for (let i = 0; i < S.perSource; i++) {
        const pt = randomPointOnPiece(src);
        const p = makePetal(pt.x, pt.y, sq);
        p.spawnT = src.t0 + rand(0, S.dissolveDur);
        p.src = src;
        petals.push(p);
      }
    }
    // no sources at all (first load): petals drift in from above the board
    if (!sources.length) {
      for (let i = 0; i < 90; i++) {
        const p = makePetal(rand(-0.5, 8.5) * sq, rand(-2.5, -0.3) * sq, sq);
        p.spawnT = rand(0, 350);
        p.sky = true;
        petals.push(p);
      }
    }

    Promise.resolve(S.targets)
      .then((list) => {
        const all = list || [];
        targets = all.filter((t) => t.mode !== "fade");
        fadeTargets = all.filter((t) => t.mode === "fade");
        resolvedAt = scene.elapsed();
      })
      .catch(() => {
        targets = [];
        failed = true;
        resolvedAt = scene.elapsed();
      });

    function spawn(p) {
      p.state = "swirl";
      if (p.sky) {
        p.vx = rand(-20, 20);
        p.vy = rand(40, 90) * (sq / 60);
      } else {
        const cx = p.src.x + p.src.s / 2;
        const cy = p.src.y + p.src.s / 2;
        const dx = p.x - cx;
        const dy = p.y - cy;
        const d = Math.hypot(dx, dy) || 1;
        const sp = rand(45, 125) * (sq / 60);
        p.vx = (dx / d) * sp;
        p.vy = (dy / d) * sp - rand(25, 85) * (sq / 60);
      }
    }

    function assign(e) {
      flyStart = e;
      if (failed || !targets || !targets.length) {
        for (const p of petals) {
          if (p.state === "pending") spawn(p);
          p.state = "free";
          p.endT = e + rand(250, 520);
          p.fadeFrom = p.alpha || 1;
          p.fadeT0 = e;
        }
        return;
      }
      // match every target with the nearest same-type source (so pieces "go home")
      const used = new Set();
      const bySource = new Map();
      for (const p of petals) {
        if (!p.src) continue;
        if (!bySource.has(p.src)) bySource.set(p.src, []);
        bySource.get(p.src).push(p);
      }
      const pool = [];
      const tcx = (t) => t.x + t.s / 2;
      const tcy = (t) => t.y + t.s / 2;
      for (const t of targets) {
        let best = null;
        let bestD = Infinity;
        for (const src of sources) {
          if (used.has(src) || src.code !== t.code) continue;
          const d = Math.hypot(src.x - t.x, src.y - t.y);
          if (d < bestD) {
            bestD = d;
            best = src;
          }
        }
        t.petals = [];
        if (best) {
          used.add(best);
          t.petals.push(...(bySource.get(best) || []));
        }
        const dist = Math.hypot(tcx(t) - bx, tcy(t) - by) / (sq * 5.66);
        t.delay = clamp01(dist) * S.flySpread + rand(0, 60);
        t.bloomT = e + t.delay + S.bloomLag;
        t.bloomed = false;
      }
      for (const src of sources) if (!used.has(src)) pool.push(...(bySource.get(src) || []));
      for (const p of petals) if (!p.src) pool.push(p);
      // fill hungry targets from the pool, then create new petals if needed
      for (const t of targets) {
        while (t.petals.length < S.perTarget && pool.length) t.petals.push(pool.pop());
        while (t.petals.length < S.perTarget) {
          let p;
          if (sources.length) {
            const src = sources[(Math.random() * sources.length) | 0];
            const pt = randomPointOnPiece(src);
            p = makePetal(pt.x, pt.y, sq);
            p.src = src;
          } else {
            p = makePetal(rand(0, 8) * sq, rand(-1.5, -0.2) * sq, sq);
            p.sky = true;
          }
          p.spawnT = e;
          petals.push(p);
          t.petals.push(p);
        }
      }
      // leftovers join random targets (no stray petals)
      while (pool.length) targets[(Math.random() * targets.length) | 0].petals.push(pool.pop());

      for (const t of targets) {
        for (const p of t.petals) {
          p.target = t;
          p.flyT0 = Math.max(e + t.delay + rand(0, 130), p.spawnT + 60);
          p.flyDur = rand(520, 760);
        }
      }
    }

    function finaleBurst(t, e) {
      const cx = t.x + t.s / 2;
      const cy = t.y + t.s / 2;
      rings.push({ x: cx, y: cy, t0: e, dur: 420, r0: t.s * 0.2, r1: t.s * 0.62 });
      for (let i = 0; i < 4; i++) {
        const p = makePetal(cx + rand(-0.2, 0.2) * t.s, cy + rand(-0.2, 0.2) * t.s, sq);
        const ang = rand(0, TAU);
        const sp = rand(35, 80) * (sq / 60);
        p.vx = Math.cos(ang) * sp;
        p.vy = Math.sin(ang) * sp - 30 * (sq / 60);
        p.size *= 0.7;
        p.alpha = 1;
        p.state = "free";
        p.fadeFrom = 1;
        p.fadeT0 = e;
        p.endT = e + rand(320, 480);
        free.push(p);
      }
    }

    function drawTarget(t, e) {
      const c = cache;
      const tb = e - t.bloomT;
      if (tb < -300) return;
      const cx = t.x + t.s / 2;
      const cy = t.y + t.s / 2;
      if (tb < 0) {
        const k = 1 + tb / 300;
        const sc = 0.82 + 0.1 * k;
        ctx.globalAlpha = k * 0.75;
        ctx.drawImage(c.pink[t.code], cx - (t.s * sc) / 2, cy - (t.s * sc) / 2, t.s * sc, t.s * sc);
        ctx.globalAlpha = 1;
        return;
      }
      if (!t.bloomed) {
        t.bloomed = true;
        finaleBurst(t, e);
        sndPluck();
      }
      if (tb < S.bloomDur) {
        const k = tb / S.bloomDur;
        const sc = lerp(0.92, 1, easeOutBack(k));
        const glowA = (1 - k) * 0.55;
        const gr = ctx.createRadialGradient(cx, cy, 0, cx, cy, t.s * 0.8);
        gr.addColorStop(0, `rgba(255,170,205,${glowA})`);
        gr.addColorStop(1, "rgba(255,150,200,0)");
        ctx.globalCompositeOperation = "lighter";
        ctx.fillStyle = gr;
        ctx.fillRect(cx - t.s, cy - t.s, t.s * 2, t.s * 2);
        ctx.globalCompositeOperation = "source-over";
        const w = t.s * sc;
        ctx.globalAlpha = 1 - k;
        ctx.drawImage(c.pink[t.code], cx - w / 2, cy - w / 2, w, w);
        ctx.globalAlpha = k;
        ctx.drawImage(c.imgs[t.code], cx - w / 2, cy - w / 2, w, w);
        ctx.globalAlpha = 1;
        return;
      }
      ctx.drawImage(c.imgs[t.code], t.x, t.y, t.s, t.s);
    }

    function drawFadeTarget(t, e) {
      if (S.fadeT0 === null) return;
      const k = clamp01((e - S.fadeT0) / (S.fadeT1 - S.fadeT0));
      if (k <= 0) return;
      const ek = easeOutCubic(k);
      const dy = (1 - ek) * t.s * 0.08;
      ctx.globalAlpha = ek;
      ctx.drawImage(cache.imgs[t.code], t.x, t.y + dy, t.s, t.s);
      ctx.globalAlpha = 1;
    }

    return {
      finals() {
        if (failed || !targets) return [];
        return [...targets, ...fadeTargets].map((t) => ({ img: cache.imgs[t.code], x: t.x, y: t.y, s: t.s }));
      },
      get ok() {
        return !failed && Boolean(targets && targets.length);
      },
      update(e, view) {
        const dt = Math.min(0.05, (e - (this._last ?? e)) / 1000);
        this._last = e;

        // 1) sources dissolve (DOM sprites are already hidden; canvas shows them until dissolve)
        for (const src of sources) {
          const ts = e - src.t0;
          if (ts < 0) {
            ctx.drawImage(cache.imgs[src.code], src.x, src.y, src.s, src.s);
          } else if (ts < S.dissolveDur) {
            const k = ts / S.dissolveDur;
            const sc = 1 + 0.07 * k;
            const w = src.s * sc;
            const x = src.x + (src.s - w) / 2;
            const y = src.y + (src.s - w) / 2;
            ctx.globalAlpha = 1 - k;
            ctx.drawImage(cache.imgs[src.code], x, y, w, w);
            ctx.globalAlpha = Math.sin(k * Math.PI) * 0.8;
            ctx.drawImage(cache.pink[src.code], x, y, w, w);
            ctx.globalAlpha = 1;
          }
        }

        // 2) decide flight start once targets are known and petals had time to swirl
        if (flyStart === null) {
          const swirlReady = e >= S.srcStart + S.minSwirl;
          if (resolvedAt !== null && swirlReady) assign(e);
          else if (e > S.maxWait) {
            failed = true;
            assign(e);
          }
        }

        // 3) targets bloom
        if (targets && flyStart !== null && !failed) for (const t of targets) drawTarget(t, e);
        if (fadeTargets.length && !failed) for (const t of fadeTargets) drawFadeTarget(t, e);

        // 4) rings
        for (let i = rings.length - 1; i >= 0; i--) {
          const r = rings[i];
          const k = (e - r.t0) / r.dur;
          if (k >= 1) {
            rings.splice(i, 1);
            continue;
          }
          ctx.globalAlpha = (1 - k) * 0.7;
          ctx.strokeStyle = "rgba(255,190,215,1)";
          ctx.lineWidth = Math.max(0.5, (1 - k) * sq * 0.05);
          ctx.beginPath();
          ctx.arc(r.x, r.y, lerp(r.r0, r.r1, easeOutCubic(k)), 0, TAU);
          ctx.stroke();
          ctx.globalAlpha = 1;
        }

        // 5) petals
        let active = false;
        const sc = sq / 60;
        for (const p of petals) {
          if (p.state === "done") continue;
          if (p.state === "pending") {
            active = true;
            if (e < p.spawnT) continue;
            spawn(p);
          }
          active = true;
          p.rot += p.vrot * dt;
          p.flip += p.vflip * dt;

          if (p.state === "swirl" || (p.state === "fly-wait")) {
            p.alpha = Math.min(1, p.alpha + dt * 6);
            // gentle vortex around board center + breeze + damping
            const dx = p.x - bx;
            const dy = p.y - by;
            const d = Math.hypot(dx, dy) || 1;
            const tang = 55 * sc;
            p.vx += ((-dy / d) * tang - p.vx * 1.6 + Math.sin(e / 400 + p.phase) * 30 * sc) * dt;
            p.vy += ((dx / d) * tang - p.vy * 1.6 + Math.cos(e / 500 + p.phase) * 20 * sc) * dt;
            if (d > sq * 4.6) {
              p.vx -= (dx / d) * 120 * sc * dt;
              p.vy -= (dy / d) * 120 * sc * dt;
            }
            p.x += p.vx * dt;
            p.y += p.vy * dt;
            if (p.target && e >= p.flyT0) {
              p.state = "fly";
              p.fx0 = p.x;
              p.fy0 = p.y;
              const t = p.target;
              p.tx = t.x + t.s * (0.5 + rand(-0.17, 0.17));
              p.ty = t.y + t.s * (0.5 + rand(-0.2, 0.2));
              const mx = (p.fx0 + p.tx) / 2;
              const my = (p.fy0 + p.ty) / 2;
              const ddx = p.tx - p.fx0;
              const ddy = p.ty - p.fy0;
              const dd = Math.hypot(ddx, ddy) || 1;
              const bend = rand(-0.45, 0.45) * dd;
              p.cx = mx + (-ddy / dd) * bend;
              p.cy = my + (ddx / dd) * bend - rand(0.2, 0.7) * sq;
              p.flyT0 = e;
            }
          } else if (p.state === "fly") {
            p.alpha = Math.min(1, p.alpha + dt * 6);
            const u = clamp01((e - p.flyT0) / p.flyDur);
            const k = easeInOutCubic(u);
            const a = (1 - k) * (1 - k);
            const b = 2 * (1 - k) * k;
            const c = k * k;
            p.x = a * p.fx0 + b * p.cx + c * p.tx;
            p.y = a * p.fy0 + b * p.cy + c * p.ty;
            p.vrot *= 1.0;
            if (u >= 1) {
              p.state = "absorb";
              p.endT = e + 140;
              p.size0 = p.size;
            }
          } else if (p.state === "absorb") {
            const k = clamp01(1 - (p.endT - e) / 140);
            p.alpha = 1 - k;
            p.size = p.size0 * (1 - 0.6 * k);
            if (e >= p.endT) p.state = "done";
          } else if (p.state === "free") {
            p.vy += 30 * sc * dt;
            p.x += p.vx * dt;
            p.y += p.vy * dt;
            const k = clamp01((e - p.fadeT0) / Math.max(1, p.endT - p.fadeT0));
            p.alpha = (p.fadeFrom ?? 1) * (1 - k);
            if (e >= p.endT) p.state = "done";
          }
          if (p.state !== "done" && p.alpha > 0.01) drawPetal(p, view);
        }
        resetTransform(view);

        for (const p of free) {
          if (p.state === "done") continue;
          active = true;
          p.rot += p.vrot * dt;
          p.flip += p.vflip * dt;
          p.vy += 30 * sc * dt;
          p.x += p.vx * dt;
          p.y += p.vy * dt;
          const k = clamp01((e - p.fadeT0) / Math.max(1, p.endT - p.fadeT0));
          p.alpha = 1 - k;
          if (e >= p.endT) {
            p.state = "done";
            continue;
          }
          drawPetal(p, view);
        }
        resetTransform(view);

        if (rings.length) active = true;
        if (flyStart === null) active = true;
        if (targets && !failed) {
          for (const t of targets) if (!t.bloomed || e - t.bloomT < S.bloomDur) active = true;
        }
        if (fadeTargets.length && S.fadeT1 !== null && e < S.fadeT1) active = true;
        if (!active && finishedAt === null) finishedAt = e;
        return active;
      },
    };
  }

  // ---------------------------------------------------------------------------
  // Scene runner
  // ---------------------------------------------------------------------------
  function runScene(build, { minDuration = 0, maxDuration = 6000 } = {}) {
    return new Promise((resolve) => {
      const t0 = performance.now();
      const scene = { elapsed: () => performance.now() - t0 };
      const comps = build(scene);
      addEffect({
        update(now, view) {
          const e = now - t0;
          let alive = false;
          for (const c of comps) {
            if (c.update(e, view)) alive = true;
            resetTransform(view);
          }
          if (e < minDuration) alive = true;
          if (e > maxDuration) alive = false;
          if (!alive) {
            // draw the final frame of pieces so there is no flicker before release()
            const finals = [];
            for (const c of comps) if (c.finals) finals.push(...c.finals());
            for (const f of finals) ctx.drawImage(f.img, f.x, f.y, f.s, f.s);
          }
          return alive;
        },
        onEnd() {
          const finals = [];
          let ok = true;
          for (const c of comps) {
            if (c.finals) finals.push(...c.finals());
            if (c.ok === false) ok = false;
          }
          held = finals;
          kick();
          resolve({ ok });
        },
      });
    });
  }

  function hideEls(list) {
    for (const p of list) {
      if (p.el) {
        p.el.style.transition = "none";
        p.el.style.opacity = "0";
      }
    }
  }

  function classPulse(cls, ms) {
    if (!boardEl) return;
    boardEl.classList.remove(cls);
    void boardEl.offsetWidth;
    boardEl.classList.add(cls);
    setTimeout(() => boardEl.classList.remove(cls), ms);
  }

  // ---------------------------------------------------------------------------
  // Public effects
  // ---------------------------------------------------------------------------
  async function mateSequence({ dust = [], petals = [], targets = [], duration = 3000 }) {
    const view = boardView();
    await ensureSprites(view.sq);
    hideEls(dust);
    hideEls(petals);
    sndSnap();
    setTimeout(() => sndDust(1.8), 60);
    classPulse("fx-mate-flash", 1300);
    classPulse("fx-shake", 420);
    setTimeout(() => classPulse("fx-sakura-glow", 1600), 1300);

    // loser's king crumbles last for drama
    const kingIdx = dust.findIndex((d) => d.code[1] === "K");
    dust.forEach((d, i) => {
      d.delay = i === kingIdx ? 470 : rand(0, 330);
    });

    return runScene(
      (scene) => [
        ...dust.map((d) => createDust(d, { releaseSpan: 720, maxParticles: 340 })),
        createSakura(scene, {
          sources: petals,
          targets,
          sq: view.sq,
          srcStart: 650,
          srcStagger: 240,
          dissolveDur: 420,
          minSwirl: 520,
          flySpread: 320,
          bloomLag: 640,
          perTarget: 9,
          perSource: 9,
          fadeT0: duration - 650,
          fadeT1: duration - 60,
        }),
      ],
      { minDuration: duration, maxDuration: duration + 400 }
    );
  }

  async function sakuraReset({ petals = [], targets, maxWait = 2600 }) {
    const view = boardView();
    await ensureSprites(view.sq);
    hideEls(petals);
    classPulse("fx-sakura-glow", 1800);
    sndShimmer();
    return runScene(
      (scene) => [
        createSakura(scene, {
          sources: petals,
          targets,
          sq: view.sq,
          srcStart: 0,
          srcStagger: 150,
          dissolveDur: 340,
          minSwirl: petals.length ? 380 : 520,
          maxWait,
          flySpread: 260,
          bloomLag: 580,
          perTarget: 7,
          perSource: 7,
        }),
      ],
      { minDuration: 0, maxDuration: maxWait + 2600 }
    );
  }

  function release() {
    held = [];
    kick();
  }

  function capture(p, { delay = 0 } = {}) {
    if (!enabled || !spritesReady() || !p.code || !cache.imgs[p.code]) return false;
    const img = cache.imgs[p.code];
    const sc = p.s / 60;
    const cx = p.x + p.s / 2;
    const cy = p.y + p.s / 2;
    const shards = [];
    for (let i = 0; i < 22; i++) {
      const pt = randomPointOnPiece(p);
      const col = pixelColor(p, pt.x, pt.y);
      const dx = pt.x - cx;
      const dy = pt.y - cy;
      const d = Math.hypot(dx, dy) || 1;
      const sp = rand(90, 230) * sc;
      const rr = p.s * rand(0.035, 0.085);
      shards.push({
        x: pt.x,
        y: pt.y,
        vx: (dx / d) * sp + rand(-30, 30) * sc,
        vy: (dy / d) * sp - rand(40, 150) * sc,
        rot: rand(0, TAU),
        vr: rand(-14, 14),
        life: rand(0.38, 0.62),
        col: `rgb(${col[0]},${col[1]},${col[2]})`,
        pts: [rand(0, TAU), rand(0, TAU), rand(0, TAU)].sort().map((a) => [Math.cos(a) * rr, Math.sin(a) * rr * rand(0.6, 1.2)]),
      });
    }
    const t0 = performance.now() + delay;
    addEffect({
      update(now) {
        const e = (now - t0) / 1000;
        if (e < 0) {
          ctx.drawImage(img, p.x, p.y, p.s, p.s);
          return true;
        }
        let alive = false;
        // piece collapses
        if (e < 0.12) {
          alive = true;
          const k = e / 0.12;
          const w = p.s * (1 - 0.35 * k);
          ctx.globalAlpha = 1 - k;
          ctx.drawImage(img, cx - w / 2, cy - w / 2, w, w);
        }
        // flash
        if (e < 0.16) {
          alive = true;
          const a = Math.sin((e / 0.16) * Math.PI) * 0.55;
          const gr = ctx.createRadialGradient(cx, cy, 0, cx, cy, p.s * 0.6);
          gr.addColorStop(0, `rgba(255,245,225,${a})`);
          gr.addColorStop(1, "rgba(255,240,220,0)");
          ctx.globalAlpha = 1;
          ctx.globalCompositeOperation = "lighter";
          ctx.fillStyle = gr;
          ctx.fillRect(cx - p.s, cy - p.s, p.s * 2, p.s * 2);
          ctx.globalCompositeOperation = "source-over";
        }
        // shockwave ring
        if (e < 0.34) {
          alive = true;
          const k = e / 0.34;
          ctx.globalAlpha = (1 - k) * 0.6;
          ctx.strokeStyle = "rgb(255,236,210)";
          ctx.lineWidth = Math.max(0.5, (1 - k) * p.s * 0.07);
          ctx.beginPath();
          ctx.arc(cx, cy, lerp(p.s * 0.15, p.s * 0.66, easeOutCubic(k)), 0, TAU);
          ctx.stroke();
        }
        // shards
        for (const s of shards) {
          if (e >= s.life) continue;
          alive = true;
          const u = e / s.life;
          const x = s.x + s.vx * e;
          const y = s.y + s.vy * e + 0.5 * 720 * sc * e * e;
          const r = s.rot + s.vr * e;
          const cr = Math.cos(r);
          const sr = Math.sin(r);
          ctx.globalAlpha = 1 - u * u;
          ctx.fillStyle = s.col;
          ctx.strokeStyle = "rgba(20,20,20,0.55)";
          ctx.lineWidth = 0.6;
          ctx.beginPath();
          s.pts.forEach(([px, py], i) => {
            const X = x + px * cr - py * sr;
            const Y = y + px * sr + py * cr;
            if (i === 0) ctx.moveTo(X, Y);
            else ctx.lineTo(X, Y);
          });
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
        }
        ctx.globalAlpha = 1;
        return alive;
      },
    });
    return true;
  }

  function ripple(p, color = "255,255,255", strength = 0.3) {
    if (!enabled || !canvas) return;
    const cx = p.x + p.s / 2;
    const cy = p.y + p.s / 2;
    timed(330, (k) => {
      ctx.globalAlpha = (1 - k) * strength;
      ctx.strokeStyle = `rgb(${color})`;
      ctx.lineWidth = Math.max(0.5, p.s * 0.035 * (1 - k));
      ctx.beginPath();
      ctx.arc(cx, cy, lerp(p.s * 0.25, p.s * 0.56, easeOutCubic(k)), 0, TAU);
      ctx.stroke();
    });
  }

  function drawStar(x, y, r, rot) {
    ctx.beginPath();
    for (let i = 0; i < 8; i++) {
      const a = rot + (i * Math.PI) / 4;
      const rr = i % 2 === 0 ? r : r * 0.28;
      const X = x + Math.cos(a) * rr;
      const Y = y + Math.sin(a) * rr;
      if (i === 0) ctx.moveTo(X, Y);
      else ctx.lineTo(X, Y);
    }
    ctx.closePath();
    ctx.fill();
  }

  function sparkle(p, kind = "brilliant") {
    if (!enabled || !canvas) return;
    const palette = kind === "brilliant" ? ["#5ff3e8", "#c9fffb", "#ffffff"] : ["#ffd166", "#fff1c1", "#ffffff"];
    const glow = kind === "brilliant" ? "38,224,213" : "255,200,90";
    const cx = p.x + p.s / 2;
    const cy = p.y + p.s / 2;
    const sc = p.s / 60;
    const stars = Array.from({ length: 13 }, () => ({
      x: cx + rand(-0.55, 0.55) * p.s,
      y: cy + rand(-0.5, 0.45) * p.s,
      vy: -rand(25, 60) * sc,
      r: p.s * rand(0.05, 0.11),
      d: rand(0, 0.25),
      col: palette[(Math.random() * palette.length) | 0],
      rot: rand(0, TAU),
    }));
    timed(850, (k, e) => {
      const t = e / 1000;
      const ga = Math.sin(Math.min(1, k * 2.2) * Math.PI) * 0.6;
      if (ga > 0) {
        const gr = ctx.createRadialGradient(cx, cy, 0, cx, cy, p.s * 0.9);
        gr.addColorStop(0, `rgba(${glow},${ga})`);
        gr.addColorStop(1, `rgba(${glow},0)`);
        ctx.globalCompositeOperation = "lighter";
        ctx.fillStyle = gr;
        ctx.fillRect(cx - p.s, cy - p.s, p.s * 2, p.s * 2);
      }
      ctx.globalCompositeOperation = "lighter";
      for (const s of stars) {
        const u = (t - s.d) / 0.6;
        if (u <= 0 || u >= 1) continue;
        ctx.globalAlpha = Math.sin(u * Math.PI);
        ctx.fillStyle = s.col;
        drawStar(s.x, s.y + s.vy * (t - s.d), s.r * (0.6 + 0.6 * Math.sin(u * Math.PI)), s.rot + u * 2);
      }
      ctx.globalCompositeOperation = "source-over";
      const rk = clamp01(k / 0.5);
      if (rk < 1) {
        ctx.globalAlpha = (1 - rk) * 0.7;
        ctx.strokeStyle = `rgb(${glow})`;
        ctx.lineWidth = Math.max(0.5, p.s * 0.05 * (1 - rk));
        ctx.beginPath();
        ctx.arc(cx, cy, lerp(p.s * 0.3, p.s * 0.85, easeOutCubic(rk)), 0, TAU);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
    });
  }

  function crack(p) {
    if (!enabled || !canvas) return;
    const cx = p.x + p.s / 2;
    const cy = p.y + p.s / 2;
    const lines = Array.from({ length: 6 }, (_, i) => {
      const base = (i / 6) * TAU + rand(-0.3, 0.3);
      const pts = [[cx, cy]];
      let x = cx;
      let y = cy;
      const segs = 4 + ((Math.random() * 3) | 0);
      const len = p.s * rand(0.4, 0.62);
      for (let j = 0; j < segs; j++) {
        const a = base + rand(-0.55, 0.55);
        x += (Math.cos(a) * len) / segs;
        y += (Math.sin(a) * len) / segs;
        pts.push([x, y]);
      }
      return pts;
    });
    classPulse("fx-shake-soft", 300);
    timed(700, (k) => {
      const draw = clamp01(k / 0.18);
      const fade = k < 0.55 ? 1 : 1 - (k - 0.55) / 0.45;
      const fa = Math.max(0, 0.45 * (1 - k * 2.5));
      if (fa > 0) {
        const gr = ctx.createRadialGradient(cx, cy, 0, cx, cy, p.s * 0.75);
        gr.addColorStop(0, `rgba(255,30,30,${fa})`);
        gr.addColorStop(1, "rgba(255,0,0,0)");
        ctx.fillStyle = gr;
        ctx.fillRect(cx - p.s, cy - p.s, p.s * 2, p.s * 2);
      }
      ctx.lineJoin = "round";
      ctx.lineCap = "round";
      for (const pass of [0, 1]) {
        ctx.globalAlpha = fade * (pass === 0 ? 0.45 : 0.95);
        ctx.strokeStyle = pass === 0 ? "rgb(255,60,50)" : "rgb(40,0,0)";
        ctx.lineWidth = pass === 0 ? p.s * 0.06 : p.s * 0.022;
        for (const pts of lines) {
          const n = Math.max(1, Math.round(draw * (pts.length - 1)));
          ctx.beginPath();
          ctx.moveTo(pts[0][0], pts[0][1]);
          for (let i = 1; i <= n; i++) ctx.lineTo(pts[i][0], pts[i][1]);
          ctx.stroke();
        }
      }
      ctx.globalAlpha = 1;
    });
  }

  function pillar(p) {
    if (!enabled || !canvas) return;
    const cx = p.x + p.s / 2;
    const sc = p.s / 60;
    const motes = Array.from({ length: 16 }, () => ({
      x: cx + rand(-0.3, 0.3) * p.s,
      y: p.y + p.s * rand(0.4, 1),
      vy: -rand(60, 150) * sc,
      r: p.s * rand(0.02, 0.045),
      d: rand(0, 0.3),
    }));
    sndShimmer();
    timed(950, (k, e) => {
      const t = e / 1000;
      const env = k < 0.15 ? k / 0.15 : k > 0.6 ? 1 - (k - 0.6) / 0.4 : 1;
      const w = p.s * (0.55 + 0.12 * Math.sin(t * 22));
      const top = p.y - p.s * 2.6;
      const gr = ctx.createLinearGradient(0, top, 0, p.y + p.s);
      gr.addColorStop(0, "rgba(255,215,120,0)");
      gr.addColorStop(0.6, `rgba(255,220,130,${0.38 * env})`);
      gr.addColorStop(1, `rgba(255,245,200,${0.7 * env})`);
      ctx.globalCompositeOperation = "lighter";
      ctx.fillStyle = gr;
      ctx.fillRect(cx - w / 2, top, w, p.y + p.s - top);
      const g2 = ctx.createRadialGradient(cx, p.y + p.s * 0.85, 0, cx, p.y + p.s * 0.85, p.s * 0.7);
      g2.addColorStop(0, `rgba(255,230,150,${0.6 * env})`);
      g2.addColorStop(1, "rgba(255,230,150,0)");
      ctx.fillStyle = g2;
      ctx.fillRect(cx - p.s, p.y, p.s * 2, p.s * 1.4);
      ctx.fillStyle = "rgb(255,236,170)";
      for (const m of motes) {
        const u = (t - m.d) / 0.7;
        if (u <= 0 || u >= 1) continue;
        ctx.globalAlpha = Math.sin(u * Math.PI);
        ctx.beginPath();
        ctx.arc(m.x, m.y + m.vy * (t - m.d), m.r, 0, TAU);
        ctx.fill();
      }
      ctx.globalCompositeOperation = "source-over";
      ctx.globalAlpha = 1;
    });
  }

  function puff(p) {
    if (!enabled || !canvas) return;
    const by = p.y + p.s * 0.86;
    const blobs = Array.from({ length: 9 }, () => ({
      x: p.x + p.s * rand(0.2, 0.8),
      vx: rand(-1, 1) * p.s * 0.9,
      r0: p.s * rand(0.05, 0.09),
    }));
    timed(520, (k) => {
      const ek = easeOutCubic(k);
      ctx.fillStyle = "rgb(225,215,200)";
      for (const b of blobs) {
        ctx.globalAlpha = (1 - k) * 0.33;
        ctx.beginPath();
        ctx.arc(b.x + b.vx * ek * 0.5, by - p.s * 0.1 * ek, b.r0 * (1 + 1.6 * ek), 0, TAU);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    });
  }

  function pulse(p, color = "255,45,45") {
    if (!enabled || !canvas) return;
    const cx = p.x + p.s / 2;
    const cy = p.y + p.s / 2;
    timed(760, (k, e) => {
      for (const d of [0, 160]) {
        const kk = clamp01((e - d) / 600);
        if (kk <= 0 || kk >= 1) continue;
        ctx.globalAlpha = (1 - kk) * 0.85;
        ctx.strokeStyle = `rgb(${color})`;
        ctx.lineWidth = Math.max(0.5, p.s * 0.07 * (1 - kk));
        ctx.beginPath();
        ctx.arc(cx, cy, lerp(p.s * 0.3, p.s * 1.0, easeOutCubic(kk)), 0, TAU);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
    });
  }

  function shake(soft = false) {
    if (!enabled) return;
    classPulse(soft ? "fx-shake-soft" : "fx-shake", soft ? 300 : 420);
  }

  // ---------------------------------------------------------------------------
  // Init
  // ---------------------------------------------------------------------------
  function init(options) {
    cfg = Object.assign(cfg, options || {});
    originEl = cfg.originEl;
    boardEl = cfg.boardEl;
    canvas = document.createElement("canvas");
    canvas.className = "fx-canvas";
    canvas.setAttribute("aria-hidden", "true");
    document.body.appendChild(canvas);
    ctx = canvas.getContext("2d");
    resizeCanvas();
    buildPetals();
    let rt = 0;
    window.addEventListener("resize", () => {
      clearTimeout(rt);
      rt = setTimeout(() => {
        resizeCanvas();
        prepare();
      }, 150);
    });
    prepare();
  }

  function prepare() {
    if (!originEl) return Promise.resolve(null);
    const sq = originEl.getBoundingClientRect().width / 8;
    if (!sq) return Promise.resolve(null);
    return ensureSprites(sq).catch((e) => {
      console.warn("[fx] sprite raster failed", e);
      return null;
    });
  }

  window.ChessFX = {
    init,
    prepare,
    get enabled() {
      return enabled;
    },
    set enabled(v) {
      enabled = Boolean(v);
      localStorage.setItem("apple_chess_fx", enabled ? "1" : "0");
    },
    get busy() {
      return effects.size > 0;
    },
    mateSequence,
    sakuraReset,
    release,
    capture,
    ripple,
    sparkle,
    crack,
    pillar,
    puff,
    pulse,
    shake,
    sndPluck,
  };
})();
