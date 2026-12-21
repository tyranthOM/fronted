(() => {
  "use strict";

  const canvas = document.getElementById("galaxy-canvas");
  if (!canvas) return;
  const ctx = canvas.getContext("2d", { alpha: false });
  if (!ctx) return;

  const heroSection = document.getElementById("main-stage");
  const orbitHint = document.getElementById("orbit-hint");
  const prefersReduced = window.matchMedia("(prefers-reduced-motion: reduce)");

  const DEFAULT_YAW = 0;
  const DEFAULT_PITCH = 1.16; // ~66 deg from top-down = sweeping oblique spiral
  const DEFAULT_ROLL = -0.21;
  const DEFAULT_ZOOM = 1.0;
  const ROTATION_SPEED = 0.115;

  // Cool white, ice-blue, and arctic-cyan galaxy palette with subtle R/G/B star accents.
  const WHITE_STAR = [255, 255, 255];
  const SOFT_WHITE_STAR = [228, 242, 255];
  const COOL_BLUE_STAR = [148, 206, 255];
  const COOL_CYAN_STAR = [132, 222, 232];
  const ACCENT_STARS = [
    [255, 118, 108], // soft crimson red
    [128, 198, 255], // clear sky blue
    [124, 232, 168]  // crisp mint-emerald green
  ];

  const DUST_PALETTE = [
    "rgba(214, 236, 255, 0.175)", // frost-silver inner spiral dust
    "rgba(116, 178, 232, 0.145)", // cool sky-blue mid arm
    "rgba(76, 146, 184, 0.115)",  // deep steel-cyan outer arm
    "rgba(148, 176, 196, 0.08)"   // cool slate-silver rim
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

  const dustSprites = DUST_PALETTE.map((c) => createGlowSprite(c, c.replace(/[\d.]+\)$/, "0.042)")));
  const coreSprite = createGlowSprite("rgba(232, 246, 255, 0.42)", "rgba(112, 178, 228, 0.16)");
  const haloSprite = createGlowSprite("rgba(92, 152, 204, 0.14)", "rgba(28, 56, 86, 0.04)");

  let width = 0;
  let height = 0;
  let dpr = 1;
  let radius = 0;
  let fov = 1100;
  let cx = 0;
  let cy = 0;

  // Interactive 3D camera state
  let yaw = DEFAULT_YAW;
  let pitch = DEFAULT_PITCH;
  let roll = DEFAULT_ROLL;
  let zoom = DEFAULT_ZOOM;
  let velYaw = 0;
  let velPitch = 0;
  let targetZoom = DEFAULT_ZOOM;
  let resetting = false;

  // Pointer drag tracking
  let dragging = false;
  let pointerId = null;
  let lastPointerX = 0;
  let lastPointerY = 0;
  let lastPointerTime = 0;
  let dragDistance = 0;
  let hintDismissed = false;

  // Scene collections
  let bgStars3D = [];
  let galaxyStars = [];
  let dustClouds = [];
  let orbitalNodes = [];
  let shootingStars = [];
  let nextMeteorAt = 1.1;
  let rafId = null;
  let startTime = 0;
  let lastTime = 0;
  let elapsed = 0;

  function isSpaceActive() {
    return document.body.getAttribute("data-theme") === "space";
  }

  function randGaussian() {
    let u = 0;
    let v = 0;
    while (u === 0) u = Math.random();
    while (v === 0) v = Math.random();
    return Math.sqrt(-2.0 * Math.log(u)) * Math.cos(2.0 * Math.PI * v);
  }

  function clamp(val, min, max) {
    return Math.max(min, Math.min(max, val));
  }

  function resize() {
    const rect = canvas.getBoundingClientRect();
    width = Math.max(1, Math.floor(rect.width));
    height = Math.max(1, Math.floor(rect.height));
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    cx = width * 0.5;
    cy = height * 0.48;
    radius = Math.max(width, height) * 0.54;
    fov = Math.max(920, Math.max(width, height) * 1.15);
  }

  function pickAccentStar(chance) {
    if (Math.random() < chance) {
      return ACCENT_STARS[Math.floor(Math.random() * ACCENT_STARS.length)];
    }
    return null;
  }

  function pickStarColor(normR) {
    const accent = pickAccentStar(0.12);
    if (accent) return accent;

    if (normR < 0.25) {
      return Math.random() < 0.78 ? WHITE_STAR : SOFT_WHITE_STAR;
    }
    if (normR < 0.62) {
      return Math.random() < 0.68 ? WHITE_STAR : COOL_BLUE_STAR;
    }
    return Math.random() < 0.56 ? SOFT_WHITE_STAR : COOL_CYAN_STAR;
  }

  function seed() {
    const isSmall = width < 700;

    // Spherical 3D background starfield so dragging rotates the entire sky around you
    bgStars3D = [];
    const bgCount = isSmall ? 240 : 480;
    const sphereDist = fov * 1.45;
    for (let i = 0; i < bgCount; i += 1) {
      const z = Math.random() * 2 - 1;
      const theta = Math.random() * Math.PI * 2;
      const rxy = Math.sqrt(Math.max(0, 1 - z * z));
      const d = sphereDist * (0.72 + Math.random() * 0.55);
      const col = pickAccentStar(0.18) || (Math.random() < 0.82 ? WHITE_STAR : SOFT_WHITE_STAR);
      bgStars3D.push({
        x: rxy * Math.cos(theta) * d,
        y: rxy * Math.sin(theta) * d,
        z: z * d,
        r: 0.6 + Math.random() * 1.35,
        alpha: 0.42 + Math.random() * 0.56,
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
        zOffset = randGaussian() * radius * 0.055 * (1 - dist / (radius * 0.4));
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
        zOffset = randGaussian() * radius * 0.018 * (1 - normR * 0.55);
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
        zOffset: randGaussian() * radius * 0.012,
        size,
        sprite: dustSprites[spriteIdx],
        alpha: 0.55 + Math.random() * 0.4
      });
    }

    orbitalNodes = [
      { ringScale: 0.44, angle: 0.6, speed: 0.24, size: 2.3, rgb: [224, 240, 255] },
      { ringScale: 0.44, angle: 3.74, speed: 0.24, size: 1.6, rgb: [148, 206, 255] },
      { ringScale: 0.68, angle: 1.9, speed: -0.15, size: 2.8, rgb: [255, 255, 255] },
      { ringScale: 0.68, angle: 5.0, speed: -0.15, size: 1.9, rgb: [132, 222, 232] },
      { ringScale: 0.9, angle: 2.6, speed: 0.09, size: 2.2, rgb: [124, 232, 168] }
    ];
  }

  function buildCameraTrig() {
    return {
      cp: Math.cos(pitch),
      sp: Math.sin(pitch),
      cy: Math.cos(yaw),
      sy: Math.sin(yaw),
      cr: Math.cos(roll),
      sr: Math.sin(roll)
    };
  }

  function projectGalaxyPoint(gx, gy, gz, trig) {
    // Rotate around X (pitch), then Y (yaw), then Z (roll)
    const ty = gy * trig.cp - gz * trig.sp;
    const tz = gy * trig.sp + gz * trig.cp;
    const ux = gx * trig.cy + tz * trig.sy;
    const uz = -gx * trig.sy + tz * trig.cy;
    const rx = ux * trig.cr - ty * trig.sr;
    const ry = ux * trig.sr + ty * trig.cr;

    const denom = fov + uz;
    if (denom < 140) return null;
    const scale = (fov / denom) * zoom;
    return [cx + rx * scale, cy + ry * scale, scale];
  }

  function projectSkyStar(x, y, z, trig) {
    const ty = y * trig.cp - z * trig.sp;
    const tz = y * trig.sp + z * trig.cp;
    const ux = x * trig.cy + tz * trig.sy;
    const uz = -x * trig.sy + tz * trig.cy;
    if (uz < -fov * 0.25) return null;

    const rx = ux * trig.cr - ty * trig.sr;
    const ry = ux * trig.sr + ty * trig.cr;
    const denom = fov + uz;
    if (denom < 120) return null;
    const scale = fov / denom;
    return [cx + rx * scale, cy + ry * scale, scale];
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
    const isCyan = Math.random() < 0.45;

    shootingStars.push({
      x,
      y,
      vx: Math.cos(baseAngle) * speed,
      vy: Math.sin(baseAngle) * speed,
      length: 95 + Math.random() * 145,
      age: 0,
      life,
      width: manual ? 1.9 : 1.15 + Math.random() * 0.85,
      rgb: [255, 255, 255],
      tailRgb: isCyan ? [128, 218, 236] : [142, 198, 255]
    });
  }

  function updateCamera(dt) {
    if (resetting) {
      const k = 1 - Math.exp(-6.5 * dt);
      const dampReset = Math.pow(0.7, dt * 60);
      yaw += (DEFAULT_YAW - yaw) * k;
      pitch += (DEFAULT_PITCH - pitch) * k;
      targetZoom = DEFAULT_ZOOM;
      velYaw *= dampReset;
      velPitch *= dampReset;
      if (
        Math.abs(DEFAULT_YAW - yaw) < 0.002 &&
        Math.abs(DEFAULT_PITCH - pitch) < 0.002 &&
        Math.abs(DEFAULT_ZOOM - zoom) < 0.003
      ) {
        yaw = DEFAULT_YAW;
        pitch = DEFAULT_PITCH;
        zoom = DEFAULT_ZOOM;
        velYaw = 0;
        velPitch = 0;
        resetting = false;
      }
    } else if (!dragging) {
      const damping = Math.pow(0.92, dt * 60);
      yaw += velYaw * dt;
      pitch = clamp(pitch + velPitch * dt, -1.48, 1.48);
      velYaw *= damping;
      velPitch *= damping;
      if (Math.abs(velYaw) < 0.001) velYaw = 0;
      if (Math.abs(velPitch) < 0.001) velPitch = 0;
    }

    zoom += (targetZoom - zoom) * (1 - Math.exp(-8 * dt));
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

      ctx.fillStyle = `rgba(255,255,255,${(alpha * 0.95).toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(m.x, m.y, m.width * 1.15, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalCompositeOperation = "source-over";
  }

  function drawOrbitalRings(tSeconds, trig) {
    const ringScales = [0.44, 0.68, 0.9];
    const segments = 88;

    for (let i = 0; i < ringScales.length; i += 1) {
      const r = radius * ringScales[i];
      ctx.strokeStyle = i === 1 ? "rgba(164, 208, 236, 0.2)" : "rgba(142, 186, 214, 0.11)";
      ctx.lineWidth = 0.85;
      ctx.beginPath();
      let started = false;
      for (let s = 0; s <= segments; s += 1) {
        const a = (s / segments) * Math.PI * 2;
        const pt = projectGalaxyPoint(Math.cos(a) * r, Math.sin(a) * r, 0, trig);
        if (!pt) {
          started = false;
          continue;
        }
        if (!started) {
          ctx.moveTo(pt[0], pt[1]);
          started = true;
        } else {
          ctx.lineTo(pt[0], pt[1]);
        }
      }
      ctx.stroke();
    }

    ctx.globalCompositeOperation = "lighter";
    for (let i = 0; i < orbitalNodes.length; i += 1) {
      const n = orbitalNodes[i];
      const a = n.angle + tSeconds * n.speed;
      const r = radius * n.ringScale;
      const pt = projectGalaxyPoint(Math.cos(a) * r, Math.sin(a) * r, 0, trig);
      if (!pt) continue;
      const [nx, ny, scale] = pt;
      const nr = n.size * Math.max(0.65, scale);

      const halo = ctx.createRadialGradient(nx, ny, 0, nx, ny, nr * 5.2);
      halo.addColorStop(0, `rgba(${n.rgb[0]},${n.rgb[1]},${n.rgb[2]},0.62)`);
      halo.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(nx, ny, nr * 5.2, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = `rgb(${n.rgb[0]},${n.rgb[1]},${n.rgb[2]})`;
      ctx.beginPath();
      ctx.arc(nx, ny, nr, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalCompositeOperation = "source-over";
  }

  function drawFrame(tSeconds) {
    ctx.globalCompositeOperation = "source-over";
    ctx.fillStyle = "#000000";
    ctx.fillRect(0, 0, width, height);

    const trig = buildCameraTrig();
    const tiltFactor = Math.max(0.16, Math.abs(Math.cos(pitch)));

    // 3D spherical background starfield
    for (let i = 0; i < bgStars3D.length; i += 1) {
      const s = bgStars3D[i];
      const pt = projectSkyStar(s.x, s.y, s.z, trig);
      if (!pt) continue;
      const [sx, sy] = pt;
      if (sx < -6 || sx > width + 6 || sy < -6 || sy > height + 6) continue;

      const twinkle = 0.68 + 0.32 * Math.sin(tSeconds * s.speed + s.phase);
      const a = s.alpha * twinkle;
      ctx.fillStyle = `rgba(${s.rgb[0]},${s.rgb[1]},${s.rgb[2]},${a.toFixed(3)})`;
      ctx.fillRect(sx - s.r * 0.5, sy - s.r * 0.5, s.r, s.r);

      if (s.cross) {
        const arm = 3.5 + 1.8 * twinkle;
        ctx.strokeStyle = `rgba(${s.rgb[0]},${s.rgb[1]},${s.rgb[2]},${(a * 0.48).toFixed(3)})`;
        ctx.lineWidth = 0.6;
        ctx.beginPath();
        ctx.moveTo(sx - arm, sy);
        ctx.lineTo(sx + arm, sy);
        ctx.moveTo(sx, sy - arm);
        ctx.lineTo(sx, sy + arm);
        ctx.stroke();
      }
    }

    // Soft halo centered on the 3D disk
    ctx.globalCompositeOperation = "lighter";
    const haloW = radius * 1.55 * zoom;
    const haloH = haloW * (0.18 + tiltFactor * 0.82);
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(roll);
    ctx.drawImage(haloSprite, -haloW * 0.5, -haloH * 0.5, haloW, haloH);
    ctx.restore();

    const baseRot = tSeconds * ROTATION_SPEED;

    // 3D volumetric spiral dust clouds
    for (let i = 0; i < dustClouds.length; i += 1) {
      const c = dustClouds[i];
      const a = c.angle + baseRot;
      const pt = projectGalaxyPoint(Math.cos(a) * c.dist, Math.sin(a) * c.dist, c.zOffset, trig);
      if (!pt) continue;
      const [sx, sy, scale] = pt;
      const w = c.size * scale;
      const h = w * (0.24 + tiltFactor * 0.76);
      if (sx + w * 0.5 < 0 || sx - w * 0.5 > width || sy + h * 0.5 < 0 || sy - h * 0.5 > height) continue;
      ctx.globalAlpha = c.alpha * clamp(scale, 0.35, 1.15);
      ctx.drawImage(c.sprite, sx - w * 0.5, sy - h * 0.5, w, h);
    }
    ctx.globalAlpha = 1;

    // 3D revolving spiral stars
    for (let i = 0; i < galaxyStars.length; i += 1) {
      const s = galaxyStars[i];
      const a = s.angle + baseRot * s.driftSpeed;
      const pt = projectGalaxyPoint(Math.cos(a) * s.dist, Math.sin(a) * s.dist, s.zOffset, trig);
      if (!pt) continue;
      const [sx, sy, scale] = pt;
      if (sx < -4 || sx > width + 4 || sy < -4 || sy > height + 4) continue;

      const twinkle = 0.74 + 0.26 * Math.sin(tSeconds * s.twinkleSpeed + s.twinklePhase);
      const starSize = s.size * clamp(scale, 0.55, 1.9);
      const alpha = Math.min(1, s.alpha * twinkle * clamp(scale, 0.45, 1.2));
      ctx.fillStyle = `rgba(${s.rgb[0]},${s.rgb[1]},${s.rgb[2]},${alpha.toFixed(3)})`;
      if (starSize <= 1.25) {
        ctx.fillRect(sx - starSize * 0.5, sy - starSize * 0.5, starSize, starSize);
      } else {
        ctx.beginPath();
        ctx.arc(sx, sy, starSize * 0.62, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Core glow
    const coreW = radius * 0.74 * zoom;
    const coreH = coreW * (0.2 + tiltFactor * 0.8);
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(roll);
    ctx.drawImage(coreSprite, -coreW * 0.5, -coreH * 0.5, coreW, coreH);
    ctx.restore();
    ctx.globalCompositeOperation = "source-over";

    // True 3D orbital astrolabe rings
    drawOrbitalRings(tSeconds, trig);

    // Foreground shooting stars
    drawShootingStars();
  }

  function loop(now) {
    if (document.hidden || !isSpaceActive()) {
      rafId = null;
      return;
    }
    if (!startTime) {
      startTime = now;
      lastTime = now;
    }
    const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) * 0.001));
    lastTime = now;

    if (!prefersReduced.matches) {
      elapsed = (now - startTime) * 0.001;
      updateShootingStars(dt, elapsed);
    }

    updateCamera(dt);
    drawFrame(elapsed);

    if (
      prefersReduced.matches &&
      !dragging &&
      !resetting &&
      velYaw === 0 &&
      velPitch === 0 &&
      Math.abs(targetZoom - zoom) < 0.002
    ) {
      rafId = null;
      return;
    }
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

  function ensureRunningForInteraction() {
    if (!isSpaceActive() || document.hidden) return;
    if (rafId === null) {
      lastTime = performance.now();
      startTime = performance.now() - elapsed * 1000;
      rafId = requestAnimationFrame(loop);
    }
  }

  function dismissHint() {
    if (!hintDismissed && orbitHint) {
      hintDismissed = true;
      orbitHint.classList.add("is-dismissed");
    }
  }

  function triggerReset() {
    yaw = ((yaw + Math.PI) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2) - Math.PI;
    resetting = true;
    if (!prefersReduced.matches) {
      spawnShootingStar(cx - width * 0.28, cy - height * 0.22);
    }
    ensureRunningForInteraction();
  }

  function handleResize() {
    resize();
    seed();
    if (isSpaceActive()) {
      drawFrame(elapsed);
    }
  }

  if (heroSection) {
    heroSection.addEventListener("pointerdown", (event) => {
      if (!isSpaceActive()) return;
      if (event.button !== 0 && event.pointerType === "mouse") return;
      if (event.target.closest("a, button")) return;

      dragging = true;
      resetting = false;
      pointerId = event.pointerId;
      lastPointerX = event.clientX;
      lastPointerY = event.clientY;
      lastPointerTime = performance.now();
      dragDistance = 0;
      velYaw = 0;
      velPitch = 0;
      heroSection.classList.add("is-dragging");
      if (heroSection.setPointerCapture) {
        try {
          heroSection.setPointerCapture(pointerId);
        } catch {
          // Ignore if capture is unavailable
        }
      }
      ensureRunningForInteraction();
    });

    heroSection.addEventListener("pointermove", (event) => {
      if (!dragging || event.pointerId !== pointerId || !isSpaceActive()) return;
      const now = performance.now();
      const moveDt = Math.max(0.004, Math.min(0.1, (now - lastPointerTime) * 0.001));
      const dx = event.clientX - lastPointerX;
      const dy = event.clientY - lastPointerY;
      lastPointerX = event.clientX;
      lastPointerY = event.clientY;
      lastPointerTime = now;
      dragDistance += Math.hypot(dx, dy);

      const sensitivity = 0.0046;
      yaw += dx * sensitivity;
      pitch = clamp(pitch + dy * sensitivity, -1.48, 1.48);

      // Frame-rate-independent flick inertia
      velYaw = clamp((dx * sensitivity) / moveDt, -2.6, 2.6);
      velPitch = clamp((dy * sensitivity) / moveDt, -1.9, 1.9);

      if (dragDistance > 10) {
        dismissHint();
      }
    });

    function endDrag(event) {
      if (!dragging || (event && event.pointerId !== pointerId)) return;
      const cancelled = event && event.type === "pointercancel";
      dragging = false;
      heroSection.classList.remove("is-dragging");

      if (cancelled || performance.now() - lastPointerTime > 85) {
        velYaw = 0;
        velPitch = 0;
      }

      if (!cancelled && event && event.type === "pointerup" && dragDistance < 6 && !prefersReduced.matches) {
        const rect = canvas.getBoundingClientRect();
        spawnShootingStar(event.clientX - rect.left, event.clientY - rect.top);
      }

      if (heroSection.releasePointerCapture && pointerId !== null) {
        try {
          heroSection.releasePointerCapture(pointerId);
        } catch {
          // Ignore release failures
        }
      }
      pointerId = null;
      ensureRunningForInteraction();
    }

    heroSection.addEventListener("pointerup", endDrag);
    heroSection.addEventListener("pointercancel", endDrag);

    heroSection.addEventListener("dblclick", (event) => {
      if (!isSpaceActive()) return;
      if (event.target.closest("a, button")) return;
      triggerReset();
    });

    // Optional zoom only when holding Ctrl/Alt (leaves normal vertical page scroll intact)
    heroSection.addEventListener(
      "wheel",
      (event) => {
        if (!isSpaceActive() || (!event.ctrlKey && !event.altKey)) return;
        event.preventDefault();
        resetting = false;
        targetZoom = clamp(targetZoom - event.deltaY * 0.0014, 0.65, 1.85);
        dismissHint();
        ensureRunningForInteraction();
      },
      { passive: false }
    );
  }

  // Keyboard orbit controls while in Space mode (ignored inside dialogs or inputs)
  window.addEventListener("keydown", (event) => {
    if (!isSpaceActive()) return;
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    const tag = event.target && event.target.tagName;
    if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
    if (document.querySelector("dialog[open]")) return;

    const heroRect = heroSection ? heroSection.getBoundingClientRect() : null;
    const heroInView = !heroRect || heroRect.bottom > 120;

    if (event.key === "ArrowLeft" && heroInView) {
      velYaw = clamp(velYaw - 0.32, -2.6, 2.6);
      resetting = false;
      dismissHint();
      ensureRunningForInteraction();
    } else if (event.key === "ArrowRight" && heroInView) {
      velYaw = clamp(velYaw + 0.32, -2.6, 2.6);
      resetting = false;
      dismissHint();
      ensureRunningForInteraction();
    } else if (event.key === "ArrowUp" && heroInView) {
      event.preventDefault();
      velPitch = clamp(velPitch - 0.28, -1.9, 1.9);
      resetting = false;
      dismissHint();
      ensureRunningForInteraction();
    } else if (event.key === "ArrowDown" && heroInView) {
      event.preventDefault();
      velPitch = clamp(velPitch + 0.28, -1.9, 1.9);
      resetting = false;
      dismissHint();
      ensureRunningForInteraction();
    } else if (event.key === "r" || event.key === "R") {
      triggerReset();
    }
  });

  resize();
  seed();
  if (isSpaceActive()) {
    drawFrame(0);
    start();
  }

  document.addEventListener("festival-theme-change", (event) => {
    const theme = event.detail && event.detail.theme;
    if (theme === "space") {
      drawFrame(elapsed);
      start();
    } else {
      if (dragging && heroSection && heroSection.releasePointerCapture && pointerId !== null) {
        try {
          heroSection.releasePointerCapture(pointerId);
        } catch {
          // Ignore release failures
        }
      }
      dragging = false;
      resetting = false;
      pointerId = null;
      shootingStars = [];
      velYaw = 0;
      velPitch = 0;
      if (heroSection) heroSection.classList.remove("is-dragging");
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
