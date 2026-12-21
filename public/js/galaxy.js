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
  const DEFAULT_PITCH = 1.16;
  const DEFAULT_ROLL = -0.21;
  const DEFAULT_ZOOM = 1.0;
  const ROTATION_SPEED = 0.11;

  // Cool white, ice-blue, and arctic-cyan palette with clear red, blue, and green accent stars.
  const WHITE_STAR = [255, 255, 255];
  const SOFT_WHITE_STAR = [232, 246, 255];
  const COOL_BLUE_STAR = [138, 204, 255];
  const COOL_CYAN_STAR = [122, 224, 236];
  const ACCENT_STARS = [
    [255, 114, 104], // clear ruby red
    [122, 202, 255], // clear sky blue
    [116, 238, 174]  // clear emerald green
  ];

  // Lighter, cleaner dust so crisp pinpoint stars dominate instead of haze.
  const DUST_PALETTE = [
    "rgba(218, 240, 255, 0.145)",
    "rgba(108, 174, 232, 0.115)",
    "rgba(70, 142, 184, 0.09)",
    "rgba(148, 180, 204, 0.065)"
  ];

  function createGlowSprite(innerColor, midColor) {
    const size = 128;
    const off = document.createElement("canvas");
    off.width = size;
    off.height = size;
    const gctx = off.getContext("2d");
    const grad = gctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
    grad.addColorStop(0, innerColor);
    grad.addColorStop(0.4, midColor);
    grad.addColorStop(1, "rgba(0, 0, 0, 0)");
    gctx.fillStyle = grad;
    gctx.fillRect(0, 0, size, size);
    return off;
  }

  const dustSprites = DUST_PALETTE.map((c) => createGlowSprite(c, c.replace(/[\d.]+\)$/, "0.03)")));
  const coreSprite = createGlowSprite("rgba(238, 248, 255, 0.44)", "rgba(116, 184, 234, 0.15)");
  const haloSprite = createGlowSprite("rgba(92, 154, 208, 0.11)", "rgba(28, 56, 86, 0.03)");
  const companionCoreSprite = createGlowSprite("rgba(240, 248, 255, 0.52)", "rgba(102, 188, 212, 0.18)");
  const sunCoronaSprite = createGlowSprite("rgba(255, 244, 210, 0.52)", "rgba(222, 182, 114, 0.13)");
  const sunHaloSprite = createGlowSprite("rgba(196, 224, 244, 0.18)", "rgba(112, 168, 208, 0.035)");
  function createStarGlintSprite(innerRgba, midRgba) {
    const size = 128;
    const mid = size / 2;
    const off = document.createElement("canvas");
    off.width = size;
    off.height = size;
    const gctx = off.getContext("2d");

    // Soft optical radial glow (zero hard edge)
    const grad = gctx.createRadialGradient(mid, mid, 0, mid, mid, mid * 0.68);
    grad.addColorStop(0, innerRgba);
    grad.addColorStop(0.28, midRgba);
    grad.addColorStop(1, "rgba(0, 0, 0, 0)");
    gctx.fillStyle = grad;
    gctx.fillRect(0, 0, size, size);

    // Tapered razor-thin 4-point diffraction spikes fading to zero
    const hGrad = gctx.createLinearGradient(0, mid, size, mid);
    hGrad.addColorStop(0, "rgba(0, 0, 0, 0)");
    hGrad.addColorStop(0.32, midRgba);
    hGrad.addColorStop(0.5, innerRgba);
    hGrad.addColorStop(0.68, midRgba);
    hGrad.addColorStop(1, "rgba(0, 0, 0, 0)");
    gctx.fillStyle = hGrad;
    gctx.fillRect(0, mid - 0.85, size, 1.7);

    const vGrad = gctx.createLinearGradient(mid, 0, mid, size);
    vGrad.addColorStop(0, "rgba(0, 0, 0, 0)");
    vGrad.addColorStop(0.32, midRgba);
    vGrad.addColorStop(0.5, innerRgba);
    vGrad.addColorStop(0.68, midRgba);
    vGrad.addColorStop(1, "rgba(0, 0, 0, 0)");
    gctx.fillStyle = vGrad;
    gctx.fillRect(mid - 0.85, 0, 1.7, size);

    return off;
  }

  const starGlowSprites = {
    white: createStarGlintSprite("rgba(255, 255, 255, 0.92)", "rgba(220, 238, 255, 0.22)"),
    blue: createStarGlintSprite("rgba(220, 240, 255, 0.92)", "rgba(122, 202, 255, 0.24)"),
    cyan: createStarGlintSprite("rgba(218, 250, 252, 0.92)", "rgba(122, 224, 236, 0.24)"),
    red: createStarGlintSprite("rgba(255, 226, 222, 0.9)", "rgba(255, 114, 104, 0.22)"),
    green: createStarGlintSprite("rgba(222, 252, 236, 0.9)", "rgba(116, 238, 174, 0.22)")
  };

  function getStarGlowSprite(rgb) {
    if (rgb[0] > 235 && rgb[1] < 160) return starGlowSprites.red;
    if (rgb[1] > 225 && rgb[2] < 200) return starGlowSprites.green;
    if (rgb[0] < 160 && rgb[2] > 220 && rgb[1] > 215) return starGlowSprites.cyan;
    if (rgb[0] < 170 && rgb[2] > 230) return starGlowSprites.blue;
    return starGlowSprites.white;
  }

  // Inverse of camera rotation so landmark 3D objects sit cleanly in desired resting screen spots
  function screenOffsetToWorld(dx, dy, depthZ) {
    const cr = Math.cos(-DEFAULT_ROLL);
    const sr = Math.sin(-DEFAULT_ROLL);
    const ux = dx * cr - dy * sr;
    const ty = dx * sr + dy * cr;
    const scaleInv = (fov + depthZ) / fov;
    const rx = ux * scaleInv;
    const ry = ty * scaleInv;
    const uz = depthZ;
    const cy = Math.cos(-DEFAULT_YAW);
    const sy = Math.sin(-DEFAULT_YAW);
    const gx = rx * cy + uz * sy;
    const tz = -rx * sy + uz * cy;
    const cp = Math.cos(-DEFAULT_PITCH);
    const sp = Math.sin(-DEFAULT_PITCH);
    const gy = ry * cp - tz * sp;
    const gz = ry * sp + tz * cp;
    return { x: gx, y: gy, z: gz };
  }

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
  let companionStars = [];
  let companionDust = [];
  let companionCenter = { x: 0, y: 0, z: 0, radius: 0, tilt: 0.72, spin: 0.45 };
  let sunPos = { x: 0, y: 0, z: 0, radius: 14 };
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
    radius = Math.max(width, height) * 0.52;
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
      return Math.random() < 0.8 ? WHITE_STAR : SOFT_WHITE_STAR;
    }
    if (normR < 0.62) {
      return Math.random() < 0.68 ? WHITE_STAR : COOL_BLUE_STAR;
    }
    return Math.random() < 0.54 ? SOFT_WHITE_STAR : COOL_CYAN_STAR;
  }

  function seed() {
    const isSmall = width < 700;

    // Crisp spherical 3D background starfield with sharp white cores and R/G/B accents
    bgStars3D = [];
    const bgCount = isSmall ? 260 : 520;
    const sphereDist = fov * 1.45;
    for (let i = 0; i < bgCount; i += 1) {
      const z = Math.random() * 2 - 1;
      const theta = Math.random() * Math.PI * 2;
      const rxy = Math.sqrt(Math.max(0, 1 - z * z));
      const d = sphereDist * (0.72 + Math.random() * 0.55);
      const isHeroStar = Math.random() < 0.085;
      const col = pickAccentStar(0.16) || (Math.random() < 0.84 ? WHITE_STAR : SOFT_WHITE_STAR);
      bgStars3D.push({
        x: rxy * Math.cos(theta) * d,
        y: rxy * Math.sin(theta) * d,
        z: z * d,
        r: isHeroStar ? 1.55 + Math.random() * 1.15 : 0.7 + Math.random() * 1.05,
        alpha: isHeroStar ? 0.92 : 0.58 + Math.random() * 0.4,
        phase: Math.random() * Math.PI * 2,
        speed: 0.55 + Math.random() * 1.35,
        rgb: col,
        hero: isHeroStar
      });
    }

    // Primary grand spiral galaxy
    galaxyStars = [];
    const armCount = 2;
    const totalStars = isSmall ? 1250 : 2500;
    const spiralTwist = 4.35;

    for (let i = 0; i < totalStars; i += 1) {
      const isCoreBulge = i < totalStars * 0.2;
      let dist;
      let angle;
      let zOffset;

      if (isCoreBulge) {
        dist = Math.pow(Math.random(), 2.2) * radius * 0.28;
        angle = Math.random() * Math.PI * 2;
        zOffset = randGaussian() * radius * 0.05 * (1 - dist / (radius * 0.38));
      } else {
        const armIndex = i % armCount;
        const baseArm = (armIndex / armCount) * Math.PI * 2;
        const spur = i % 7 === 0 ? (Math.random() < 0.5 ? 0.48 : -0.42) : 0;
        const normR = Math.pow(Math.random(), 1.08);
        dist = radius * (0.07 + normR * 0.93);

        const spread = (0.14 + normR * 0.38) * randGaussian();
        const radialJitter = randGaussian() * radius * 0.02 * (0.35 + normR);
        dist = Math.max(4, dist + radialJitter);
        angle = baseArm + spur + normR * spiralTwist + spread;
        zOffset = randGaussian() * radius * 0.016 * (1 - normR * 0.55);
      }

      const normR = Math.min(1, dist / radius);
      const rgb = pickStarColor(normR);
      const bright = Math.random() < 0.1;
      const size = isCoreBulge
        ? 0.85 + Math.random() * 1.45
        : bright
          ? 1.7 + Math.random() * 1.25
          : 0.78 + Math.random() * 1.15;

      galaxyStars.push({
        dist,
        angle,
        zOffset,
        size,
        rgb,
        bright,
        alpha: isCoreBulge ? 0.74 + Math.random() * 0.26 : (0.64 + Math.random() * 0.36) * (1 - normR * 0.22),
        twinklePhase: Math.random() * Math.PI * 2,
        twinkleSpeed: 0.65 + Math.random() * 1.45,
        driftSpeed: 1 + (1 - normR) * 0.14
      });
    }

    dustClouds = [];
    const cloudCount = isSmall ? 85 : 155;
    for (let i = 0; i < cloudCount; i += 1) {
      const armIndex = i % armCount;
      const baseArm = (armIndex / armCount) * Math.PI * 2;
      const normR = 0.09 + Math.pow(Math.random(), 1.02) * 0.84;
      const dist = normR * radius;
      const angle = baseArm + normR * spiralTwist + randGaussian() * (0.14 + normR * 0.18);
      const spriteIdx = normR < 0.28 ? 0 : normR < 0.58 ? 1 : normR < 0.82 ? 2 : 3;
      const size = radius * (0.12 + Math.random() * 0.15) * (0.65 + normR * 0.5);

      dustClouds.push({
        dist,
        angle,
        zOffset: randGaussian() * radius * 0.01,
        size,
        sprite: dustSprites[spriteIdx],
        alpha: 0.48 + Math.random() * 0.38
      });
    }

    // Second distant companion galaxy positioned cleanly in upper-left 3D sky
    const compRadius = radius * (isSmall ? 0.36 : 0.34);
    const compScreenX = isSmall ? -width * 0.24 : -width * 0.29;
    const compScreenY = isSmall ? -height * 0.26 : -height * 0.25;
    const compWorld = screenOffsetToWorld(compScreenX, compScreenY, isSmall ? 180 : 280);
    companionCenter = {
      x: compWorld.x,
      y: compWorld.y,
      z: compWorld.z,
      radius: compRadius,
      tilt: 0.72,
      spin: 0.42
    };

    companionStars = [];
    const compCount = isSmall ? 460 : 880;
    for (let i = 0; i < compCount; i += 1) {
      const isCore = i < compCount * 0.28;
      const armIdx = i % 2;
      const normR = isCore ? Math.pow(Math.random(), 2.2) * 0.26 : 0.06 + Math.pow(Math.random(), 1.15) * 0.94;
      const dist = normR * compRadius;
      const angle = isCore
        ? Math.random() * Math.PI * 2
        : armIdx * Math.PI + normR * 4.1 + randGaussian() * (0.14 + normR * 0.22);
      const zOff = randGaussian() * compRadius * (isCore ? 0.04 : 0.015);
      const accent = pickAccentStar(0.1);
      const rgb = accent || (normR < 0.45 ? WHITE_STAR : Math.random() < 0.58 ? COOL_CYAN_STAR : COOL_BLUE_STAR);

      companionStars.push({
        dist,
        angle,
        zOff,
        size: isCore ? 0.85 + Math.random() * 1.1 : 0.65 + Math.random() * 1.0,
        rgb,
        alpha: isCore ? 0.82 + Math.random() * 0.18 : (0.62 + Math.random() * 0.34) * (1 - normR * 0.28)
      });
    }

    companionDust = [];
    const compCloudCount = isSmall ? 34 : 58;
    for (let i = 0; i < compCloudCount; i += 1) {
      const armIdx = i % 2;
      const normR = 0.08 + Math.pow(Math.random(), 1.08) * 0.82;
      companionDust.push({
        dist: normR * compRadius,
        angle: armIdx * Math.PI + normR * 4.1 + randGaussian() * 0.14,
        size: compRadius * (0.2 + Math.random() * 0.18),
        sprite: dustSprites[normR < 0.4 ? 0 : normR < 0.72 ? 1 : 2],
        alpha: 0.62 + Math.random() * 0.3
      });
    }

    // Crisp luminous distant sun positioned cleanly in upper-right 3D sky
    const sunScreenX = isSmall ? width * 0.27 : width * 0.31;
    const sunScreenY = isSmall ? -height * 0.25 : -height * 0.23;
    const sunWorld = screenOffsetToWorld(sunScreenX, sunScreenY, isSmall ? 220 : 320);
    sunPos = {
      x: sunWorld.x,
      y: sunWorld.y,
      z: sunWorld.z,
      radius: isSmall ? 12 : 17
    };

    orbitalNodes = [
      { ringScale: 0.44, angle: 0.6, speed: 0.24, size: 2.3, rgb: [224, 240, 255] },
      { ringScale: 0.44, angle: 3.74, speed: 0.24, size: 1.7, rgb: [148, 206, 255] },
      { ringScale: 0.68, angle: 1.9, speed: -0.15, size: 2.8, rgb: [255, 255, 255] },
      { ringScale: 0.68, angle: 5.0, speed: -0.15, size: 1.9, rgb: [122, 224, 236] },
      { ringScale: 0.9, angle: 2.6, speed: 0.09, size: 2.2, rgb: [116, 238, 174] }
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
      tailRgb: isCyan ? [122, 224, 236] : [138, 204, 255]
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

  function drawCrispStar(x, y, size, rgb, alpha, drawSpikes) {
    if (size <= 1.35 && !drawSpikes) {
      ctx.fillStyle = `rgba(${rgb[0]},${rgb[1]},${rgb[2]},${alpha.toFixed(3)})`;
      ctx.fillRect(Math.round(x - size * 0.5), Math.round(y - size * 0.5), Math.max(1, size), Math.max(1, size));
      return;
    }

    if (drawSpikes) {
      const prevComp = ctx.globalCompositeOperation;
      ctx.globalCompositeOperation = "lighter";
      const glintHalf = size * 5.2 + 3.2;
      ctx.globalAlpha = Math.min(1, alpha * 0.82);
      ctx.drawImage(getStarGlowSprite(rgb), x - glintHalf, y - glintHalf, glintHalf * 2, glintHalf * 2);
      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = prevComp;
    }

    // Crisp bright pinpoint core
    ctx.fillStyle = drawSpikes
      ? `rgba(255,255,255,${Math.min(1, alpha + 0.12).toFixed(3)})`
      : `rgba(${rgb[0]},${rgb[1]},${rgb[2]},${alpha.toFixed(3)})`;
    ctx.beginPath();
    ctx.arc(x, y, drawSpikes ? Math.max(0.9, size * 0.42) : size * 0.56, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawCompanionGalaxy(tSeconds, trig) {
    const compRot = -tSeconds * 0.08;
    const cTilt = Math.cos(companionCenter.tilt);
    const sTilt = Math.sin(companionCenter.tilt);
    const cSpin = Math.cos(companionCenter.spin);
    const sSpin = Math.sin(companionCenter.spin);

    function toWorld(lx, ly, lz) {
      const ty = ly * cTilt - lz * sTilt;
      const tz = ly * sTilt + lz * cTilt;
      const rx = lx * cSpin - ty * sSpin;
      const ry = lx * sSpin + ty * cSpin;
      return projectGalaxyPoint(
        companionCenter.x + rx,
        companionCenter.y + ry,
        companionCenter.z + tz,
        trig
      );
    }

    const corePt = toWorld(0, 0, 0);
    if (!corePt) return;

    ctx.globalCompositeOperation = "lighter";
    for (let i = 0; i < companionDust.length; i += 1) {
      const c = companionDust[i];
      const a = c.angle + compRot;
      const pt = toWorld(Math.cos(a) * c.dist, Math.sin(a) * c.dist, 0);
      if (!pt) continue;
      const [sx, sy, scale] = pt;
      const w = c.size * scale;
      const h = w * 0.56;
      if (sx + w < 0 || sx - w > width || sy + h < 0 || sy - h > height) continue;
      ctx.globalAlpha = Math.min(1, c.alpha * clamp(scale, 0.35, 1.1));
      ctx.drawImage(c.sprite, sx - w * 0.5, sy - h * 0.5, w, h);
    }
    ctx.globalAlpha = 1;

    for (let i = 0; i < companionStars.length; i += 1) {
      const s = companionStars[i];
      const a = s.angle + compRot;
      const pt = toWorld(Math.cos(a) * s.dist, Math.sin(a) * s.dist, s.zOff);
      if (!pt) continue;
      const [sx, sy, scale] = pt;
      if (sx < -4 || sx > width + 4 || sy < -4 || sy > height + 4) continue;
      drawCrispStar(sx, sy, s.size * clamp(scale, 0.5, 1.4), s.rgb, s.alpha, false);
    }

    const cw = companionCenter.radius * 0.72 * corePt[2];
    const ch = cw * 0.6;
    ctx.save();
    ctx.translate(corePt[0], corePt[1]);
    ctx.rotate(companionCenter.spin + roll);
    ctx.drawImage(companionCoreSprite, -cw * 0.5, -ch * 0.5, cw, ch);
    ctx.restore();
    ctx.globalCompositeOperation = "source-over";
  }

  function drawSun(tSeconds, trig) {
    const pt = projectGalaxyPoint(sunPos.x, sunPos.y, sunPos.z, trig);
    if (!pt) return;
    const [sx, sy, scale] = pt;
    const r = sunPos.radius * clamp(scale, 0.65, 1.45);
    if (sx < -r * 9.5 || sx > width + r * 9.5 || sy < -r * 9.5 || sy > height + r * 9.5) return;

    const pulse = 0.96 + 0.04 * Math.sin(tSeconds * 1.15);

    ctx.globalCompositeOperation = "lighter";

    // Wide cool outer atmospheric scattering halo
    const outerR = r * 7.8 * pulse;
    ctx.drawImage(sunHaloSprite, sx - outerR, sy - outerR, outerR * 2, outerR * 2);

    // Tight luminous solar corona
    const coronaR = r * 4.4 * pulse;
    ctx.drawImage(sunCoronaSprite, sx - coronaR, sy - coronaR, coronaR * 2, coronaR * 2);

    // Subtle futuristic horizontal anamorphic lens flare hairline
    const flareHalf = r * 8.4 * pulse;
    const flareGrad = ctx.createLinearGradient(sx - flareHalf, sy, sx + flareHalf, sy);
    flareGrad.addColorStop(0, "rgba(132, 206, 244, 0)");
    flareGrad.addColorStop(0.32, "rgba(164, 220, 248, 0.14)");
    flareGrad.addColorStop(0.5, "rgba(255, 250, 232, 0.52)");
    flareGrad.addColorStop(0.68, "rgba(164, 220, 248, 0.14)");
    flareGrad.addColorStop(1, "rgba(132, 206, 244, 0)");
    ctx.strokeStyle = flareGrad;
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(sx - flareHalf, sy);
    ctx.lineTo(sx + flareHalf, sy);
    ctx.stroke();

    // Crisp photosphere disk
    ctx.globalCompositeOperation = "source-over";
    const diskGrad = ctx.createRadialGradient(sx - r * 0.16, sy - r * 0.16, r * 0.1, sx, sy, r);
    diskGrad.addColorStop(0, "#ffffff");
    diskGrad.addColorStop(0.55, "#fff5d6");
    diskGrad.addColorStop(0.86, "#f2cf84");
    diskGrad.addColorStop(1, "rgba(228, 178, 92, 0.15)");
    ctx.fillStyle = diskGrad;
    ctx.beginPath();
    ctx.arc(sx, sy, r, 0, Math.PI * 2);
    ctx.fill();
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
    const segments = 96;

    for (let i = 0; i < ringScales.length; i += 1) {
      const r = radius * ringScales[i];
      ctx.strokeStyle = i === 1 ? "rgba(164, 210, 238, 0.22)" : "rgba(142, 188, 218, 0.12)";
      ctx.lineWidth = i === 1 ? 0.9 : 0.75;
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

      // Subtle precision-observatory degree ticks on outer orbital ring
      if (i === 2) {
        const tickCount = 24;
        ctx.strokeStyle = "rgba(176, 218, 242, 0.22)";
        ctx.lineWidth = 0.7;
        ctx.beginPath();
        for (let k = 0; k < tickCount; k += 1) {
          const a = (k / tickCount) * Math.PI * 2 + tSeconds * 0.012;
          const isMajor = k % 3 === 0;
          const inner = r * (isMajor ? 0.978 : 0.988);
          const outer = r * (isMajor ? 1.022 : 1.012);
          const p1 = projectGalaxyPoint(Math.cos(a) * inner, Math.sin(a) * inner, 0, trig);
          const p2 = projectGalaxyPoint(Math.cos(a) * outer, Math.sin(a) * outer, 0, trig);
          if (!p1 || !p2) continue;
          ctx.moveTo(p1[0], p1[1]);
          ctx.lineTo(p2[0], p2[1]);
        }
        ctx.stroke();
      }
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
      halo.addColorStop(0, `rgba(${n.rgb[0]},${n.rgb[1]},${n.rgb[2]},0.65)`);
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

    // 1. Sharp 3D spherical background starfield
    for (let i = 0; i < bgStars3D.length; i += 1) {
      const s = bgStars3D[i];
      const pt = projectSkyStar(s.x, s.y, s.z, trig);
      if (!pt) continue;
      const [sx, sy] = pt;
      if (sx < -10 || sx > width + 10 || sy < -10 || sy > height + 10) continue;
      const twinkle = 0.78 + 0.22 * Math.sin(tSeconds * s.speed + s.phase);
      drawCrispStar(sx, sy, s.r, s.rgb, s.alpha * twinkle, s.hero);
    }

    // 2. Distant companion spiral galaxy (upper-left 3D space)
    drawCompanionGalaxy(tSeconds, trig);

    // 3. Soft cool halo behind primary galaxy
    ctx.globalCompositeOperation = "lighter";
    const haloW = radius * 1.52 * zoom;
    const haloH = haloW * (0.18 + tiltFactor * 0.82);
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(roll);
    ctx.drawImage(haloSprite, -haloW * 0.5, -haloH * 0.5, haloW, haloH);
    ctx.restore();

    const baseRot = tSeconds * ROTATION_SPEED;

    // 4. Primary galaxy dust arms (lighter so crisp stars stay sharp)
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

    // 5. Primary galaxy crisp stars
    for (let i = 0; i < galaxyStars.length; i += 1) {
      const s = galaxyStars[i];
      const a = s.angle + baseRot * s.driftSpeed;
      const pt = projectGalaxyPoint(Math.cos(a) * s.dist, Math.sin(a) * s.dist, s.zOffset, trig);
      if (!pt) continue;
      const [sx, sy, scale] = pt;
      if (sx < -8 || sx > width + 8 || sy < -8 || sy > height + 8) continue;

      const twinkle = 0.8 + 0.2 * Math.sin(tSeconds * s.twinkleSpeed + s.twinklePhase);
      const starSize = s.size * clamp(scale, 0.55, 1.85);
      const alpha = Math.min(1, s.alpha * twinkle * clamp(scale, 0.55, 1.15));
      drawCrispStar(sx, sy, starSize, s.rgb, alpha, s.bright && starSize > 1.7);
    }

    // 6. Primary nucleus glow
    const coreW = radius * 0.68 * zoom;
    const coreH = coreW * (0.2 + tiltFactor * 0.8);
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(roll);
    ctx.drawImage(coreSprite, -coreW * 0.5, -coreH * 0.5, coreW, coreH);
    ctx.restore();
    ctx.globalCompositeOperation = "source-over";

    // 7. Distant luminous sun with subtle anamorphic flare
    drawSun(tSeconds, trig);

    // 8. 3D astrolabe orbital rings + degree ticks + orbiting nodes
    drawOrbitalRings(tSeconds, trig);

    // 9. Shooting stars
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
