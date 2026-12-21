(() => {
  "use strict";

  const canvas = document.getElementById("magma-canvas");
  if (!canvas) return;
  const ctx = canvas.getContext("2d", { alpha: false });
  if (!ctx) return;

  const heroEl = document.getElementById("main-stage");
  const reducedMotionQuery = window.matchMedia
    ? window.matchMedia("(prefers-reduced-motion: reduce)")
    : null;

  const MAX_DPR = 2;
  const MAX_SHOCKWAVES = 6;
  const MAX_BURST_EMBERS = 220;
  const BASE_EMBER_COUNT_DESKTOP = 62;
  const BASE_EMBER_COUNT_MOBILE = 36;
  const BASE_ASH_COUNT_DESKTOP = 30;
  const BASE_ASH_COUNT_MOBILE = 18;

  const state = {
    width: 0,
    height: 0,
    dpr: 1,
    rafId: 0,
    running: false,
    lastTime: 0,
    elapsed: 0,
    windOffset: 0,
    windTarget: 0,
    pointerDown: false,
    pointerId: null,
    pointerStartX: 0,
    pointerStartY: 0,
    pointerLastX: 0,
    pointerMoved: 0,
    reducedMotion: Boolean(reducedMotionQuery && reducedMotionQuery.matches),
    plates: [],
    fissures: [],
    embers: [],
    burstEmbers: [],
    ashMotes: [],
    shockwaves: [],
    basaltLayer: null,
    emberGlowLayer: null,
    moltenCoreLayer: null
  };

  function mulberry32(seed) {
    let a = seed >>> 0;
    return function next() {
      a = (a + 0x6d2b79f5) >>> 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function clamp(value, min, max) {
    return value < min ? min : value > max ? max : value;
  }

  function smoothstep(edge0, edge1, x) {
    const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
    return t * t * (3 - 2 * t);
  }

  function clipPolygonByHalfPlane(polygon, px, py, nx, ny) {
    const output = [];
    const len = polygon.length;
    if (len === 0) return output;

    for (let i = 0; i < len; i += 1) {
      const a = polygon[i];
      const b = polygon[(i + 1) % len];
      const da = (a.x - px) * nx + (a.y - py) * ny;
      const db = (b.x - px) * nx + (b.y - py) * ny;
      const inA = da <= 0;
      const inB = db <= 0;

      if (inA && inB) {
        output.push(b);
      } else if (inA && !inB) {
        const denom = da - db;
        const t = Math.abs(denom) > 1e-6 ? da / denom : 0;
        output.push({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });
      } else if (!inA && inB) {
        const denom = da - db;
        const t = Math.abs(denom) > 1e-6 ? da / denom : 0;
        output.push({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });
        output.push(b);
      }
    }

    return output;
  }

  function buildEdgeKey(ax, ay, bx, by) {
    const x1 = Math.round(ax * 2);
    const y1 = Math.round(ay * 2);
    const x2 = Math.round(bx * 2);
    const y2 = Math.round(by * 2);
    if (x1 < x2 || (x1 === x2 && y1 < y2)) {
      return `${x1},${y1}|${x2},${y2}`;
    }
    return `${x2},${y2}|${x1},${y1}`;
  }

  function hashEdgeSeed(ax, ay, bx, by) {
    let h = 2166136261 >>> 0;
    const vals = [
      Math.round(Math.min(ax, bx) * 2),
      Math.round(Math.min(ay, by) * 2),
      Math.round(Math.max(ax, bx) * 2),
      Math.round(Math.max(ay, by) * 2)
    ];
    for (let i = 0; i < vals.length; i += 1) {
      h ^= vals[i] & 0xffff;
      h = Math.imul(h, 16777619) >>> 0;
    }
    return h || 971;
  }

  function subdivideFissure(ax, ay, bx, by, seed, depth) {
    const rng = mulberry32(seed);
    let points = [
      { x: ax, y: ay },
      { x: bx, y: by }
    ];

    for (let d = 0; d < depth; d += 1) {
      const next = [points[0]];
      const amplitude = d === 0 ? 0.14 : 0.085;
      for (let i = 0; i < points.length - 1; i += 1) {
        const p0 = points[i];
        const p1 = points[i + 1];
        const dx = p1.x - p0.x;
        const dy = p1.y - p0.y;
        const segLen = Math.hypot(dx, dy);
        if (segLen > 14) {
          const nx = -dy / segLen;
          const ny = dx / segLen;
          const offset = (rng() - 0.5) * segLen * amplitude * 2;
          const shift = (rng() - 0.5) * 0.16;
          next.push({
            x: p0.x + dx * (0.5 + shift) + nx * offset,
            y: p0.y + dy * (0.5 + shift) + ny * offset
          });
        }
        next.push(p1);
      }
      points = next;
    }

    return points;
  }

  function buildTectonicNetwork(width, height) {
    const rng = mulberry32(20260711);
    const cellSize = clamp(Math.round(Math.sqrt((width * height) / 56)), 110, 178);
    const pad = cellSize * 1.4;
    const cols = Math.ceil((width + pad * 2) / cellSize);
    const rows = Math.ceil((height + pad * 2) / cellSize);

    const grid = new Array(rows * cols);
    const sites = [];

    for (let r = 0; r < rows; r += 1) {
      for (let c = 0; c < cols; c += 1) {
        const x = -pad + (c + 0.14 + rng() * 0.72) * cellSize;
        const y = -pad + (r + 0.14 + rng() * 0.72) * cellSize;
        const site = { x, y, r, c, tone: rng() };
        grid[r * cols + c] = site;
        sites.push(site);
      }
    }

    const cx = width * 0.5;
    const cy = height * 0.48;
    const maxRadius = Math.hypot(cx, cy) || 1;
    const plates = [];
    const edgeMap = new Map();

    const clipBounds = [
      { x: -pad, y: -pad },
      { x: width + pad, y: -pad },
      { x: width + pad, y: height + pad },
      { x: -pad, y: height + pad }
    ];

    for (let i = 0; i < sites.length; i += 1) {
      const site = sites[i];
      if (
        site.x < -cellSize * 0.9 ||
        site.x > width + cellSize * 0.9 ||
        site.y < -cellSize * 0.9 ||
        site.y > height + cellSize * 0.9
      ) {
        continue;
      }

      let poly = clipBounds.slice();

      for (let dr = -2; dr <= 2; dr += 1) {
        const nr = site.r + dr;
        if (nr < 0 || nr >= rows) continue;
        for (let dc = -2; dc <= 2; dc += 1) {
          if (dr === 0 && dc === 0) continue;
          const nc = site.c + dc;
          if (nc < 0 || nc >= cols) continue;
          const other = grid[nr * cols + nc];
          const midX = (site.x + other.x) * 0.5;
          const midY = (site.y + other.y) * 0.5;
          const nx = other.x - site.x;
          const ny = other.y - site.y;
          poly = clipPolygonByHalfPlane(poly, midX, midY, nx, ny);
          if (poly.length < 3) break;
        }
        if (poly.length < 3) break;
      }

      if (poly.length < 3) continue;

      plates.push({
        siteX: site.x,
        siteY: site.y,
        tone: site.tone,
        vertices: poly
      });

      for (let e = 0; e < poly.length; e += 1) {
        const p0 = poly[e];
        const p1 = poly[(e + 1) % poly.length];
        if (Math.hypot(p1.x - p0.x, p1.y - p0.y) < 4) continue;
        if (
          Math.max(p0.x, p1.x) < -24 ||
          Math.min(p0.x, p1.x) > width + 24 ||
          Math.max(p0.y, p1.y) < -24 ||
          Math.min(p0.y, p1.y) > height + 24
        ) {
          continue;
        }

        const key = buildEdgeKey(p0.x, p0.y, p1.x, p1.y);
        if (edgeMap.has(key)) continue;

        const seed = hashEdgeSeed(p0.x, p0.y, p1.x, p1.y);
        const edgeRng = mulberry32(seed);
        const pts = subdivideFissure(p0.x, p0.y, p1.x, p1.y, seed, 2);
        const mx = (p0.x + p1.x) * 0.5;
        const my = (p0.y + p1.y) * 0.5;
        const distNorm = Math.hypot((mx - cx) / (width * 0.58), (my - cy) / (height * 0.62));
        const edgeBias = smoothstep(0.18, 0.86, distNorm);
        const widthFactor = 0.62 + edgeRng() * 0.95;

        edgeMap.set(key, {
          points: pts,
          midX: mx,
          midY: my,
          distFromCenter: Math.hypot(mx - cx, my - cy) / maxRadius,
          edgeWeight: 0.08 + 0.92 * edgeBias,
          widthFactor,
          phase: edgeRng() * Math.PI * 2,
          speed: 0.55 + edgeRng() * 0.7,
          flash: 0
        });
      }
    }

    state.plates = plates;
    state.fissures = Array.from(edgeMap.values());
  }

  function tracePolyline(targetCtx, points) {
    if (points.length < 2) return;
    targetCtx.beginPath();
    targetCtx.moveTo(points[0].x, points[0].y);
    for (let i = 1; i < points.length; i += 1) {
      targetCtx.lineTo(points[i].x, points[i].y);
    }
    targetCtx.stroke();
  }

  function buildOffscreenLayers() {
    const w = Math.max(1, Math.round(state.width * state.dpr));
    const h = Math.max(1, Math.round(state.height * state.dpr));

    const basalt = document.createElement("canvas");
    basalt.width = w;
    basalt.height = h;
    const bctx = basalt.getContext("2d", { alpha: false });
    bctx.setTransform(state.dpr, 0, 0, state.dpr, 0, 0);

    bctx.fillStyle = "#060504";
    bctx.fillRect(0, 0, state.width, state.height);

    const cx = state.width * 0.5;
    const cy = state.height * 0.48;

    for (let i = 0; i < state.plates.length; i += 1) {
      const plate = state.plates[i];
      const verts = plate.vertices;
      const shade = Math.round(8 + plate.tone * 11);
      const r = shade + 3;
      const g = shade;
      const b = Math.max(3, shade - 3);

      bctx.beginPath();
      bctx.moveTo(verts[0].x, verts[0].y);
      for (let v = 1; v < verts.length; v += 1) {
        bctx.lineTo(verts[v].x, verts[v].y);
      }
      bctx.closePath();

      const grad = bctx.createRadialGradient(
        plate.siteX,
        plate.siteY,
        4,
        plate.siteX,
        plate.siteY,
        130
      );
      grad.addColorStop(0, `rgb(${r + 4}, ${g + 2}, ${b})`);
      grad.addColorStop(1, `rgb(${Math.max(4, r - 4)}, ${Math.max(3, g - 4)}, ${Math.max(2, b - 2)})`);
      bctx.fillStyle = grad;
      bctx.fill();

      bctx.strokeStyle = "rgba(255, 224, 176, 0.045)";
      bctx.lineWidth = 1;
      bctx.stroke();
    }

    // Fine scorched mineral grain flecks across the basalt crust
    const grainRng = mulberry32(424242);
    const grainCount = Math.min(420, Math.round((state.width * state.height) / 3600));
    for (let i = 0; i < grainCount; i += 1) {
      const gx = grainRng() * state.width;
      const gy = grainRng() * state.height;
      const gw = 1 + grainRng() * 2;
      const alpha = 0.025 + grainRng() * 0.055;
      bctx.fillStyle = grainRng() > 0.35
        ? `rgba(217, 175, 128, ${alpha.toFixed(3)})`
        : `rgba(232, 74, 24, ${(alpha * 0.85).toFixed(3)})`;
      bctx.fillRect(gx, gy, gw, gw);
    }

    // Deep recessed cracks along shared fissure paths
    bctx.lineCap = "round";
    bctx.lineJoin = "round";
    bctx.strokeStyle = "#030202";
    for (let i = 0; i < state.fissures.length; i += 1) {
      const f = state.fissures[i];
      bctx.lineWidth = 3.6 * f.widthFactor + 1.6;
      tracePolyline(bctx, f.points);
    }

    // Darken the center zone slightly so text contrast stays razor-sharp
    const vignette = bctx.createRadialGradient(
      cx,
      cy,
      Math.min(state.width, state.height) * 0.08,
      cx,
      cy,
      Math.max(state.width, state.height) * 0.72
    );
    vignette.addColorStop(0, "rgba(6, 5, 4, 0.56)");
    vignette.addColorStop(0.55, "rgba(6, 5, 4, 0.2)");
    vignette.addColorStop(1, "rgba(2, 2, 1, 0.45)");
    bctx.fillStyle = vignette;
    bctx.fillRect(0, 0, state.width, state.height);

    // Pre-render soft ember outer glow layer (no per-frame shadowBlur cost)
    const glow = document.createElement("canvas");
    glow.width = w;
    glow.height = h;
    const gctx = glow.getContext("2d");
    gctx.setTransform(state.dpr, 0, 0, state.dpr, 0, 0);
    gctx.lineCap = "round";
    gctx.lineJoin = "round";

    for (let i = 0; i < state.fissures.length; i += 1) {
      const f = state.fissures[i];
      const wScale = f.edgeWeight * f.widthFactor;
      if (wScale < 0.06) continue;

      gctx.strokeStyle = `rgba(232, 74, 24, ${(0.08 + 0.16 * f.edgeWeight).toFixed(3)})`;
      gctx.lineWidth = 10 + 14 * wScale;
      tracePolyline(gctx, f.points);

      gctx.strokeStyle = `rgba(217, 91, 30, ${(0.14 + 0.34 * f.edgeWeight).toFixed(3)})`;
      gctx.lineWidth = 4.2 + 5.4 * wScale;
      tracePolyline(gctx, f.points);
    }

    // Pre-render crisp molten gold-amber inner fissure core layer
    const core = document.createElement("canvas");
    core.width = w;
    core.height = h;
    const cctx = core.getContext("2d");
    cctx.setTransform(state.dpr, 0, 0, state.dpr, 0, 0);
    cctx.lineCap = "round";
    cctx.lineJoin = "round";

    for (let i = 0; i < state.fissures.length; i += 1) {
      const f = state.fissures[i];
      const ew = f.edgeWeight;

      cctx.strokeStyle = `rgba(245, 166, 35, ${(0.14 + 0.62 * ew).toFixed(3)})`;
      cctx.lineWidth = (1.1 + 1.9 * ew) * f.widthFactor;
      tracePolyline(cctx, f.points);

      if (ew > 0.22) {
        cctx.strokeStyle = `rgba(255, 210, 125, ${(0.16 + 0.64 * ew).toFixed(3)})`;
        cctx.lineWidth = 0.7 + 0.9 * ew;
        tracePolyline(cctx, f.points);
      }
    }

    state.basaltLayer = basalt;
    state.emberGlowLayer = glow;
    state.moltenCoreLayer = core;
  }

  function createAmbientEmber(randomY) {
    const depth = Math.random();
    const speedY = 20 + depth * 56;
    const sideBias = Math.random();
    let x = Math.random() * state.width;
    if (sideBias < 0.36) {
      x = Math.random() * state.width * 0.32;
    } else if (sideBias > 0.64) {
      x = state.width - Math.random() * state.width * 0.32;
    }
    return {
      x,
      y: randomY ? Math.random() * state.height : state.height + 8 + Math.random() * 60,
      vy: speedY,
      vxBase: (Math.random() - 0.5) * 14,
      swayAmp: 8 + Math.random() * 20,
      swayFreq: 0.9 + Math.random() * 1.4,
      phase: Math.random() * Math.PI * 2,
      depth,
      size: 0.9 + depth * 1.7,
      heat: 0.55 + Math.random() * 0.45,
      life: Math.random(),
      maxLife: 4.5 + Math.random() * 6.5
    };
  }

  function createAshMote(randomY) {
    const depth = Math.random();
    return {
      x: Math.random() * state.width,
      y: randomY ? Math.random() * state.height : state.height + 10 + Math.random() * 40,
      vy: 8 + depth * 16,
      swayAmp: 6 + Math.random() * 14,
      swayFreq: 0.45 + Math.random() * 0.75,
      phase: Math.random() * Math.PI * 2,
      size: 1.2 + depth * 2.1,
      angle: Math.random() * Math.PI,
      spin: (Math.random() - 0.5) * 1.2,
      alpha: 0.16 + depth * 0.24
    };
  }

  function initParticles() {
    const isNarrow = state.width < 768;
    const emberCount = isNarrow ? BASE_EMBER_COUNT_MOBILE : BASE_EMBER_COUNT_DESKTOP;
    const ashCount = isNarrow ? BASE_ASH_COUNT_MOBILE : BASE_ASH_COUNT_DESKTOP;

    state.embers = [];
    for (let i = 0; i < emberCount; i += 1) {
      state.embers.push(createAmbientEmber(true));
    }

    state.ashMotes = [];
    for (let i = 0; i < ashCount; i += 1) {
      state.ashMotes.push(createAshMote(true));
    }

    state.burstEmbers = [];
    state.shockwaves = [];
  }

  function resize() {
    const rect = heroEl ? heroEl.getBoundingClientRect() : null;
    const nextWidth = Math.max(1, Math.round(rect && rect.width > 0 ? rect.width : window.innerWidth));
    const nextHeight = Math.max(1, Math.round(rect && rect.height > 0 ? rect.height : window.innerHeight));
    const nextDpr = Math.min(window.devicePixelRatio || 1, MAX_DPR);

    if (
      nextWidth === state.width &&
      nextHeight === state.height &&
      nextDpr === state.dpr &&
      state.basaltLayer
    ) {
      return;
    }

    state.width = nextWidth;
    state.height = nextHeight;
    state.dpr = nextDpr;

    canvas.width = Math.round(state.width * state.dpr);
    canvas.height = Math.round(state.height * state.dpr);
    canvas.style.width = `${state.width}px`;
    canvas.style.height = `${state.height}px`;
    ctx.setTransform(state.dpr, 0, 0, state.dpr, 0, 0);

    buildTectonicNetwork(state.width, state.height);
    buildOffscreenLayers();

    if (state.embers.length === 0) {
      initParticles();
    } else {
      for (let i = 0; i < state.embers.length; i += 1) {
        state.embers[i].x = clamp(state.embers[i].x, 0, state.width);
      }
      for (let i = 0; i < state.ashMotes.length; i += 1) {
        state.ashMotes[i].x = clamp(state.ashMotes[i].x, 0, state.width);
      }
    }

    if (isMagmaActive() && !state.running) {
      drawFrame(0);
    }
  }

  function triggerShockwave(x, y) {
    if (!isMagmaActive() || state.reducedMotion) return;

    const maxR = clamp(Math.min(state.width, state.height) * 0.42, 160, 340);
    state.shockwaves.push({
      x,
      y,
      radius: 8,
      maxRadius: maxR,
      speed: 290,
      life: 1
    });
    if (state.shockwaves.length > MAX_SHOCKWAVES) {
      state.shockwaves.shift();
    }

    const burstCount = 26;
    for (let i = 0; i < burstCount; i += 1) {
      const spread = (Math.random() - 0.5) * Math.PI * 1.15;
      const speed = 70 + Math.random() * 195;
      state.burstEmbers.push({
        x: x + (Math.random() - 0.5) * 14,
        y: y + (Math.random() - 0.5) * 10,
        vx: Math.sin(spread) * speed * 0.85,
        vy: -Math.abs(Math.cos(spread) * speed) - 55,
        life: 0,
        maxLife: 0.9 + Math.random() * 1.15,
        size: 1.3 + Math.random() * 2.1,
        swayPhase: Math.random() * Math.PI * 2
      });
    }

    if (state.burstEmbers.length > MAX_BURST_EMBERS) {
      state.burstEmbers.splice(0, state.burstEmbers.length - MAX_BURST_EMBERS);
    }
  }

  function updateSimulation(dt) {
    state.elapsed += dt;
    state.windTarget *= Math.pow(0.28, dt);
    state.windOffset += (state.windTarget - state.windOffset) * Math.min(1, dt * 6);

    for (let i = state.shockwaves.length - 1; i >= 0; i -= 1) {
      const sw = state.shockwaves[i];
      sw.radius += sw.speed * dt;
      sw.speed *= Math.pow(0.45, dt);
      sw.life = 1 - sw.radius / sw.maxRadius;

      const band = 34;
      for (let f = 0; f < state.fissures.length; f += 1) {
        const fissure = state.fissures[f];
        const dist = Math.hypot(fissure.midX - sw.x, fissure.midY - sw.y);
        const delta = Math.abs(dist - sw.radius);
        if (delta < band) {
          const boost = (1 - delta / band) * Math.max(0, sw.life) * 1.35;
          if (boost > fissure.flash) {
            fissure.flash = Math.min(1.4, boost);
          }
        }
      }

      if (sw.life <= 0 || sw.radius >= sw.maxRadius) {
        state.shockwaves.splice(i, 1);
      }
    }

    for (let i = 0; i < state.fissures.length; i += 1) {
      if (state.fissures[i].flash > 0) {
        state.fissures[i].flash = Math.max(0, state.fissures[i].flash - dt * 1.45);
      }
    }

    for (let i = 0; i < state.embers.length; i += 1) {
      const e = state.embers[i];
      e.life += dt;
      const sway = Math.sin(state.elapsed * e.swayFreq + e.phase) * e.swayAmp;
      e.x += (e.vxBase + sway * 0.45 + state.windOffset * (0.45 + e.depth * 0.7)) * dt;
      e.y -= e.vy * dt;

      if (e.y < -20 || e.x < -40 || e.x > state.width + 40 || e.life >= e.maxLife) {
        state.embers[i] = createAmbientEmber(false);
        state.embers[i].life = 0;
      }
    }

    for (let i = state.burstEmbers.length - 1; i >= 0; i -= 1) {
      const b = state.burstEmbers[i];
      b.life += dt;
      if (b.life >= b.maxLife) {
        state.burstEmbers.splice(i, 1);
        continue;
      }
      b.vx *= Math.pow(0.24, dt);
      b.vy -= 52 * dt;
      b.vy *= Math.pow(0.45, dt);
      const sway = Math.sin(state.elapsed * 4.5 + b.swayPhase) * 16;
      b.x += (b.vx + sway + state.windOffset) * dt;
      b.y += b.vy * dt;
    }

    for (let i = 0; i < state.ashMotes.length; i += 1) {
      const m = state.ashMotes[i];
      const sway = Math.sin(state.elapsed * m.swayFreq + m.phase) * m.swayAmp;
      m.x += (sway * 0.35 + state.windOffset * 0.55) * dt;
      m.y -= m.vy * dt;
      m.angle += m.spin * dt;

      if (m.y < -12) {
        m.y = state.height + 10;
        m.x = Math.random() * state.width;
      }
      if (m.x < -20) m.x = state.width + 16;
      if (m.x > state.width + 20) m.x = -16;
    }
  }

  function emberColor(progress, heat) {
    if (progress < 0.18) {
      return `rgba(255, 246, 223, ${(0.95 * heat).toFixed(3)})`;
    }
    if (progress < 0.44) {
      return `rgba(255, 210, 125, ${((1 - progress * 0.35) * heat).toFixed(3)})`;
    }
    if (progress < 0.72) {
      return `rgba(245, 166, 35, ${((1 - progress) * 1.45 * heat).toFixed(3)})`;
    }
    if (progress < 0.9) {
      return `rgba(232, 74, 24, ${((1 - progress) * 2.1 * heat).toFixed(3)})`;
    }
    return `rgba(92, 42, 26, ${((1 - progress) * 3.2).toFixed(3)})`;
  }

  function drawFrame(dt) {
    if (!state.basaltLayer || !state.emberGlowLayer || !state.moltenCoreLayer) return;

    const t = state.elapsed;
    const breathGlow = 0.62 + 0.28 * Math.sin(t * 0.65);
    const breathCore = 0.58 + 0.32 * Math.sin(t * 0.85 + 0.9);

    ctx.globalCompositeOperation = "source-over";
    ctx.globalAlpha = 1;
    ctx.drawImage(state.basaltLayer, 0, 0, state.width, state.height);

    ctx.globalCompositeOperation = "lighter";
    ctx.globalAlpha = breathGlow;
    ctx.drawImage(state.emberGlowLayer, 0, 0, state.width, state.height);

    ctx.globalAlpha = breathCore;
    ctx.drawImage(state.moltenCoreLayer, 0, 0, state.width, state.height);

    // Dynamic thermal pulse wave & shockwave-lit fissures
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    for (let i = 0; i < state.fissures.length; i += 1) {
      const f = state.fissures[i];
      const wave = 0.5 + 0.5 * Math.sin(f.midX * 0.0042 + f.midY * 0.0031 - t * f.speed + f.phase);
      const pulse = Math.pow(wave, 2.6) * f.edgeWeight;
      const lit = Math.min(1.5, pulse + f.flash);
      if (lit < 0.26) continue;

      if (f.flash > 0.08) {
        ctx.globalAlpha = Math.min(0.85, f.flash * 0.68);
        ctx.strokeStyle = "#d95b1e";
        ctx.lineWidth = (4.5 + 4 * f.flash) * f.widthFactor;
        tracePolyline(ctx, f.points);

        ctx.globalAlpha = Math.min(0.95, f.flash * 0.9);
        ctx.strokeStyle = "#ffedc8";
        ctx.lineWidth = (1.4 + 1.4 * f.flash) * f.widthFactor;
        tracePolyline(ctx, f.points);
      } else {
        ctx.globalAlpha = Math.min(0.75, (lit - 0.18) * 0.85);
        ctx.strokeStyle = lit > 0.72 ? "#ffd27d" : "#f5a623";
        ctx.lineWidth = (1.2 + lit * 1.4) * f.widthFactor;
        tracePolyline(ctx, f.points);
      }
    }

    // Tectonic molten shockwave rings
    for (let i = 0; i < state.shockwaves.length; i += 1) {
      const sw = state.shockwaves[i];
      const alpha = clamp(sw.life, 0, 1);

      ctx.globalAlpha = alpha * 0.5;
      ctx.strokeStyle = "#e84a18";
      ctx.lineWidth = 4.5 * alpha + 1.2;
      ctx.beginPath();
      ctx.arc(sw.x, sw.y, sw.radius, 0, Math.PI * 2);
      ctx.stroke();

      ctx.globalAlpha = alpha * 0.86;
      ctx.strokeStyle = "#ffd27d";
      ctx.lineWidth = 1.6 * alpha + 0.6;
      ctx.beginPath();
      ctx.arc(sw.x, sw.y, Math.max(2, sw.radius - 4), 0, Math.PI * 2);
      ctx.stroke();
    }

    // Fine volcanic ash motes
    ctx.globalCompositeOperation = "source-over";
    for (let i = 0; i < state.ashMotes.length; i += 1) {
      const m = state.ashMotes[i];
      ctx.save();
      ctx.translate(m.x, m.y);
      ctx.rotate(m.angle);
      ctx.globalAlpha = m.alpha;
      ctx.fillStyle = "#8a7968";
      ctx.fillRect(-m.size * 0.5, -m.size * 0.35, m.size, m.size * 0.7);
      ctx.restore();
    }

    // Multi-depth rising forge ember streaks
    ctx.globalCompositeOperation = "lighter";
    ctx.globalAlpha = 1;
    const step = dt > 0 ? dt : 0.016;
    for (let i = 0; i < state.embers.length; i += 1) {
      const e = state.embers[i];
      const progress = clamp(e.life / e.maxLife, 0, 1);
      const sway = Math.sin(t * e.swayFreq + e.phase) * e.swayAmp * 0.45;
      const vx = e.vxBase + sway + state.windOffset * (0.45 + e.depth * 0.7);
      const tailX = e.x - vx * step * 3.4;
      const tailY = e.y + e.vy * step * 3.4;

      ctx.strokeStyle = emberColor(progress, e.heat);
      ctx.lineWidth = e.size;
      ctx.beginPath();
      ctx.moveTo(tailX, tailY);
      ctx.lineTo(e.x, e.y);
      ctx.stroke();
    }

    // Interactive burst sparks
    for (let i = 0; i < state.burstEmbers.length; i += 1) {
      const b = state.burstEmbers[i];
      const progress = clamp(b.life / b.maxLife, 0, 1);
      const sway = Math.sin(t * 4.5 + b.swayPhase) * 16;
      const vx = b.vx + sway + state.windOffset;
      const tailX = b.x - vx * 0.032;
      const tailY = b.y - b.vy * 0.032;

      ctx.strokeStyle = emberColor(progress * 0.9, 1);
      ctx.lineWidth = b.size * (1 - progress * 0.4);
      ctx.beginPath();
      ctx.moveTo(tailX, tailY);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
    }

    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = "source-over";
  }

  function isMagmaActive() {
    return document.body.dataset.theme === "magma";
  }

  function loop(timestamp) {
    if (!state.running || !isMagmaActive() || document.hidden || state.reducedMotion) {
      stopLoopOnly();
      return;
    }
    if (!state.lastTime) state.lastTime = timestamp;
    const rawDt = (timestamp - state.lastTime) / 1000;
    state.lastTime = timestamp;
    const dt = clamp(rawDt, 0.001, 0.05);

    updateSimulation(dt);
    drawFrame(dt);

    state.rafId = window.requestAnimationFrame(loop);
  }

  function start() {
    if (!isMagmaActive() || document.hidden) {
      if (!isMagmaActive()) stop();
      else stopLoopOnly();
      return;
    }
    resize();

    if (state.reducedMotion) {
      stopLoopOnly();
      drawFrame(0);
      return;
    }

    if (state.running) return;
    state.running = true;
    state.lastTime = 0;
    state.rafId = window.requestAnimationFrame(loop);
  }

  function stopLoopOnly() {
    if (state.rafId) {
      window.cancelAnimationFrame(state.rafId);
      state.rafId = 0;
    }
    state.running = false;
    state.lastTime = 0;
  }

  function stop() {
    stopLoopOnly();
    state.shockwaves = [];
    state.burstEmbers = [];
  }

  function syncLifecycle() {
    if (isMagmaActive() && !document.hidden) {
      start();
    } else if (isMagmaActive() && document.hidden) {
      stopLoopOnly();
    } else {
      stop();
    }
  }

  function isInteractiveTarget(target) {
    if (!target || typeof target.closest !== "function") return false;
    return Boolean(
      target.closest("a, button, dialog, input, select, textarea, .bar, .quick, .pillars-strip, .site-footer")
    );
  }

  if (heroEl) {
    heroEl.addEventListener("pointerdown", (event) => {
      if (!isMagmaActive() || state.reducedMotion || isInteractiveTarget(event.target)) return;
      if (event.button !== undefined && event.button !== 0 && event.pointerType === "mouse") return;
      state.pointerDown = true;
      state.pointerId = event.pointerId;
      state.pointerStartX = event.clientX;
      state.pointerStartY = event.clientY;
      state.pointerLastX = event.clientX;
      state.pointerMoved = 0;
    });

    window.addEventListener("pointermove", (event) => {
      if (!state.pointerDown || event.pointerId !== state.pointerId) return;
      const dx = event.clientX - state.pointerLastX;
      const totalDx = event.clientX - state.pointerStartX;
      const totalDy = event.clientY - state.pointerStartY;
      state.pointerLastX = event.clientX;
      state.pointerMoved = Math.max(state.pointerMoved, Math.hypot(totalDx, totalDy));

      if (event.pointerType !== "touch" || Math.abs(totalDx) > Math.abs(totalDy) * 1.15) {
        state.windTarget = clamp(state.windTarget + dx * 1.6, -110, 110);
      }
    }, { passive: true });

    function finishPointer(event) {
      if (!state.pointerDown || event.pointerId !== state.pointerId) return;
      const moved = state.pointerMoved;
      const x = event.clientX;
      const y = event.clientY;
      state.pointerDown = false;
      state.pointerId = null;

      if (
        event.type === "pointerup" &&
        moved < 10 &&
        isMagmaActive() &&
        !state.reducedMotion &&
        !isInteractiveTarget(event.target)
      ) {
        const rect = canvas.getBoundingClientRect();
        triggerShockwave(x - rect.left, y - rect.top);
      }
    }

    window.addEventListener("pointerup", finishPointer);
    window.addEventListener("pointercancel", finishPointer);
  }

  let resizeTimer = 0;
  window.addEventListener("resize", () => {
    if (!isMagmaActive()) return;
    window.clearTimeout(resizeTimer);
    resizeTimer = window.setTimeout(() => {
      if (!isMagmaActive()) return;
      resize();
      if (state.reducedMotion && !document.hidden) {
        drawFrame(0);
      }
    }, 90);
  });

  document.addEventListener("festival-theme-change", syncLifecycle);
  document.addEventListener("visibilitychange", syncLifecycle);

  if (reducedMotionQuery && typeof reducedMotionQuery.addEventListener === "function") {
    reducedMotionQuery.addEventListener("change", (event) => {
      state.reducedMotion = event.matches;
      syncLifecycle();
    });
  }

  syncLifecycle();
})();
