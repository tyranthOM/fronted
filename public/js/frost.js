(() => {
  "use strict";

  const canvas = document.getElementById("frost-canvas");
  const hero = document.getElementById("main-stage");
  if (!canvas || !hero) {
    window.FrostCanvas = {
      start() {},
      stop() {},
      isRunning() {
        return false;
      }
    };
    return;
  }

  const ctx = canvas.getContext("2d", { alpha: true });
  if (!ctx) {
    window.FrostCanvas = {
      start() {},
      stop() {},
      isRunning() {
        return false;
      }
    };
    return;
  }

  const reducedMotionQuery = window.matchMedia
    ? window.matchMedia("(prefers-reduced-motion: reduce)")
    : null;

  let width = 0;
  let height = 0;
  let dpr = 1;
  let rafId = 0;
  let active = false;
  let lastTimestamp = 0;
  let elapsed = 0;

  let haloX = 0;
  let haloY = 0;
  let haloR = 190;

  let windTarget = 8;
  let windCurrent = 8;
  let pointerDown = false;
  let pointerId = null;
  let pointerStartX = 0;
  let pointerStartY = 0;
  let pointerLastX = 0;
  let pointerDragged = false;

  let particles = [];
  const blooms = [];
  let ridgeCanvas = null;

  function clamp(value, min, max) {
    return value < min ? min : value > max ? max : value;
  }

  function easeOutCubic(t) {
    const inv = 1 - t;
    return 1 - inv * inv * inv;
  }

  function mulberry32(seed) {
    let a = seed >>> 0;
    return () => {
      a = (a + 0x6d2b79f5) >>> 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function prefersReducedMotion() {
    return Boolean(reducedMotionQuery && reducedMotionQuery.matches);
  }

  function measureHaloAnchor() {
    const heroRect = hero.getBoundingClientRect();
    const maxSafeR = Math.max(108, Math.min(height * 0.37, width * 0.34));
    const wordmark = hero.querySelector(".hero-wordmark img") || hero.querySelector(".hero-wordmark");
    if (wordmark) {
      const wmRect = wordmark.getBoundingClientRect();
      if (wmRect.width > 0 && wmRect.height > 0) {
        haloX = wmRect.left - heroRect.left + wmRect.width * 0.5;
        haloY = wmRect.top - heroRect.top + wmRect.height * 0.5;
        haloR = clamp(Math.min(wmRect.width * 0.44, maxSafeR), 108, 260);
        return;
      }
    }
    haloX = width * 0.5;
    haloY = height * 0.42;
    haloR = clamp(maxSafeR, 108, 250);
  }

  function generateRidgeLayer(offCtx, seed, maxRise, valleyDepth, baseColors) {
    const rand = mulberry32(seed);
    const segments = clamp(Math.round(width / 115), 8, 16);
    const pts = [];
    for (let i = 0; i <= segments; i += 1) {
      const t = i / segments;
      const x = t * width;
      const edgeBias = Math.pow(Math.abs(t * 2 - 1), 1.35);
      const peakShape = i % 2 === 0 ? 0.55 + rand() * 0.45 : 0.16 + rand() * 0.36;
      const rise = maxRise * (0.28 + edgeBias * 0.72) * peakShape - (1 - edgeBias) * valleyDepth;
      const y = height - Math.max(8, rise);
      pts.push({ x, y });
    }

    for (let i = 0; i < pts.length - 1; i += 1) {
      const a = pts[i];
      const b = pts[i + 1];
      const midX = (a.x + b.x) * 0.5 + (rand() - 0.5) * 18;
      const peak = a.y < b.y ? a : b;
      const valley = a.y < b.y ? b : a;
      const facetY = peak.y + (valley.y - peak.y) * (0.35 + rand() * 0.35);

      offCtx.beginPath();
      offCtx.moveTo(a.x, height + 2);
      offCtx.lineTo(a.x, a.y);
      offCtx.lineTo(midX, facetY);
      offCtx.lineTo(b.x, b.y);
      offCtx.lineTo(b.x, height + 2);
      offCtx.closePath();
      offCtx.fillStyle = baseColors.base;
      offCtx.fill();

      // Sunlit crystal facet (light from upper-left)
      offCtx.beginPath();
      if (a.y < b.y) {
        offCtx.moveTo(a.x, a.y);
        offCtx.lineTo(midX, facetY);
        offCtx.lineTo(a.x + (b.x - a.x) * 0.16, height + 2);
        offCtx.lineTo(a.x, height + 2);
      } else {
        offCtx.moveTo(a.x, a.y);
        offCtx.lineTo(b.x, b.y);
        offCtx.lineTo(midX, facetY);
      }
      offCtx.closePath();
      offCtx.fillStyle = baseColors.lit;
      offCtx.fill();

      // Shaded right facet
      offCtx.beginPath();
      if (a.y < b.y) {
        offCtx.moveTo(a.x, a.y);
        offCtx.lineTo(b.x, b.y);
        offCtx.lineTo(b.x, height + 2);
        offCtx.lineTo(midX, facetY);
      } else {
        offCtx.moveTo(b.x, b.y);
        offCtx.lineTo(b.x, height + 2);
        offCtx.lineTo(midX, facetY);
      }
      offCtx.closePath();
      offCtx.fillStyle = baseColors.shade;
      offCtx.fill();

      // Crisp specular crest highlight
      offCtx.beginPath();
      offCtx.moveTo(a.x, a.y);
      offCtx.lineTo(b.x, b.y);
      offCtx.strokeStyle = baseColors.rim;
      offCtx.lineWidth = 1;
      offCtx.stroke();
    }
  }

  function buildCornerFrost(offCtx) {
    const cornerSpan = clamp(width * 0.16, 90, 210);
    const cornerHeight = clamp(height * 0.24, 90, 190);
    const shards = [
      { pts: [[0, height], [0, height - cornerHeight * 0.92], [cornerSpan * 0.26, height - cornerHeight * 0.44], [cornerSpan * 0.48, height]], fill: "rgba(255, 255, 255, 0.24)", stroke: "rgba(255, 255, 255, 0.56)" },
      { pts: [[0, height], [cornerSpan * 0.16, height - cornerHeight * 0.56], [cornerSpan * 0.72, height - cornerHeight * 0.14], [cornerSpan * 0.96, height]], fill: "rgba(123, 192, 216, 0.16)", stroke: "rgba(61, 143, 176, 0.22)" },
      { pts: [[width, height], [width, height - cornerHeight * 0.88], [width - cornerSpan * 0.28, height - cornerHeight * 0.42], [width - cornerSpan * 0.52, height]], fill: "rgba(255, 255, 255, 0.22)", stroke: "rgba(255, 255, 255, 0.54)" },
      { pts: [[width, height], [width - cornerSpan * 0.18, height - cornerHeight * 0.52], [width - cornerSpan * 0.74, height - cornerHeight * 0.12], [width - cornerSpan, height]], fill: "rgba(123, 192, 216, 0.16)", stroke: "rgba(61, 143, 176, 0.22)" }
    ];

    for (let i = 0; i < shards.length; i += 1) {
      const shard = shards[i];
      offCtx.beginPath();
      offCtx.moveTo(shard.pts[0][0], shard.pts[0][1]);
      for (let j = 1; j < shard.pts.length; j += 1) {
        offCtx.lineTo(shard.pts[j][0], shard.pts[j][1]);
      }
      offCtx.closePath();
      offCtx.fillStyle = shard.fill;
      offCtx.fill();
      offCtx.strokeStyle = shard.stroke;
      offCtx.lineWidth = 0.85;
      offCtx.stroke();
    }
  }

  function buildRidges() {
    if (width <= 0 || height <= 0) return;
    ridgeCanvas = document.createElement("canvas");
    ridgeCanvas.width = Math.round(width * dpr);
    ridgeCanvas.height = Math.round(height * dpr);
    const offCtx = ridgeCanvas.getContext("2d");
    if (!offCtx) return;
    offCtx.setTransform(dpr, 0, 0, dpr, 0, 0);

    // Distant pale glacier range
    generateRidgeLayer(offCtx, 202611, Math.min(height * 0.21, 152), Math.min(height * 0.04, 24), {
      base: "rgba(211, 231, 242, 0.62)",
      lit: "rgba(243, 249, 252, 0.62)",
      shade: "rgba(156, 198, 220, 0.34)",
      rim: "rgba(255, 255, 255, 0.68)"
    });

    // Mid crystalline ridge
    generateRidgeLayer(offCtx, 419203, Math.min(height * 0.145, 108), Math.min(height * 0.025, 18), {
      base: "rgba(179, 213, 230, 0.68)",
      lit: "rgba(227, 241, 248, 0.70)",
      shade: "rgba(111, 168, 196, 0.38)",
      rim: "rgba(255, 255, 255, 0.78)"
    });

    // Foreground ice shelf blending seamlessly into #dcecf4 strip
    generateRidgeLayer(offCtx, 731849, Math.min(height * 0.075, 58), 6, {
      base: "rgba(205, 228, 240, 0.85)",
      lit: "rgba(238, 246, 250, 0.82)",
      shade: "rgba(133, 184, 208, 0.30)",
      rim: "rgba(255, 255, 255, 0.88)"
    });

    const seamGrad = offCtx.createLinearGradient(0, height - 30, 0, height);
    seamGrad.addColorStop(0, "rgba(220, 236, 244, 0)");
    seamGrad.addColorStop(1, "rgba(220, 236, 244, 0.92)");
    offCtx.fillStyle = seamGrad;
    offCtx.fillRect(0, height - 30, width, 30);

    buildCornerFrost(offCtx);
  }

  function createParticles() {
    const targetCount = clamp(Math.round((width * height) / 14500), 46, 94);
    const rand = mulberry32(88421);
    particles = [];
    for (let i = 0; i < targetCount; i += 1) {
      const roll = rand();
      const layer = roll < 0.54 ? 0 : roll < 0.84 ? 1 : 2;
      const radius =
        layer === 0
          ? 0.9 + rand() * 0.9
          : layer === 1
            ? 2.6 + rand() * 2.1
            : 5.5 + rand() * 4.2;
      const speedY =
        layer === 0
          ? 10 + rand() * 11
          : layer === 1
            ? 19 + rand() * 14
            : 29 + rand() * 16;
      particles.push({
        layer,
        x: rand() * width,
        y: rand() * height,
        radius,
        speedY,
        swayAmp: layer === 0 ? 5 + rand() * 8 : 10 + rand() * 16,
        swayFreq: 0.4 + rand() * 0.65,
        phase: rand() * Math.PI * 2,
        rot: rand() * Math.PI * 2,
        rotSpeed: (rand() < 0.5 ? -1 : 1) * (0.14 + rand() * 0.34),
        alpha: layer === 0 ? 0.52 + rand() * 0.38 : layer === 1 ? 0.58 + rand() * 0.3 : 0.5 + rand() * 0.32
      });
    }
  }

  function resize() {
    const rect = hero.getBoundingClientRect();
    width = Math.max(1, Math.round(rect.width));
    height = Math.max(1, Math.round(rect.height));
    dpr = Math.min(Math.round((window.devicePixelRatio || 1) * 100) / 100, 2);
    if (dpr < 1) dpr = 1;

    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    measureHaloAnchor();
    buildRidges();
    createParticles();

    if (active && prefersReducedMotion()) {
      renderFrame(0);
    }
  }

  function drawParhelionGlint(x, y, armX, armY, alpha) {
    ctx.save();
    ctx.translate(x, y);

    const glow = ctx.createRadialGradient(0, 0, 0, 0, 0, armX * 0.9);
    glow.addColorStop(0, `rgba(255, 255, 255, ${0.85 * alpha})`);
    glow.addColorStop(0.32, `rgba(168, 216, 235, ${0.28 * alpha})`);
    glow.addColorStop(1, "rgba(123, 192, 216, 0)");
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(0, 0, armX * 0.9, 0, Math.PI * 2);
    ctx.fill();

    // Horizontal razor flare
    const hGrad = ctx.createLinearGradient(-armX, 0, armX, 0);
    hGrad.addColorStop(0, "rgba(123, 192, 216, 0)");
    hGrad.addColorStop(0.42, `rgba(255, 255, 255, ${0.78 * alpha})`);
    hGrad.addColorStop(0.5, `rgba(255, 255, 255, ${0.98 * alpha})`);
    hGrad.addColorStop(0.58, `rgba(255, 255, 255, ${0.78 * alpha})`);
    hGrad.addColorStop(1, "rgba(123, 192, 216, 0)");
    ctx.strokeStyle = hGrad;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(-armX, 0);
    ctx.lineTo(armX, 0);
    ctx.stroke();

    // Vertical razor flare
    const vGrad = ctx.createLinearGradient(0, -armY, 0, armY);
    vGrad.addColorStop(0, "rgba(123, 192, 216, 0)");
    vGrad.addColorStop(0.42, `rgba(255, 255, 255, ${0.72 * alpha})`);
    vGrad.addColorStop(0.5, `rgba(255, 255, 255, ${0.95 * alpha})`);
    vGrad.addColorStop(0.58, `rgba(255, 255, 255, ${0.72 * alpha})`);
    vGrad.addColorStop(1, "rgba(123, 192, 216, 0)");
    ctx.strokeStyle = vGrad;
    ctx.lineWidth = 1.15;
    ctx.beginPath();
    ctx.moveTo(0, -armY);
    ctx.lineTo(0, armY);
    ctx.stroke();

    ctx.restore();
  }

  function drawHalo(time) {
    const breath = 1 + Math.sin(time * 0.36) * 0.014;
    const pulse = 0.86 + Math.sin(time * 0.54) * 0.14;
    const r = haloR * breath;
    const cy = haloY + Math.sin(time * 0.28) * 2.4;

    ctx.save();

    // Subtle soft atmospheric wash behind wordmark
    const centerWash = ctx.createRadialGradient(haloX, cy, r * 0.1, haloX, cy, r * 1.15);
    centerWash.addColorStop(0, "rgba(255, 255, 255, 0.36)");
    centerWash.addColorStop(0.55, "rgba(238, 246, 250, 0.16)");
    centerWash.addColorStop(1, "rgba(184, 216, 232, 0)");
    ctx.fillStyle = centerWash;
    ctx.beginPath();
    ctx.arc(haloX, cy, r * 1.15, 0, Math.PI * 2);
    ctx.fill();

    // Horizontal parhelic circle line (fades around edges)
    const lineSpan = r * 1.68;
    const lineGrad = ctx.createLinearGradient(haloX - lineSpan, cy, haloX + lineSpan, cy);
    lineGrad.addColorStop(0, "rgba(255, 255, 255, 0)");
    lineGrad.addColorStop(0.24, `rgba(255, 255, 255, ${0.42 * pulse})`);
    lineGrad.addColorStop(0.5, "rgba(255, 255, 255, 0.06)");
    lineGrad.addColorStop(0.76, `rgba(255, 255, 255, ${0.42 * pulse})`);
    lineGrad.addColorStop(1, "rgba(255, 255, 255, 0)");
    ctx.strokeStyle = lineGrad;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(haloX - lineSpan, cy);
    ctx.lineTo(haloX + lineSpan, cy);
    ctx.stroke();

    // Main 22-degree circular ice halo (broad soft sheen + crisp hairline rings)
    ctx.beginPath();
    ctx.arc(haloX, cy, r, 0, Math.PI * 2);
    ctx.strokeStyle = `rgba(255, 255, 255, ${0.22 * pulse})`;
    ctx.lineWidth = 12;
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(haloX, cy, r, 0, Math.PI * 2);
    ctx.strokeStyle = `rgba(255, 255, 255, ${0.76 * pulse})`;
    ctx.lineWidth = 1.4;
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(haloX, cy, r * 0.968, 0, Math.PI * 2);
    ctx.strokeStyle = `rgba(61, 143, 176, ${0.19 * pulse})`;
    ctx.lineWidth = 0.85;
    ctx.stroke();

    // Subtle upper tangent arc
    ctx.beginPath();
    ctx.arc(haloX, cy + r * 0.22, r * 1.18, -Math.PI * 0.72, -Math.PI * 0.28);
    ctx.strokeStyle = `rgba(255, 255, 255, ${0.5 * pulse})`;
    ctx.lineWidth = 1.25;
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(haloX, cy + r * 0.22, r * 1.18, -Math.PI * 0.68, -Math.PI * 0.32);
    ctx.strokeStyle = `rgba(61, 143, 176, ${0.14 * pulse})`;
    ctx.lineWidth = 0.75;
    ctx.stroke();

    // Slowly counter-rotating 6-fold geometric crystal ring
    ctx.save();
    ctx.translate(haloX, cy);
    ctx.rotate(-time * 0.022);
    const innerR = r * 0.76;
    ctx.strokeStyle = `rgba(61, 143, 176, ${0.14 * pulse})`;
    ctx.lineWidth = 0.8;
    ctx.setLineDash([12, 16]);
    ctx.beginPath();
    ctx.arc(0, 0, innerR, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);

    for (let i = 0; i < 6; i += 1) {
      const a = (i * Math.PI) / 3;
      const tx = Math.cos(a) * innerR;
      const ty = Math.sin(a) * innerR;
      ctx.save();
      ctx.translate(tx, ty);
      ctx.rotate(a);
      ctx.beginPath();
      ctx.moveTo(-4, 0);
      ctx.lineTo(0, -2.5);
      ctx.lineTo(4, 0);
      ctx.lineTo(0, 2.5);
      ctx.closePath();
      ctx.fillStyle = `rgba(255, 255, 255, ${0.52 * pulse})`;
      ctx.fill();
      ctx.strokeStyle = `rgba(61, 143, 176, ${0.22 * pulse})`;
      ctx.lineWidth = 0.6;
      ctx.stroke();
      ctx.restore();
    }
    ctx.restore();

    // 4 cardinal parhelion glints (left/right strongest like real sundogs)
    drawParhelionGlint(haloX - r, cy, 34, 20, pulse * 0.95);
    drawParhelionGlint(haloX + r, cy, 34, 20, pulse * 0.95);
    drawParhelionGlint(haloX, cy - r, 22, 14, pulse * 0.72);
    drawParhelionGlint(haloX, cy + r, 20, 12, pulse * 0.56);

    ctx.restore();
  }

  function drawCrystalGlyph(x, y, radius, rot, alpha, detailed) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rot);

    ctx.lineCap = "round";
    for (let pass = 0; pass < 2; pass += 1) {
      ctx.beginPath();
      for (let i = 0; i < 6; i += 1) {
        const a = (i * Math.PI) / 3;
        const cos = Math.cos(a);
        const sin = Math.sin(a);
        ctx.moveTo(0, 0);
        ctx.lineTo(cos * radius, sin * radius);

        const bPos = radius * 0.62;
        const bLen = radius * (detailed ? 0.34 : 0.28);
        const bx = cos * bPos;
        const by = sin * bPos;

        const a1 = a + Math.PI / 3;
        const a2 = a - Math.PI / 3;
        ctx.moveTo(bx, by);
        ctx.lineTo(bx + Math.cos(a1) * bLen, by + Math.sin(a1) * bLen);
        ctx.moveTo(bx, by);
        ctx.lineTo(bx + Math.cos(a2) * bLen, by + Math.sin(a2) * bLen);

        if (detailed) {
          const innerPos = radius * 0.34;
          const innerLen = radius * 0.2;
          const ix = cos * innerPos;
          const iy = sin * innerPos;
          ctx.moveTo(ix, iy);
          ctx.lineTo(ix + Math.cos(a1) * innerLen, iy + Math.sin(a1) * innerLen);
          ctx.moveTo(ix, iy);
          ctx.lineTo(ix + Math.cos(a2) * innerLen, iy + Math.sin(a2) * innerLen);
        }
      }

      if (pass === 0) {
        ctx.strokeStyle = `rgba(43, 121, 154, ${0.48 * alpha})`;
        ctx.lineWidth = detailed ? 2.2 : 1.65;
      } else {
        ctx.strokeStyle = `rgba(255, 255, 255, ${0.94 * alpha})`;
        ctx.lineWidth = detailed ? 1.05 : 0.82;
      }
      ctx.stroke();
    }

    ctx.restore();
  }

  function updateAndDrawParticles(dt, time) {
    windCurrent += (windTarget - windCurrent) * Math.min(dt * 2.4, 1);
    if (!pointerDown) {
      windTarget += (8 - windTarget) * Math.min(dt * 0.32, 1);
    }

    const pad = 24;
    for (let i = 0; i < particles.length; i += 1) {
      const p = particles[i];
      if (dt > 0) {
        const depthMul = p.layer === 0 ? 0.45 : p.layer === 1 ? 0.78 : 1.15;
        const sway = Math.sin(time * p.swayFreq + p.phase) * p.swayAmp;
        p.x += (windCurrent * depthMul + sway * 0.35) * dt;
        p.y += p.speedY * dt;
        p.rot += p.rotSpeed * dt;

        if (p.y > height + pad) {
          p.y = -pad;
          p.x = ((p.x + width) % (width + pad * 2)) - pad;
        }
        if (p.x > width + pad) p.x = -pad;
        if (p.x < -pad) p.x = width + pad;
      }

      if (p.layer === 0) {
        const twinkle = 0.55 + 0.45 * Math.sin(time * (1.8 + p.swayFreq) + p.phase * 2.3);
        const a = p.alpha * twinkle;
        ctx.fillStyle = `rgba(43, 121, 154, ${0.36 * a})`;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.radius * 1.55, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = `rgba(255, 255, 255, ${0.98 * a})`;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
        ctx.fill();
      } else {
        drawCrystalGlyph(p.x, p.y, p.radius, p.rot, p.alpha, p.layer === 2);
      }
    }
  }

  function traceFractalSnowflake(grow, radius, branchRatio) {
    const mainLen = radius * grow;
    const hexR = radius * 0.19 * clamp(grow * 1.6, 0, 1);

    ctx.beginPath();
    // Etched inner hexagonal core
    if (hexR > 1.2) {
      for (let i = 0; i < 6; i += 1) {
        const a = (i * Math.PI) / 3;
        const hx = Math.cos(a) * hexR;
        const hy = Math.sin(a) * hexR;
        if (i === 0) ctx.moveTo(hx, hy);
        else ctx.lineTo(hx, hy);
      }
      ctx.closePath();
    }

    const tiers = [
      { pos: 0.34, lenFactor: 0.24 },
      { pos: 0.6, lenFactor: branchRatio * 0.68 },
      { pos: 0.82, lenFactor: 0.22 }
    ];

    for (let i = 0; i < 6; i += 1) {
      const a = (i * Math.PI) / 3;
      const cos = Math.cos(a);
      const sin = Math.sin(a);
      const aLeft = a + Math.PI / 3;
      const aRight = a - Math.PI / 3;

      ctx.moveTo(0, 0);
      ctx.lineTo(cos * mainLen, sin * mainLen);

      for (let t = 0; t < tiers.length; t += 1) {
        const tier = tiers[t];
        if (grow <= tier.pos) continue;
        const localGrow = easeOutCubic(clamp((grow - tier.pos) / (1 - tier.pos * 0.65), 0, 1));
        const px = cos * radius * tier.pos;
        const py = sin * radius * tier.pos;
        const bLen = radius * tier.lenFactor * localGrow;

        const lx = px + Math.cos(aLeft) * bLen;
        const ly = py + Math.sin(aLeft) * bLen;
        const rx = px + Math.cos(aRight) * bLen;
        const ry = py + Math.sin(aRight) * bLen;

        ctx.moveTo(px, py);
        ctx.lineTo(lx, ly);
        ctx.moveTo(px, py);
        ctx.lineTo(rx, ry);

        // Tertiary fractal barbs on the primary middle branch
        if (t === 1 && localGrow > 0.45) {
          const subGrow = clamp((localGrow - 0.45) / 0.55, 0, 1);
          const subLen = bLen * 0.36 * subGrow;
          const midLx = px + Math.cos(aLeft) * bLen * 0.58;
          const midLy = py + Math.sin(aLeft) * bLen * 0.58;
          const midRx = px + Math.cos(aRight) * bLen * 0.58;
          const midRy = py + Math.sin(aRight) * bLen * 0.58;

          ctx.moveTo(midLx, midLy);
          ctx.lineTo(midLx + cos * subLen, midLy + sin * subLen);
          ctx.moveTo(midRx, midRy);
          ctx.lineTo(midRx + cos * subLen, midRy + sin * subLen);
        }
      }
    }
  }

  function updateAndDrawBlooms(dt) {
    for (let i = blooms.length - 1; i >= 0; i -= 1) {
      const b = blooms[i];
      b.age += dt;
      if (b.age >= b.life) {
        blooms.splice(i, 1);
        continue;
      }

      const grow = easeOutCubic(clamp(b.age / 0.48, 0, 1));
      const fadeIn = clamp(b.age / 0.14, 0, 1);
      const fadeOut = b.age > 1.25 ? clamp(1 - (b.age - 1.25) / (b.life - 1.25), 0, 1) : 1;
      const alpha = fadeIn * fadeOut;
      const sublimateScale = 1 + clamp((b.age - 0.6) / b.life, 0, 1) * 0.08;
      const rot = b.rot + b.rotSpeed * b.age;

      ctx.save();
      ctx.translate(b.x, b.y);
      ctx.rotate(rot);
      ctx.scale(sublimateScale, sublimateScale);
      ctx.lineCap = "round";
      ctx.lineJoin = "round";

      // Subtle cool halo glow behind etched crystal
      const aura = ctx.createRadialGradient(0, 0, 0, 0, 0, b.radius * 1.15);
      aura.addColorStop(0, `rgba(255, 255, 255, ${0.42 * alpha})`);
      aura.addColorStop(1, "rgba(168, 216, 235, 0)");
      ctx.fillStyle = aura;
      ctx.beginPath();
      ctx.arc(0, 0, b.radius * 1.15, 0, Math.PI * 2);
      ctx.fill();

      // Cool deep steel-ice etched outline
      traceFractalSnowflake(grow, b.radius, b.branchRatio);
      ctx.strokeStyle = `rgba(19, 61, 84, ${0.46 * alpha})`;
      ctx.lineWidth = 2.6;
      ctx.stroke();

      // Crisp ice-white inner core
      traceFractalSnowflake(grow, b.radius, b.branchRatio);
      ctx.strokeStyle = `rgba(255, 255, 255, ${0.95 * alpha})`;
      ctx.lineWidth = 1.15;
      ctx.stroke();

      // Center diamond glint
      ctx.fillStyle = `rgba(255, 255, 255, ${0.95 * alpha})`;
      ctx.beginPath();
      ctx.arc(0, 0, 2.2, 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();
    }
  }

  function renderFrame(dt) {
    ctx.clearRect(0, 0, width, height);
    drawHalo(elapsed);
    if (ridgeCanvas) {
      ctx.drawImage(ridgeCanvas, 0, 0, width, height);
    }
    updateAndDrawParticles(dt, elapsed);
    updateAndDrawBlooms(dt);
  }

  function loop(timestamp) {
    if (!active || document.hidden || prefersReducedMotion()) {
      rafId = 0;
      return;
    }

    if (!lastTimestamp) lastTimestamp = timestamp;
    const dt = clamp((timestamp - lastTimestamp) / 1000, 0, 0.05);
    lastTimestamp = timestamp;
    elapsed += dt;

    renderFrame(dt);
    rafId = window.requestAnimationFrame(loop);
  }

  function spawnBloom(clientX, clientY) {
    if (!active || prefersReducedMotion()) return;
    const rect = hero.getBoundingClientRect();
    const x = clientX - rect.left;
    const y = clientY - rect.top;
    if (x < 0 || x > width || y < 0 || y > height) return;

    if (blooms.length >= 8) {
      blooms.shift();
    }
    blooms.push({
      x,
      y,
      radius: 34 + Math.random() * 24,
      age: 0,
      life: 2.6,
      rot: Math.random() * Math.PI * 2,
      rotSpeed: (Math.random() < 0.5 ? -1 : 1) * (0.14 + Math.random() * 0.16),
      branchRatio: 0.48 + Math.random() * 0.16
    });
  }

  function isInteractiveTarget(target) {
    if (!target || typeof target.closest !== "function") return false;
    return Boolean(
      target.closest("a, button, dialog, .bar, .quick, .pillars-strip, .site-footer")
    );
  }

  function onPointerDown(event) {
    if (!active || prefersReducedMotion()) return;
    if (event.button !== undefined && event.button !== 0) return;
    if (isInteractiveTarget(event.target)) return;
    pointerDown = true;
    pointerId = event.pointerId;
    pointerStartX = event.clientX;
    pointerStartY = event.clientY;
    pointerLastX = event.clientX;
    pointerDragged = false;
  }

  function onPointerMove(event) {
    if (!pointerDown || event.pointerId !== pointerId) return;
    const dx = event.clientX - pointerLastX;
    pointerLastX = event.clientX;
    const totalMove = Math.hypot(event.clientX - pointerStartX, event.clientY - pointerStartY);
    if (totalMove >= 8) {
      pointerDragged = true;
    }
    if (Math.abs(event.clientX - pointerStartX) > 6) {
      windTarget = clamp(windTarget + dx * 0.55, -90, 90);
    }
  }

  function onPointerUp(event) {
    if (!pointerDown || event.pointerId !== pointerId) return;
    const wasDrag = pointerDragged;
    pointerDown = false;
    pointerId = null;
    if (!wasDrag && !isInteractiveTarget(event.target)) {
      spawnBloom(event.clientX, event.clientY);
    }
  }

  function onPointerCancel(event) {
    if (event.pointerId === pointerId) {
      pointerDown = false;
      pointerId = null;
      pointerDragged = false;
    }
  }

  function onVisibilityChange() {
    if (!active) return;
    if (document.hidden) {
      if (rafId) {
        window.cancelAnimationFrame(rafId);
        rafId = 0;
      }
      lastTimestamp = 0;
    } else if (!prefersReducedMotion() && !rafId) {
      lastTimestamp = 0;
      rafId = window.requestAnimationFrame(loop);
    }
  }

  function onReducedMotionChange() {
    if (!active) return;
    if (prefersReducedMotion()) {
      if (rafId) {
        window.cancelAnimationFrame(rafId);
        rafId = 0;
      }
      blooms.length = 0;
      if (!document.hidden) renderFrame(0);
    } else if (!document.hidden && !rafId) {
      lastTimestamp = 0;
      rafId = window.requestAnimationFrame(loop);
    }
  }

  let resizeTimer = 0;
  function onResize() {
    if (!active) return;
    window.clearTimeout(resizeTimer);
    resizeTimer = window.setTimeout(() => {
      if (!active) return;
      resize();
    }, 90);
  }

  function start() {
    if (active) return;
    active = true;
    resize();
    renderFrame(0);

    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(() => {
        if (!active) return;
        measureHaloAnchor();
        if (prefersReducedMotion()) {
          renderFrame(0);
        }
      });
    }

    if (!prefersReducedMotion() && !document.hidden) {
      lastTimestamp = 0;
      rafId = window.requestAnimationFrame(loop);
    }
  }

  function stop() {
    if (!active) return;
    active = false;
    if (rafId) {
      window.cancelAnimationFrame(rafId);
      rafId = 0;
    }
    blooms.length = 0;
    pointerDown = false;
    pointerId = null;
    pointerDragged = false;
    lastTimestamp = 0;
    // Leave last frame frozen while CSS fades canvas opacity to 0 (0% rAF).
  }

  hero.addEventListener("pointerdown", onPointerDown);
  window.addEventListener("pointermove", onPointerMove, { passive: true });
  window.addEventListener("pointerup", onPointerUp, { passive: true });
  window.addEventListener("pointercancel", onPointerCancel, { passive: true });
  window.addEventListener("resize", onResize, { passive: true });
  document.addEventListener("visibilitychange", onVisibilityChange);
  if (reducedMotionQuery && typeof reducedMotionQuery.addEventListener === "function") {
    reducedMotionQuery.addEventListener("change", onReducedMotionChange);
  }

  document.addEventListener("festival-theme-change", () => {
    if (document.body.getAttribute("data-theme") === "frost") {
      start();
    } else {
      stop();
    }
  });

  if (document.body.getAttribute("data-theme") === "frost") {
    start();
  }

  window.FrostCanvas = {
    start,
    stop,
    isRunning() {
      return Boolean(rafId);
    }
  };
})();
