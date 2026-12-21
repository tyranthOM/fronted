(() => {
  "use strict";

  const canvas = document.getElementById("roar-canvas");
  const hero = document.getElementById("main-stage");
  const artwork = hero ? hero.querySelector(".roar-artwork") : null;
  if (!canvas || !hero) return;

  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  const prefersReduced = window.matchMedia
    ? window.matchMedia("(prefers-reduced-motion: reduce)")
    : { matches: false };

  // Palette sampled from the artwork: marigold, gold, amber, crimson hibiscus, teal cloud mist.
  const EMBER_PALETTE = [
    [255, 237, 200],
    [245, 198, 102],
    [232, 134, 42],
    [208, 72, 42]
  ];

  const PETAL_PALETTE = [
    { fill: "#d94326", shade: "#8c1e12" }, // hibiscus crimson
    { fill: "#bd2a1a", shade: "#70150d" }, // deep hibiscus red
    { fill: "#eb831c", shade: "#9e440e" }, // marigold orange
    { fill: "#f2ac3c", shade: "#a86114" }  // warm marigold gold
  ];

  const MAX_SPARKS = 180;
  const MAX_RIPPLES = 8;
  const MAX_ROAR_WAVES = 6;
  const MAX_DUST_TRAIL = 48;

  let width = 0;
  let height = 0;
  let dpr = 1;
  let embers = [];
  let petals = [];
  let mistPuffs = [];
  let sparks = [];
  let ripples = [];
  let roarWaves = [];
  let dustTrail = [];
  let rafId = null;
  let lastTime = 0;
  let elapsed = 0;
  let nextAmbientRoar = 5.5;
  let haloBoost = 0;
  let shakeAmount = 0;

  let parallaxTargetX = 0;
  let parallaxTargetY = 0;
  let parallaxX = 0;
  let parallaxY = 0;
  let windTarget = 0;
  let windCurrent = 0;
  let lastTrailSpawn = 0;
  let lastPointerX = 0;

  let sprites = [];
  let mistSprite = null;
  let haloGlowSprite = null;

  function isRoarActive() {
    return document.body.dataset.theme === "roar";
  }

  function makeGlowSprite(rgb) {
    const size = 32;
    const off = document.createElement("canvas");
    off.width = size;
    off.height = size;
    const octx = off.getContext("2d");
    if (!octx) return null;

    const half = size / 2;
    const grad = octx.createRadialGradient(half, half, 0, half, half, half);
    grad.addColorStop(0, "rgba(255, 250, 235, 1)");
    grad.addColorStop(0.28, `rgba(${rgb[0]}, ${rgb[1]}, ${rgb[2]}, 0.92)`);
    grad.addColorStop(0.65, `rgba(${rgb[0]}, ${rgb[1]}, ${rgb[2]}, 0.24)`);
    grad.addColorStop(1, `rgba(${rgb[0]}, ${rgb[1]}, ${rgb[2]}, 0)`);
    octx.fillStyle = grad;
    octx.fillRect(0, 0, size, size);
    return off;
  }

  function makeMistSprite() {
    const size = 192;
    const off = document.createElement("canvas");
    off.width = size;
    off.height = size;
    const octx = off.getContext("2d");
    if (!octx) return null;

    const half = size / 2;
    const grad = octx.createRadialGradient(half, half, 0, half, half, half);
    grad.addColorStop(0, "rgba(42, 92, 86, 0.26)");
    grad.addColorStop(0.45, "rgba(22, 58, 54, 0.13)");
    grad.addColorStop(1, "rgba(5, 19, 17, 0)");
    octx.fillStyle = grad;
    octx.fillRect(0, 0, size, size);
    return off;
  }

  function makeHaloGlowSprite() {
    const size = 256;
    const off = document.createElement("canvas");
    off.width = size;
    off.height = size;
    const octx = off.getContext("2d");
    if (!octx) return null;

    const half = size / 2;
    const grad = octx.createRadialGradient(half, half, 4, half, half, half);
    grad.addColorStop(0, "rgba(245, 198, 102, 0.22)");
    grad.addColorStop(0.4, "rgba(221, 148, 62, 0.1)");
    grad.addColorStop(0.75, "rgba(180, 96, 36, 0.03)");
    grad.addColorStop(1, "rgba(5, 19, 17, 0)");
    octx.fillStyle = grad;
    octx.fillRect(0, 0, size, size);
    return off;
  }

  function initSprites() {
    if (sprites.length === 0) {
      sprites = EMBER_PALETTE.map(makeGlowSprite);
    }
    if (!mistSprite) {
      mistSprite = makeMistSprite();
    }
    if (!haloGlowSprite) {
      haloGlowSprite = makeHaloGlowSprite();
    }
  }

  function pickPaletteIndex() {
    const r = Math.random();
    if (r < 0.36) return 0;
    if (r < 0.74) return 1;
    if (r < 0.92) return 2;
    return 3;
  }

  function createEmber(randomY) {
    const portrait = height > width;
    const spreadSide = Math.random();
    let xRatio;

    if (portrait) {
      xRatio = spreadSide < 0.5 ? Math.random() * 0.42 : 0.58 + Math.random() * 0.42;
      if (Math.random() < 0.25) {
        xRatio = Math.random();
      }
    } else {
      xRatio = spreadSide < 0.42 ? Math.random() * 0.34 :
               spreadSide < 0.84 ? 0.66 + Math.random() * 0.34 :
               0.28 + Math.random() * 0.44;
    }

    const depth = 0.45 + Math.random() * 0.85;
    const colorIdx = pickPaletteIndex();
    return {
      x: xRatio * width,
      y: randomY ? Math.random() * height : height + 8 + Math.random() * 36,
      depth,
      radius: (0.95 + Math.random() * 1.9) * depth,
      speedY: (10 + Math.random() * 18) * depth,
      swayAmp: (6 + Math.random() * 16) * depth,
      swayFreq: 0.35 + Math.random() * 0.5,
      phase: Math.random() * Math.PI * 2,
      twinkleFreq: 0.95 + Math.random() * 1.6,
      baseAlpha: (0.28 + Math.random() * 0.48) * Math.min(1, 0.55 + depth * 0.45),
      colorIdx
    };
  }

  function createPetal(randomY) {
    const fromLeft = Math.random() < 0.5;
    const palette = PETAL_PALETTE[Math.floor(Math.random() * PETAL_PALETTE.length)];
    const startX = randomY
      ? Math.random() * width
      : fromLeft
        ? Math.random() * width * 0.35
        : width * 0.65 + Math.random() * width * 0.35;

    return {
      x: startX,
      y: randomY ? Math.random() * height : -18 - Math.random() * 48,
      vx: (Math.random() - 0.5) * 16,
      vy: 16 + Math.random() * 20,
      size: 6.5 + Math.random() * 6.8,
      rot: Math.random() * Math.PI * 2,
      rotSpeed: (Math.random() - 0.5) * 1.6,
      flipPhase: Math.random() * Math.PI * 2,
      flipSpeed: 1.1 + Math.random() * 1.5,
      swayAmp: 14 + Math.random() * 22,
      swayFreq: 0.55 + Math.random() * 0.5,
      phase: Math.random() * Math.PI * 2,
      alpha: 0.6 + Math.random() * 0.3,
      fill: palette.fill,
      shade: palette.shade
    };
  }

  function seedScene() {
    const emberCount = width < 640 ? 28 : width < 1024 ? 40 : 54;
    embers = [];
    for (let i = 0; i < emberCount; i += 1) {
      embers.push(createEmber(true));
    }

    const petalCount = width < 640 ? 10 : width < 1024 ? 15 : 20;
    petals = [];
    for (let i = 0; i < petalCount; i += 1) {
      petals.push(createPetal(true));
    }

    const puffCount = width < 640 ? 6 : 9;
    mistPuffs = [];
    for (let i = 0; i < puffCount; i += 1) {
      mistPuffs.push({
        x: (i / puffCount) * width + Math.random() * (width / puffCount),
        y: height * (0.68 + Math.random() * 0.28),
        w: width * (0.28 + Math.random() * 0.2),
        h: height * (0.18 + Math.random() * 0.14),
        speedX: 6 + Math.random() * 10,
        alpha: 0.3 + Math.random() * 0.24,
        phase: Math.random() * Math.PI * 2
      });
    }
  }

  function resize(forceReseed) {
    const rect = hero.getBoundingClientRect();
    const nextW = Math.max(1, Math.round(rect.width));
    const nextH = Math.max(1, Math.round(rect.height));
    const nextDpr = Math.min(window.devicePixelRatio || 1, 2);

    const widthChanged = Math.abs(nextW - width) > 2;
    const heightChangedBig = Math.abs(nextH - height) > 120;
    const dprChanged = nextDpr !== dpr;

    if (!forceReseed && width > 0 && !widthChanged && !heightChangedBig && !dprChanged) {
      return;
    }

    const oldW = width;
    const oldH = height;
    width = nextW;
    height = nextH;
    dpr = nextDpr;

    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    canvas.style.width = `${width}px`;
    canvas.style.height = `${height}px`;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    if (embers.length === 0 || forceReseed) {
      seedScene();
    } else if (oldW > 0 && oldH > 0) {
      const sx = width / oldW;
      const sy = height / oldH;
      for (let i = 0; i < embers.length; i += 1) {
        embers[i].x *= sx;
        embers[i].y *= sy;
      }
      for (let i = 0; i < petals.length; i += 1) {
        petals[i].x *= sx;
        petals[i].y *= sy;
      }
      for (let i = 0; i < mistPuffs.length; i += 1) {
        mistPuffs[i].x *= sx;
        mistPuffs[i].y *= sy;
        mistPuffs[i].w *= sx;
        mistPuffs[i].h *= sy;
      }
    }
  }

  function triggerTigerRoar(strength) {
    if (!isRoarActive() || prefersReduced.matches || document.hidden || width <= 0 || height <= 0) {
      return;
    }
    const portrait = height > width;
    const leftOrigin = portrait ? { x: width * 0.24, y: height * 0.8 } : { x: width * 0.16, y: height * 0.6 };
    const rightOrigin = portrait ? { x: width * 0.76, y: height * 0.8 } : { x: width * 0.84, y: height * 0.6 };

    roarWaves.push(
      { x: leftOrigin.x, y: leftOrigin.y, dir: 1, life: 0, maxLife: 1.05, strength },
      { x: rightOrigin.x, y: rightOrigin.y, dir: -1, life: 0, maxLife: 1.05, strength }
    );
    if (roarWaves.length > MAX_ROAR_WAVES) {
      roarWaves.splice(0, roarWaves.length - MAX_ROAR_WAVES);
    }

    haloBoost = Math.min(1, haloBoost + 0.75 * strength);
    shakeAmount = Math.min(4.2, shakeAmount + 2.8 * strength);

    // Push drifting embers & petals inward along the twin acoustic pulse
    for (let i = 0; i < petals.length; i += 1) {
      const p = petals[i];
      const pushDir = p.x < width * 0.5 ? 1 : -1;
      p.vx += pushDir * (38 + Math.random() * 44) * strength;
      p.rotSpeed += pushDir * 1.1 * strength;
    }
  }

  function spawnSparkBurst(clientX, clientY) {
    if (!isRoarActive() || prefersReduced.matches || document.hidden) return;
    if (width <= 0 || height <= 0) return;

    const rect = canvas.getBoundingClientRect();
    const originX = clientX - rect.left;
    const originY = clientY - rect.top;
    if (originX < 0 || originY < 0 || originX > rect.width || originY > rect.height) return;

    // Trigger twin acoustic roar pulse from the tigers
    triggerTigerRoar(1.0);

    // Fine expanding gold echo ring at click point
    ripples.push({
      x: originX,
      y: originY,
      life: 0,
      maxLife: 0.82,
      maxRadius: Math.min(200, Math.max(105, width * 0.16))
    });
    if (ripples.length > MAX_RIPPLES) {
      ripples.splice(0, ripples.length - MAX_RIPPLES);
    }

    // Scatter nearby drifting petals
    for (let i = 0; i < petals.length; i += 1) {
      const p = petals[i];
      const dx = p.x - originX;
      const dy = p.y - originY;
      const dist = Math.hypot(dx, dy);
      if (dist > 0.5 && dist < 240) {
        const push = (1 - dist / 240) * 145;
        p.vx += (dx / dist) * push;
        p.vy += (dy / dist) * push * 0.65;
        p.rotSpeed += (dx >= 0 ? 1 : -1) * 1.8;
      }
    }

    // Warm marigold and gold spark burst with streak velocity
    const count = 20 + Math.floor(Math.random() * 8);
    for (let i = 0; i < count; i += 1) {
      const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.35;
      const speed = 42 + Math.random() * 118;
      const colorIdx = Math.random() < 0.14 ? 3 : Math.random() < 0.5 ? 2 : Math.random() < 0.8 ? 1 : 0;
      sparks.push({
        x: originX,
        y: originY,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 22,
        life: 0,
        maxLife: 0.58 + Math.random() * 0.58,
        radius: 1.2 + Math.random() * 2.1,
        colorIdx
      });
    }

    if (sparks.length > MAX_SPARKS) {
      sparks.splice(0, sparks.length - MAX_SPARKS);
    }

    startLoop();
  }

  function applyArtworkTransform() {
    if (!artwork) return;
    if (prefersReduced.matches) {
      artwork.style.transform = "translate3d(0, 0, 0) scale(1.03)";
      return;
    }
    const breathScale = 1.036 + Math.sin(elapsed * 0.48) * 0.006 + haloBoost * 0.01;
    const shakeX = shakeAmount > 0.05 ? Math.sin(elapsed * 78) * shakeAmount : 0;
    const shakeY = shakeAmount > 0.05 ? Math.cos(elapsed * 91) * shakeAmount * 0.65 : 0;
    const tx = (parallaxX * -12 + shakeX).toFixed(2);
    const ty = (parallaxY * -7 + shakeY).toFixed(2);
    artwork.style.transform = `translate3d(${tx}px, ${ty}px, 0) scale(${breathScale.toFixed(4)})`;
  }

  function update(dt) {
    elapsed += dt;

    parallaxX += (parallaxTargetX - parallaxX) * Math.min(1, dt * 4.2);
    parallaxY += (parallaxTargetY - parallaxY) * Math.min(1, dt * 4.2);
    windCurrent += (windTarget - windCurrent) * Math.min(1, dt * 3.4);
    windTarget *= Math.pow(0.24, dt);
    haloBoost = Math.max(0, haloBoost - dt * 1.15);
    shakeAmount *= Math.pow(0.015, dt);
    if (shakeAmount < 0.04) shakeAmount = 0;

    if (elapsed >= nextAmbientRoar) {
      nextAmbientRoar = elapsed + 8.5 + Math.random() * 4.5;
      triggerTigerRoar(0.45);
    }

    for (let i = 0; i < mistPuffs.length; i += 1) {
      const m = mistPuffs[i];
      m.x += (m.speedX + windCurrent * 0.42) * dt;
      if (m.x - m.w * 0.5 > width + 50) {
        m.x = -m.w * 0.5 - 30;
      }
      if (m.x + m.w * 0.5 < -50) {
        m.x = width + m.w * 0.5 + 30;
      }
    }

    for (let i = 0; i < embers.length; i += 1) {
      const e = embers[i];
      e.x += windCurrent * 0.35 * e.depth * dt;
      e.y -= e.speedY * dt;
      if (e.x < -20) e.x = width + 20;
      if (e.x > width + 20) e.x = -20;
      if (e.y < -14) {
        embers[i] = createEmber(false);
      }
    }

    for (let i = 0; i < petals.length; i += 1) {
      const p = petals[i];
      p.vx *= Math.pow(0.42, dt);
      p.vy += (22 - p.vy) * Math.min(1, dt * 1.4);
      p.x += (p.vx + windCurrent * 0.55 + Math.sin(elapsed * p.swayFreq + p.phase) * p.swayAmp) * dt;
      p.y += p.vy * dt;
      p.rot += p.rotSpeed * dt;
      p.rotSpeed *= Math.pow(0.75, dt);
      if (Math.abs(p.rotSpeed) < 0.35) {
        p.rotSpeed += (p.rotSpeed >= 0 ? 1 : -1) * 0.12 * dt;
      }

      if (p.y > height + 24 || p.x < -70 || p.x > width + 70) {
        petals[i] = createPetal(false);
      }
    }

    for (let i = sparks.length - 1; i >= 0; i -= 1) {
      const s = sparks[i];
      s.life += dt;
      if (s.life >= s.maxLife) {
        sparks.splice(i, 1);
        continue;
      }
      const drag = Math.pow(0.28, dt);
      s.vx *= drag;
      s.vy = s.vy * drag - 16 * dt;
      s.x += (s.vx + windCurrent * 0.25) * dt;
      s.y += s.vy * dt;
    }

    for (let i = dustTrail.length - 1; i >= 0; i -= 1) {
      const d = dustTrail[i];
      d.life += dt;
      if (d.life >= d.maxLife) {
        dustTrail.splice(i, 1);
        continue;
      }
      d.x += d.vx * dt;
      d.y += d.vy * dt;
    }

    for (let i = ripples.length - 1; i >= 0; i -= 1) {
      const r = ripples[i];
      r.life += dt;
      if (r.life >= r.maxLife) {
        ripples.splice(i, 1);
      }
    }

    for (let i = roarWaves.length - 1; i >= 0; i -= 1) {
      const w = roarWaves[i];
      w.life += dt;
      if (w.life >= w.maxLife) {
        roarWaves.splice(i, 1);
      }
    }
  }

  function drawSunburstHalo() {
    const portrait = height > width;
    const cx = width * 0.5 + parallaxX * -8;
    const cy = (portrait ? height * 0.34 : height * 0.45) + parallaxY * -5;
    const innerR = portrait ? Math.min(width, height) * 0.24 : Math.min(width, height) * 0.22;
    const outerR = innerR + (portrait ? 40 : 66) + haloBoost * 24;
    const rayCount = 48;
    const breathe = 0.8 + 0.2 * Math.sin(elapsed * 0.85) + haloBoost * 0.7;

    if (haloGlowSprite) {
      const glowSize = outerR * 2.9;
      ctx.save();
      ctx.globalAlpha = Math.min(1, 0.48 + Math.sin(elapsed * 0.7) * 0.12 + haloBoost * 0.42);
      ctx.drawImage(haloGlowSprite, cx - glowSize * 0.5, cy - glowSize * 0.5, glowSize, glowSize);
      ctx.restore();
    }

    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(elapsed * 0.032 + haloBoost * 0.08);

    // Delicate inner halo ring echoing the painted halos around the tigers
    ctx.strokeStyle = `rgba(235, 188, 119, ${Math.min(0.6, 0.11 * breathe).toFixed(3)})`;
    ctx.lineWidth = 0.85;
    ctx.beginPath();
    ctx.arc(0, 0, innerR, 0, Math.PI * 2);
    ctx.stroke();

    // Alternating fine sunburst rays
    ctx.strokeStyle = `rgba(235, 188, 119, ${Math.min(0.65, 0.15 * breathe).toFixed(3)})`;
    ctx.lineWidth = 0.75;
    ctx.beginPath();
    for (let i = 0; i < rayCount; i += 1) {
      const a = (i / rayCount) * Math.PI * 2;
      const len = i % 2 === 0 ? outerR : innerR + (outerR - innerR) * 0.58;
      ctx.moveTo(Math.cos(a) * (innerR + 3), Math.sin(a) * (innerR + 3));
      ctx.lineTo(Math.cos(a) * len, Math.sin(a) * len);
    }
    ctx.stroke();
    ctx.restore();

    // Counter-rotating subtle dashed outer compass ring
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(-elapsed * 0.018);
    ctx.setLineDash([4, 14]);
    ctx.strokeStyle = `rgba(245, 206, 128, ${Math.min(0.45, 0.11 * breathe).toFixed(3)})`;
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    ctx.arc(0, 0, outerR + 14, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  function drawRoarWaves() {
    for (let i = 0; i < roarWaves.length; i += 1) {
      const w = roarWaves[i];
      const baseAngle = w.dir > 0 ? 0 : Math.PI;
      const spread = 0.62;
      for (let ring = 0; ring < 3; ring += 1) {
        const delayed = w.life - ring * 0.14;
        if (delayed <= 0 || delayed >= w.maxLife) continue;
        const p = delayed / w.maxLife;
        const eased = 1 - Math.pow(1 - p, 2.2);
        const radius = 22 + eased * (Math.min(width * 0.36, 380) + w.strength * 70);
        const alpha = Math.pow(1 - p, 1.55) * (0.62 * w.strength);
        if (alpha <= 0.01) continue;

        ctx.strokeStyle = `rgba(248, 208, 128, ${Math.min(1, alpha).toFixed(3)})`;
        ctx.lineWidth = Math.max(0.85, (1 - p) * 2.6);
        ctx.beginPath();
        ctx.arc(w.x, w.y, radius, baseAngle - spread, baseAngle + spread);
        ctx.stroke();
      }
    }
  }

  function drawMist() {
    if (!mistSprite) return;
    for (let i = 0; i < mistPuffs.length; i += 1) {
      const m = mistPuffs[i];
      const bobY = m.y + Math.sin(elapsed * 0.28 + m.phase) * 11;
      const ox = m.x + parallaxX * -18;
      ctx.globalAlpha = Math.min(1, m.alpha);
      ctx.drawImage(mistSprite, ox - m.w * 0.5, bobY - m.h * 0.5, m.w, m.h);
    }
    ctx.globalAlpha = 1;
  }

  function drawPetals() {
    for (let i = 0; i < petals.length; i += 1) {
      const p = petals[i];
      const edgeFade = p.y < 50 ? Math.max(0, p.y / 50) :
                       p.y > height - 60 ? Math.max(0, (height - p.y) / 60) : 1;
      const alpha = Math.min(1, p.alpha * edgeFade);
      if (alpha <= 0.02) continue;

      const flip = Math.cos(elapsed * p.flipSpeed + p.flipPhase);
      const scaleY = Math.max(0.22, Math.abs(flip));

      ctx.save();
      ctx.translate(p.x + parallaxX * -14, p.y);
      ctx.rotate(p.rot);
      ctx.scale(1, scaleY);
      ctx.globalAlpha = alpha;
      ctx.fillStyle = flip >= 0 ? p.fill : p.shade;

      const s = p.size;
      ctx.beginPath();
      ctx.moveTo(-s * 0.9, 0);
      ctx.quadraticCurveTo(-s * 0.2, -s * 0.72, s * 0.85, -s * 0.08);
      ctx.quadraticCurveTo(s * 0.15, s * 0.68, -s * 0.9, 0);
      ctx.closePath();
      ctx.fill();

      // Fine central petal vein
      ctx.strokeStyle = "rgba(255, 224, 152, 0.24)";
      ctx.lineWidth = 0.6;
      ctx.beginPath();
      ctx.moveTo(-s * 0.7, 0);
      ctx.lineTo(s * 0.6, -s * 0.04);
      ctx.stroke();

      ctx.restore();
    }
    ctx.globalAlpha = 1;
  }

  function drawRipples() {
    for (let i = 0; i < ripples.length; i += 1) {
      const r = ripples[i];
      const p = r.life / r.maxLife;
      const eased = 1 - Math.pow(1 - p, 2.4);
      const radius = 6 + r.maxRadius * eased;
      const alpha = Math.pow(1 - p, 1.8) * 0.56;
      if (alpha <= 0.01) continue;

      ctx.strokeStyle = `rgba(245, 206, 128, ${alpha.toFixed(3)})`;
      ctx.lineWidth = 1.05;
      ctx.beginPath();
      ctx.arc(r.x, r.y, radius, 0, Math.PI * 2);
      ctx.stroke();

      if (radius > 22) {
        ctx.strokeStyle = `rgba(232, 134, 42, ${(alpha * 0.48).toFixed(3)})`;
        ctx.lineWidth = 0.65;
        ctx.beginPath();
        ctx.arc(r.x, r.y, radius * 0.68, 0, Math.PI * 2);
        ctx.stroke();
      }
    }
  }

  function draw() {
    ctx.clearRect(0, 0, width, height);
    applyArtworkTransform();

    drawSunburstHalo();
    drawRoarWaves();
    drawMist();
    drawPetals();

    ctx.globalCompositeOperation = "lighter";

    for (let i = 0; i < embers.length; i += 1) {
      const e = embers[i];
      const sprite = sprites[e.colorIdx];
      if (!sprite) continue;

      const driftX =
        e.x + Math.sin(elapsed * e.swayFreq + e.phase) * e.swayAmp + parallaxX * -20 * e.depth;
      const edgeFadeY = e.y < 70 ? Math.max(0, e.y / 70) :
                        e.y > height - 60 ? Math.max(0, (height - e.y) / 60) : 1;
      const twinkle = 0.6 + 0.4 * Math.sin(elapsed * e.twinkleFreq + e.phase * 1.7);
      const alpha = Math.min(1, e.baseAlpha * twinkle * edgeFadeY);
      if (alpha <= 0.01) continue;

      const drawSize = e.radius * 5.2;
      ctx.globalAlpha = alpha;
      ctx.drawImage(sprite, driftX - drawSize * 0.5, e.y - drawSize * 0.5, drawSize, drawSize);
    }

    // Subtle wind-swept gold dust trail following pointer movement
    for (let i = 0; i < dustTrail.length; i += 1) {
      const d = dustTrail[i];
      const sprite = sprites[d.colorIdx];
      if (!sprite) continue;
      const fade = Math.pow(1 - d.life / d.maxLife, 1.4);
      const drawSize = d.radius * 4.5 * (1 - d.life / d.maxLife * 0.4);
      ctx.globalAlpha = Math.min(1, fade * 0.52);
      ctx.drawImage(sprite, d.x - drawSize * 0.5, d.y - drawSize * 0.5, drawSize, drawSize);
    }

    // Fast click sparks with subtle fiery streaks
    for (let i = 0; i < sparks.length; i += 1) {
      const s = sparks[i];
      const sprite = sprites[s.colorIdx];
      if (!sprite) continue;

      const progress = s.life / s.maxLife;
      const fade = Math.pow(1 - progress, 1.5);
      const drawSize = s.radius * (5.0 - progress * 2.2);
      ctx.globalAlpha = Math.min(1, fade * 0.95);
      ctx.drawImage(sprite, s.x - drawSize * 0.5, s.y - drawSize * 0.5, drawSize, drawSize);

      ctx.strokeStyle = `rgba(255, 214, 128, ${(fade * 0.5).toFixed(3)})`;
      ctx.lineWidth = Math.max(0.6, s.radius * 0.75);
      ctx.beginPath();
      ctx.moveTo(s.x, s.y);
      ctx.lineTo(s.x - s.vx * 0.036, s.y - s.vy * 0.036);
      ctx.stroke();
    }

    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = "source-over";

    drawRipples();
  }

  function stopLoop() {
    if (rafId !== null) {
      window.cancelAnimationFrame(rafId);
      rafId = null;
    }
  }

  function clearCanvas() {
    sparks = [];
    ripples = [];
    roarWaves = [];
    dustTrail = [];
    haloBoost = 0;
    shakeAmount = 0;
    if (artwork) {
      artwork.style.transform = "translate3d(0, 0, 0) scale(1.03)";
    }
    if (width > 0 && height > 0) {
      ctx.clearRect(0, 0, width, height);
    }
  }

  function tick(now) {
    rafId = null;
    if (!isRoarActive() || document.hidden || prefersReduced.matches) {
      return;
    }

    const dt = Math.min(0.05, Math.max(0, (now - lastTime) / 1000));
    lastTime = now;

    update(dt);
    draw();

    rafId = window.requestAnimationFrame(tick);
  }

  function startLoop() {
    if (rafId !== null || !isRoarActive() || document.hidden || prefersReduced.matches) {
      return;
    }
    lastTime = performance.now();
    rafId = window.requestAnimationFrame(tick);
  }

  function syncState() {
    if (!isRoarActive()) {
      stopLoop();
      clearCanvas();
      return;
    }

    initSprites();
    resize(false);

    if (prefersReduced.matches) {
      stopLoop();
      sparks = [];
      ripples = [];
      roarWaves = [];
      dustTrail = [];
      if (!document.hidden) draw();
      return;
    }

    if (document.hidden) {
      stopLoop();
      return;
    }

    nextAmbientRoar = elapsed + 2.4;
    draw();
    startLoop();
  }

  document.addEventListener("festival-theme-change", syncState);

  document.addEventListener("visibilitychange", () => {
    if (!isRoarActive()) return;
    if (document.hidden) {
      stopLoop();
    } else if (!prefersReduced.matches) {
      startLoop();
    }
  });

  let resizeTimer = 0;
  window.addEventListener("resize", () => {
    if (!isRoarActive()) return;
    window.clearTimeout(resizeTimer);
    resizeTimer = window.setTimeout(() => {
      if (!isRoarActive()) return;
      resize(false);
      if (!document.hidden) draw();
    }, 90);
  });

  const onReducedChange = () => {
    if (!isRoarActive()) return;
    if (prefersReduced.matches) {
      stopLoop();
      sparks = [];
      ripples = [];
      roarWaves = [];
      dustTrail = [];
      if (!document.hidden) draw();
    } else if (!document.hidden) {
      startLoop();
    }
  };
  if (typeof prefersReduced.addEventListener === "function") {
    prefersReduced.addEventListener("change", onReducedChange);
  }

  window.addEventListener(
    "pointermove",
    (event) => {
      if (!isRoarActive() || prefersReduced.matches || event.pointerType === "touch") return;
      const rect = hero.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      parallaxTargetX = Math.max(-1, Math.min(1, ((event.clientX - rect.left) / rect.width - 0.5) * 2));
      parallaxTargetY = Math.max(-1, Math.min(1, ((event.clientY - rect.top) / rect.height - 0.5) * 2));

      const dx = lastPointerX ? event.clientX - lastPointerX : 0;
      lastPointerX = event.clientX;
      windTarget = Math.max(-80, Math.min(80, windTarget + dx * 0.5));

      const now = performance.now();
      if (now - lastTrailSpawn > 36 && Math.abs(dx) > 1.5) {
        const cRect = canvas.getBoundingClientRect();
        const tx = event.clientX - cRect.left;
        const ty = event.clientY - cRect.top;
        if (tx >= 0 && ty >= 0 && tx <= cRect.width && ty <= cRect.height) {
          lastTrailSpawn = now;
          dustTrail.push({
            x: tx + (Math.random() - 0.5) * 8,
            y: ty + (Math.random() - 0.5) * 8,
            vx: dx * 0.8 + (Math.random() - 0.5) * 18,
            vy: -16 - Math.random() * 20,
            life: 0,
            maxLife: 0.55 + Math.random() * 0.35,
            radius: 1.0 + Math.random() * 1.1,
            colorIdx: Math.random() < 0.55 ? 0 : 1
          });
          if (dustTrail.length > MAX_DUST_TRAIL) {
            dustTrail.shift();
          }
        }
      }
    },
    { passive: true }
  );

  hero.addEventListener("click", (event) => {
    if (!isRoarActive() || prefersReduced.matches) return;
    if (event.target && typeof event.target.closest === "function" && event.target.closest("a, button, dialog, nav")) return;
    if (window.getSelection && String(window.getSelection()).length > 0) return;
    spawnSparkBurst(event.clientX, event.clientY);
  });

  window.addEventListener("keydown", (event) => {
    if (!isRoarActive() || prefersReduced.matches) return;
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    if (document.querySelector("dialog[open], #theme-menu:not([hidden])")) return;
    const tag = event.target && event.target.tagName;
    if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
    if (event.key === "r" || event.key === "R") {
      triggerTigerRoar(1.0);
    }
  });

  syncState();
})();
