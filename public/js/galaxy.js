(() => {
  "use strict";

  const canvas = document.getElementById("galaxy-canvas");
  if (!canvas) return;
  const ctx = canvas.getContext("2d", { alpha: false });
  if (!ctx) return;

  const prefersReduced = window.matchMedia("(prefers-reduced-motion: reduce)");

  const ROLL_ANGLE = -0.21;
  const TILT_Y = 0.42;
  const COS_ROLL = Math.cos(ROLL_ANGLE);
  const SIN_ROLL = Math.sin(ROLL_ANGLE);
  const ROTATION_SPEED = 0.11;

  // Warm amber, champagne gold, copper, and slate-silver palette.
  const STAR_PALETTE = [
    [255, 245, 224], // warm white
    [255, 226, 174], // champagne
    [240, 186, 108], // soft amber
    [214, 134, 64],  // warm gold-bronze
    [164, 78, 36],   // deep copper
    [198, 214, 226]  // pale steel-silver outer stars
  ];

  const DUST_PALETTE = [
    "rgba(255, 212, 134, 0.18)",
    "rgba(224, 134, 54, 0.14)",
    "rgba(154, 62, 26, 0.115)",
    "rgba(148, 174, 194, 0.075)"
  ];

  function createGlowSprite(innerColor, midColor) {
    const size = 128;
    const off = document.createElement("canvas");
    off.width = size;
    off.height = size;
    const gctx = off.getContext("2d");
    const grad = gctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
    grad.addColorStop(0, innerColor);
    grad.addColorStop(0.42, midColor);
    grad.addColorStop(1, "rgba(0, 0, 0, 0)");
    gctx.fillStyle = grad;
    gctx.fillRect(0, 0, size, size);
    return off;
  }

  const dustSprites = DUST_PALETTE.map((c) => createGlowSprite(c, c.replace(/[\d.]+\)$/, "0.045)")));
  const coreSprite = createGlowSprite("rgba(255, 240, 204, 0.46)", "rgba(224, 138, 56, 0.18)");
  const haloSprite = createGlowSprite("rgba(148, 62, 24, 0.28)", "rgba(58, 22, 10, 0.1)");

  let width = 0;
  let height = 0;
  let dpr = 1;
  let radius = 0;
  let cx = 0;
  let cy = 0;
  let bgStars = [];
  let galaxyStars = [];
  let dustClouds = [];
  let rafId = null;
  let startTime = 0;
  let elapsed = 0;

  function randGaussian() {
    let u = 0;
    let v = 0;
    while (u === 0) u = Math.random();
    while (v === 0) v = Math.random();
    return Math.sqrt(-2.0 * Math.log(u)) * Math.cos(2.0 * Math.PI * v);
  }

  function resize() {
    const rect = canvas.getBoundingClientRect();
    width = Math.max(1, Math.floor(rect.width));
    height = Math.max(1, Math.floor(rect.height));
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = width * dpr;
    canvas.height = height * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    cx = width * 0.5;
    cy = height * 0.48;
    radius = Math.max(width, height) * 0.58;
  }

  function pickStarColor(normR) {
    if (normR < 0.18) {
      return Math.random() < 0.72 ? STAR_PALETTE[0] : STAR_PALETTE[1];
    }
    if (normR < 0.48) {
      const r = Math.random();
      if (r < 0.35) return STAR_PALETTE[0];
      if (r < 0.7) return STAR_PALETTE[1];
      return STAR_PALETTE[2];
    }
    if (normR < 0.78) {
      const r = Math.random();
      if (r < 0.32) return STAR_PALETTE[2];
      if (r < 0.68) return STAR_PALETTE[3];
      if (r < 0.88) return STAR_PALETTE[4];
      return STAR_PALETTE[5];
    }
    return Math.random() < 0.52 ? STAR_PALETTE[5] : STAR_PALETTE[4];
  }

  function seed() {
    const isSmall = width < 700;

    bgStars = [];
    const bgCount = isSmall ? 120 : 240;
    for (let i = 0; i < bgCount; i += 1) {
      const col = Math.random() < 0.25 ? STAR_PALETTE[5] : Math.random() < 0.65 ? STAR_PALETTE[0] : STAR_PALETTE[1];
      bgStars.push({
        x: Math.random() * width,
        y: Math.random() * height,
        r: 0.45 + Math.random() * 1.15,
        alpha: 0.22 + Math.random() * 0.62,
        phase: Math.random() * Math.PI * 2,
        speed: 0.45 + Math.random() * 1.1,
        rgb: col
      });
    }

    galaxyStars = [];
    const armCount = 2;
    const totalStars = isSmall ? 1200 : 2400;
    const spiralTwist = 4.35;

    for (let i = 0; i < totalStars; i += 1) {
      const isCoreBulge = i < totalStars * 0.2;
      let dist;
      let angle;
      let zOffset;

      if (isCoreBulge) {
        dist = Math.pow(Math.random(), 2.2) * radius * 0.3;
        angle = Math.random() * Math.PI * 2;
        zOffset = randGaussian() * radius * 0.045 * (1 - dist / (radius * 0.4));
      } else {
        const armIndex = i % armCount;
        const baseArm = (armIndex / armCount) * Math.PI * 2;
        const spur = i % 7 === 0 ? (Math.random() < 0.5 ? 0.5 : -0.44) : 0;
        const normR = Math.pow(Math.random(), 1.08);
        dist = radius * (0.07 + normR * 0.93);

        const spread = (0.16 + normR * 0.42) * randGaussian();
        const radialJitter = randGaussian() * radius * 0.022 * (0.35 + normR);
        dist = Math.max(4, dist + radialJitter);
        angle = baseArm + spur + normR * spiralTwist + spread;
        zOffset = randGaussian() * radius * 0.015 * (1 - normR * 0.55);
      }

      const normR = Math.min(1, dist / radius);
      const rgb = pickStarColor(normR);
      const size = isCoreBulge
        ? 0.75 + Math.random() * 1.5
        : Math.random() < 0.08
          ? 1.65 + Math.random() * 1.3
          : 0.65 + Math.random() * 1.25;

      galaxyStars.push({
        dist,
        angle,
        zOffset,
        size,
        rgb,
        alpha: isCoreBulge ? 0.56 + Math.random() * 0.4 : (0.48 + Math.random() * 0.48) * (1 - normR * 0.3),
        twinklePhase: Math.random() * Math.PI * 2,
        twinkleSpeed: 0.6 + Math.random() * 1.4,
        driftSpeed: 1 + (1 - normR) * 0.14
      });
    }

    dustClouds = [];
    const cloudCount = isSmall ? 105 : 190;
    for (let i = 0; i < cloudCount; i += 1) {
      const armIndex = i % armCount;
      const baseArm = (armIndex / armCount) * Math.PI * 2;
      const normR = 0.09 + Math.pow(Math.random(), 1.02) * 0.84;
      const dist = normR * radius;
      const angle = baseArm + normR * spiralTwist + randGaussian() * (0.16 + normR * 0.2);
      const spriteIdx = normR < 0.28 ? 0 : normR < 0.58 ? 1 : normR < 0.82 ? 2 : 3;
      const size = radius * (0.13 + Math.random() * 0.17) * (0.68 + normR * 0.55);

      dustClouds.push({
        dist,
        angle,
        size,
        sprite: dustSprites[spriteIdx],
        alpha: 0.55 + Math.random() * 0.4
      });
    }
  }

  function project(x, y, z) {
    const px = x;
    const py = y * TILT_Y + z;
    return [
      cx + px * COS_ROLL - py * SIN_ROLL,
      cy + px * SIN_ROLL + py * COS_ROLL
    ];
  }

  function drawFrame(tSeconds) {
    ctx.globalCompositeOperation = "source-over";
    const bgGrad = ctx.createRadialGradient(cx, cy, radius * 0.04, cx, cy, Math.max(width, height) * 0.85);
    bgGrad.addColorStop(0, "#1d0f08");
    bgGrad.addColorStop(0.36, "#100906");
    bgGrad.addColorStop(1, "#060403");
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, width, height);

    // Distant pinpoint background starfield
    for (let i = 0; i < bgStars.length; i += 1) {
      const s = bgStars[i];
      const twinkle = 0.72 + 0.28 * Math.sin(tSeconds * s.speed + s.phase);
      ctx.fillStyle = `rgba(${s.rgb[0]},${s.rgb[1]},${s.rgb[2]},${(s.alpha * twinkle).toFixed(3)})`;
      ctx.fillRect(s.x, s.y, s.r, s.r);
    }

    // Soft outer halo and warm core behind the disk
    ctx.globalCompositeOperation = "lighter";
    const haloW = radius * 1.65;
    const haloH = haloW * (TILT_Y + 0.18);
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(ROLL_ANGLE);
    ctx.drawImage(haloSprite, -haloW * 0.5, -haloH * 0.5, haloW, haloH);
    ctx.restore();

    const baseRot = tSeconds * ROTATION_SPEED;

    // Volumetric spiral dust clouds
    for (let i = 0; i < dustClouds.length; i += 1) {
      const c = dustClouds[i];
      const a = c.angle + baseRot;
      const [sx, sy] = project(Math.cos(a) * c.dist, Math.sin(a) * c.dist, 0);
      const w = c.size;
      const h = c.size * (TILT_Y + 0.22);
      ctx.globalAlpha = c.alpha;
      ctx.drawImage(c.sprite, sx - w * 0.5, sy - h * 0.5, w, h);
    }
    ctx.globalAlpha = 1;

    // Revolving spiral stars
    for (let i = 0; i < galaxyStars.length; i += 1) {
      const s = galaxyStars[i];
      const a = s.angle + baseRot * s.driftSpeed;
      const [sx, sy] = project(Math.cos(a) * s.dist, Math.sin(a) * s.dist, s.zOffset);
      if (sx < -4 || sx > width + 4 || sy < -4 || sy > height + 4) continue;

      const twinkle = 0.78 + 0.22 * Math.sin(tSeconds * s.twinkleSpeed + s.twinklePhase);
      ctx.fillStyle = `rgba(${s.rgb[0]},${s.rgb[1]},${s.rgb[2]},${(s.alpha * twinkle).toFixed(3)})`;
      if (s.size <= 1.15) {
        ctx.fillRect(sx - s.size * 0.5, sy - s.size * 0.5, s.size, s.size);
      } else {
        ctx.beginPath();
        ctx.arc(sx, sy, s.size * 0.65, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Luminous galactic nucleus glow
    const coreW = radius * 0.76;
    const coreH = coreW * (TILT_Y + 0.2);
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(ROLL_ANGLE);
    ctx.drawImage(coreSprite, -coreW * 0.5, -coreH * 0.5, coreW, coreH);
    ctx.restore();

    ctx.globalCompositeOperation = "source-over";
  }

  function loop(now) {
    if (document.hidden || prefersReduced.matches) {
      rafId = null;
      return;
    }
    if (!startTime) startTime = now;
    elapsed = (now - startTime) * 0.001;
    drawFrame(elapsed);
    rafId = requestAnimationFrame(loop);
  }

  function start() {
    if (prefersReduced.matches) {
      drawFrame(elapsed);
      return;
    }
    if (rafId === null && !document.hidden) {
      startTime = performance.now() - elapsed * 1000;
      rafId = requestAnimationFrame(loop);
    }
  }

  function handleResize() {
    resize();
    seed();
    drawFrame(elapsed);
  }

  resize();
  seed();
  drawFrame(0);
  start();

  window.addEventListener("resize", handleResize, { passive: true });
  document.addEventListener("visibilitychange", () => {
    if (document.hidden && rafId !== null) {
      cancelAnimationFrame(rafId);
      rafId = null;
    } else if (!document.hidden) {
      start();
    }
  });
  prefersReduced.addEventListener("change", () => {
    if (prefersReduced.matches && rafId !== null) {
      cancelAnimationFrame(rafId);
      rafId = null;
      drawFrame(elapsed);
    } else {
      start();
    }
  });
})();
