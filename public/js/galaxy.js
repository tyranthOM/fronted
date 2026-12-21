(() => {
  "use strict";

  const canvas = document.getElementById("galaxy-canvas");
  if (!canvas) return;
  const ctx = canvas.getContext("2d", { alpha: false });
  if (!ctx) return;

  const heroSection = document.getElementById("main-stage");
  const prefersReduced = window.matchMedia("(prefers-reduced-motion: reduce)");

  const ROLL_ANGLE = -0.21;
  const TILT_Y = 0.42;
  const COS_ROLL = Math.cos(ROLL_ANGLE);
  const SIN_ROLL = Math.sin(ROLL_ANGLE);
  const ROTATION_SPEED = 0.115;

  // Primary white stars with subtle red, blue, and green accents plus warm disk tones.
  const WHITE_STAR = [255, 255, 255];
  const SOFT_WHITE_STAR = [242, 245, 250];
  const ACCENT_STARS = [
    [255, 118, 108], // soft crimson red
    [128, 194, 255], // clear sky blue
    [124, 232, 168]  // crisp mint-emerald green
  ];

  const STAR_PALETTE = [
    [255, 255, 255], // pure white
    [244, 246, 250], // crisp white
    [255, 236, 198], // faint warm white
    [232, 178, 102], // soft amber dust star
    [128, 194, 255], // blue star
    [255, 118, 108], // red star
    [124, 232, 168]  // green star
  ];

  const DUST_PALETTE = [
    "rgba(255, 214, 136, 0.19)",
    "rgba(226, 136, 56, 0.145)",
    "rgba(156, 62, 26, 0.115)",
    "rgba(152, 178, 198, 0.08)"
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
  const coreSprite = createGlowSprite("rgba(255, 242, 208, 0.44)", "rgba(224, 138, 56, 0.16)");
  const haloSprite = createGlowSprite("rgba(132, 52, 18, 0.22)", "rgba(38, 14, 6, 0.07)");

  let width = 0;
  let height = 0;
  let dpr = 1;
  let radius = 0;
  let cx = 0;
  let cy = 0;
  let bgStars = [];
  let galaxyStars = [];
  let dustClouds = [];
  let orbitalNodes = [];
  let shootingStars = [];
  let nextMeteorAt = 1.1;
  let rafId = null;
  let startTime = 0;
  let lastTime = 0;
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

  function pickAccentStar(chance) {
    if (Math.random() < chance) {
      return ACCENT_STARS[Math.floor(Math.random() * ACCENT_STARS.length)];
    }
    return null;
  }

  function pickStarColor(normR) {
    const accent = pickAccentStar(0.14);
    if (accent) return accent;

    if (normR < 0.25) {
      return Math.random() < 0.8 ? WHITE_STAR : SOFT_WHITE_STAR;
    }
    if (normR < 0.62) {
      return Math.random() < 0.72 ? WHITE_STAR : STAR_PALETTE[2];
    }
    return Math.random() < 0.62 ? WHITE_STAR : STAR_PALETTE[3];
  }

  function seed() {
    const isSmall = width < 700;

    bgStars = [];
    const bgCount = isSmall ? 150 : 300;
    for (let i = 0; i < bgCount; i += 1) {
      const col = pickAccentStar(0.18) || (Math.random() < 0.82 ? WHITE_STAR : SOFT_WHITE_STAR);
      bgStars.push({
        x: Math.random() * width,
        y: Math.random() * height,
        r: 0.55 + Math.random() * 1.25,
        alpha: 0.4 + Math.random() * 0.58,
        phase: Math.random() * Math.PI * 2,
        speed: 0.55 + Math.random() * 1.35,
        rgb: col,
        cross: Math.random() < 0.055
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
        : Math.random() < 0.085
          ? 1.65 + Math.random() * 1.35
          : 0.65 + Math.random() * 1.25;

      galaxyStars.push({
        dist,
        angle,
        zOffset,
        size,
        rgb,
        alpha: isCoreBulge ? 0.58 + Math.random() * 0.38 : (0.5 + Math.random() * 0.46) * (1 - normR * 0.28),
        twinklePhase: Math.random() * Math.PI * 2,
        twinkleSpeed: 0.65 + Math.random() * 1.5,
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

    // Fine hairline brass orbital rings with small orbiting nodes
    orbitalNodes = [
      { ringScale: 0.44, angle: 0.6, speed: 0.24, size: 2.3, rgb: [255, 224, 152] },
      { ringScale: 0.44, angle: 3.74, speed: 0.24, size: 1.6, rgb: [232, 174, 96] },
      { ringScale: 0.68, angle: 1.9, speed: -0.15, size: 2.8, rgb: [255, 240, 206] },
      { ringScale: 0.68, angle: 5.0, speed: -0.15, size: 1.8, rgb: [206, 220, 232] },
      { ringScale: 0.9, angle: 2.6, speed: 0.09, size: 2.2, rgb: [235, 188, 119] }
    ];
  }

  function spawnShootingStar(originX, originY) {
    const manual = typeof originX === "number" && typeof originY === "number";
    const x = manual ? originX : Math.random() * width * 0.85 + width * 0.05;
    const y = manual ? originY : Math.random() * height * 0.45 + height * 0.03;

    const goRight = Math.random() < 0.72;
    const baseAngle = goRight
      ? 0.34 + Math.random() * 0.32
      : Math.PI - (0.34 + Math.random() * 0.32);
    const speed = (manual ? 680 : 520) + Math.random() * 420;
    const life = 0.58 + Math.random() * 0.52;
    const isWarm = Math.random() < 0.68;

    shootingStars.push({
      x,
      y,
      vx: Math.cos(baseAngle) * speed,
      vy: Math.sin(baseAngle) * speed,
      length: 95 + Math.random() * 145,
      age: 0,
      life,
      width: manual ? 1.9 : 1.15 + Math.random() * 0.85,
      rgb: isWarm ? [255, 232, 180] : [224, 234, 242],
      tailRgb: isWarm ? [224, 146, 62] : [168, 192, 212]
    });
  }

  function updateShootingStars(dt, tSeconds) {
    if (tSeconds >= nextMeteorAt) {
      spawnShootingStar();
      if (Math.random() < 0.24) {
        spawnShootingStar();
      }
      nextMeteorAt = tSeconds + 1.8 + Math.random() * 2.8;
    }

    for (let i = shootingStars.length - 1; i >= 0; i -= 1) {
      const m = shootingStars[i];
      m.age += dt;
      m.x += m.vx * dt;
      m.y += m.vy * dt;
      if (m.age >= m.life || m.x < -300 || m.x > width + 300 || m.y > height + 300) {
        shootingStars.splice(i, 1);
      }
    }
  }

  function drawShootingStars() {
    ctx.globalCompositeOperation = "lighter";
    for (let i = 0; i < shootingStars.length; i += 1) {
      const m = shootingStars[i];
      const p = m.age / m.life;
      const alpha = p < 0.16 ? p / 0.16 : Math.pow(1 - (p - 0.16) / 0.84, 1.5);
      if (alpha <= 0.01) continue;

      const speed = Math.hypot(m.vx, m.vy) || 1;
      const dx = (m.vx / speed) * m.length * (0.65 + 0.35 * Math.sin(p * Math.PI));
      const dy = (m.vy / speed) * m.length * (0.65 + 0.35 * Math.sin(p * Math.PI));

      const grad = ctx.createLinearGradient(m.x, m.y, m.x - dx, m.y - dy);
      grad.addColorStop(0, `rgba(${m.rgb[0]},${m.rgb[1]},${m.rgb[2]},${(alpha * 0.96).toFixed(3)})`);
      grad.addColorStop(0.28, `rgba(${m.tailRgb[0]},${m.tailRgb[1]},${m.tailRgb[2]},${(alpha * 0.45).toFixed(3)})`);
      grad.addColorStop(1, "rgba(0,0,0,0)");

      ctx.strokeStyle = grad;
      ctx.lineWidth = m.width;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(m.x, m.y);
      ctx.lineTo(m.x - dx, m.y - dy);
      ctx.stroke();

      ctx.fillStyle = `rgba(255,250,238,${(alpha * 0.95).toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(m.x, m.y, m.width * 1.15, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalCompositeOperation = "source-over";
  }

  function project(x, y, z) {
    const px = x;
    const py = y * TILT_Y + z;
    return [
      cx + px * COS_ROLL - py * SIN_ROLL,
      cy + px * SIN_ROLL + py * COS_ROLL
    ];
  }

  function drawOrbitalRings(tSeconds) {
    const ringScales = [0.44, 0.68, 0.9];
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(ROLL_ANGLE);

    for (let i = 0; i < ringScales.length; i += 1) {
      const rx = radius * ringScales[i];
      const ry = rx * TILT_Y;
      ctx.strokeStyle = i === 1 ? "rgba(221, 167, 102, 0.16)" : "rgba(221, 167, 102, 0.1)";
      ctx.lineWidth = 0.85;
      ctx.beginPath();
      ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();

    ctx.globalCompositeOperation = "lighter";
    for (let i = 0; i < orbitalNodes.length; i += 1) {
      const n = orbitalNodes[i];
      const a = n.angle + tSeconds * n.speed;
      const r = radius * n.ringScale;
      const [nx, ny] = project(Math.cos(a) * r, Math.sin(a) * r, 0);

      const halo = ctx.createRadialGradient(nx, ny, 0, nx, ny, n.size * 5.2);
      halo.addColorStop(0, `rgba(${n.rgb[0]},${n.rgb[1]},${n.rgb[2]},0.62)`);
      halo.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(nx, ny, n.size * 5.2, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = `rgb(${n.rgb[0]},${n.rgb[1]},${n.rgb[2]})`;
      ctx.beginPath();
      ctx.arc(nx, ny, n.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalCompositeOperation = "source-over";
  }

  function drawFrame(tSeconds) {
    // Pure pitch-black deep space canvas
    ctx.globalCompositeOperation = "source-over";
    ctx.fillStyle = "#000000";
    ctx.fillRect(0, 0, width, height);

    // Distant pinpoint starfield with occasional 4-point cross glints
    for (let i = 0; i < bgStars.length; i += 1) {
      const s = bgStars[i];
      const twinkle = 0.68 + 0.32 * Math.sin(tSeconds * s.speed + s.phase);
      const a = s.alpha * twinkle;
      ctx.fillStyle = `rgba(${s.rgb[0]},${s.rgb[1]},${s.rgb[2]},${a.toFixed(3)})`;
      ctx.fillRect(s.x, s.y, s.r, s.r);

      if (s.cross) {
        const arm = 3.5 + 1.8 * twinkle;
        ctx.strokeStyle = `rgba(${s.rgb[0]},${s.rgb[1]},${s.rgb[2]},${(a * 0.48).toFixed(3)})`;
        ctx.lineWidth = 0.6;
        ctx.beginPath();
        ctx.moveTo(s.x - arm, s.y + s.r * 0.5);
        ctx.lineTo(s.x + arm, s.y + s.r * 0.5);
        ctx.moveTo(s.x + s.r * 0.5, s.y - arm);
        ctx.lineTo(s.x + s.r * 0.5, s.y + arm);
        ctx.stroke();
      }
    }

    // Soft warm halo around the tilted galactic disk
    ctx.globalCompositeOperation = "lighter";
    const haloW = radius * 1.55;
    const haloH = haloW * (TILT_Y + 0.16);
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

      const twinkle = 0.74 + 0.26 * Math.sin(tSeconds * s.twinkleSpeed + s.twinklePhase);
      ctx.fillStyle = `rgba(${s.rgb[0]},${s.rgb[1]},${s.rgb[2]},${(s.alpha * twinkle).toFixed(3)})`;
      if (s.size <= 1.15) {
        ctx.fillRect(sx - s.size * 0.5, sy - s.size * 0.5, s.size, s.size);
      } else {
        ctx.beginPath();
        ctx.arc(sx, sy, s.size * 0.65, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Core glow
    const coreW = radius * 0.74;
    const coreH = coreW * (TILT_Y + 0.2);
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(ROLL_ANGLE);
    ctx.drawImage(coreSprite, -coreW * 0.5, -coreH * 0.5, coreW, coreH);
    ctx.restore();
    ctx.globalCompositeOperation = "source-over";

    // Heritage hairline astrolabe orbital rings + orbiting nodes
    drawOrbitalRings(tSeconds);

    // Shooting stars streaking over the pitch-black sky
    drawShootingStars();
  }

  function isSpaceActive() {
    return document.body.getAttribute("data-theme") === "space";
  }

  function loop(now) {
    if (document.hidden || prefersReduced.matches || !isSpaceActive()) {
      rafId = null;
      return;
    }
    if (!startTime) {
      startTime = now;
      lastTime = now;
    }
    const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) * 0.001));
    lastTime = now;
    elapsed = (now - startTime) * 0.001;

    updateShootingStars(dt, elapsed);
    drawFrame(elapsed);
    rafId = requestAnimationFrame(loop);
  }

  function start() {
    if (!isSpaceActive()) {
      if (rafId !== null) {
        cancelAnimationFrame(rafId);
        rafId = null;
      }
      return;
    }
    if (prefersReduced.matches) {
      drawFrame(elapsed);
      return;
    }
    if (rafId === null && !document.hidden) {
      startTime = performance.now() - elapsed * 1000;
      lastTime = performance.now();
      rafId = requestAnimationFrame(loop);
    }
  }

  function handleResize() {
    resize();
    seed();
    if (isSpaceActive()) {
      drawFrame(elapsed);
    }
  }

  // Click anywhere on open space to launch a shooting star
  if (heroSection) {
    heroSection.addEventListener("click", (event) => {
      if (prefersReduced.matches || !isSpaceActive()) return;
      if (event.target.closest("a, button")) return;
      const rect = canvas.getBoundingClientRect();
      spawnShootingStar(event.clientX - rect.left, event.clientY - rect.top);
    });
  }

  resize();
  seed();
  drawFrame(0);
  start();

  document.addEventListener("festival-theme-change", (event) => {
    const theme = event.detail && event.detail.theme;
    if (theme === "space") {
      start();
    } else {
      shootingStars = [];
      if (rafId !== null) {
        cancelAnimationFrame(rafId);
        rafId = null;
      }
    }
  });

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
      shootingStars = [];
      drawFrame(elapsed);
    } else {
      start();
    }
  });
})();
