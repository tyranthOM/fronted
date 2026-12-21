(() => {
  "use strict";

  const canvas = document.getElementById("jungle-canvas");
  const hero = document.getElementById("main-stage");
  const artwork = document.getElementById("jungle-artwork");
  if (!canvas || !hero) return;

  const ctx = canvas.getContext("2d", { alpha: true });
  if (!ctx) return;

  const reducedMotionQuery = window.matchMedia
    ? window.matchMedia("(prefers-reduced-motion: reduce)")
    : null;

  const MAX_DPR = 2;
  const MAX_LEAVES = 64;
  const MAX_RIPPLES = 5;

  let width = 0;
  let height = 0;
  let dpr = 1;
  let rafId = 0;
  let active = false;
  let lastTimestamp = 0;
  let elapsed = 0;

  let parallaxTargetX = 0;
  let parallaxTargetY = 0;
  let parallaxX = 0;
  let parallaxY = 0;
  let breezeTarget = 0;
  let breezeCurrent = 0;
  let pointerDown = false;
  let pointerId = null;
  let pointerStartX = 0;
  let pointerStartY = 0;
  let pointerLastX = 0;
  let pointerDragged = false;

  let mistSprite = null;
  let fogLayers = [];
  let shafts = [];
  let motes = [];
  let fireflies = [];
  const fallingLeaves = [];
  const ripples = [];

  function clamp(v, min, max) {
    return v < min ? min : v > max ? max : v;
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

  function isJungleActive() {
    return document.body.dataset.theme === "jungle";
  }

  function createMistSprite() {
    const off = document.createElement("canvas");
    off.width = 256;
    off.height = 128;
    const octx = off.getContext("2d");
    if (!octx) return null;
    const grad = octx.createRadialGradient(128, 64, 4, 128, 64, 120);
    grad.addColorStop(0, "rgba(218, 226, 200, 1)");
    grad.addColorStop(0.42, "rgba(182, 202, 174, 0.45)");
    grad.addColorStop(0.75, "rgba(130, 158, 134, 0.14)");
    grad.addColorStop(1, "rgba(90, 120, 98, 0)");
    octx.save();
    octx.scale(1, 0.5);
    octx.fillStyle = grad;
    octx.beginPath();
    octx.arc(128, 128, 120, 0, Math.PI * 2);
    octx.fill();
    octx.restore();
    return off;
  }

  function buildAtmosphere() {
    const rand = mulberry32(0x3b8e9a41);
    const isNarrow = width < 768;
    if (!mistSprite) mistSprite = createMistSprite();

    // Soft drifting rainforest ground/midground mist clouds
    fogLayers = [];
    const fogCount = isNarrow ? 6 : 9;
    for (let i = 0; i < fogCount; i += 1) {
      const depth = i / Math.max(1, fogCount - 1);
      fogLayers.push({
        x: rand() * (width + 420) - 210,
        yFrac: 0.34 + depth * 0.62 + (rand() - 0.5) * 0.08,
        w: width * (0.48 + rand() * 0.46),
        h: height * (0.24 + rand() * 0.2),
        speed: (7 + rand() * 14) * (i % 2 === 0 ? 1 : -1) * (0.55 + depth * 0.6),
        alpha: 0.06 + rand() * 0.07,
        depth: 0.35 + depth * 0.65
      });
    }

    // Subtle crepuscular morning light shafts filtering through canopy gaps
    shafts = [];
    const shaftCount = isNarrow ? 3 : 5;
    for (let i = 0; i < shaftCount; i += 1) {
      shafts.push({
        xFrac: 0.18 + (i / Math.max(1, shaftCount - 1)) * 0.58 + (rand() - 0.5) * 0.08,
        topW: 48 + rand() * 88,
        botW: 160 + rand() * 210,
        slant: 0.22 + rand() * 0.18,
        alpha: 0.022 + rand() * 0.032,
        phase: rand() * Math.PI * 2,
        speed: 0.18 + rand() * 0.18
      });
    }

    // Fine sunlit moisture and pollen motes scaled by depth
    motes = [];
    const moteCount = isNarrow ? 26 : 52;
    for (let i = 0; i < moteCount; i += 1) {
      const depth = 0.25 + rand() * 0.9;
      motes.push({
        x: rand() * width,
        y: rand() * height,
        r: (0.65 + rand() * 1.45) * depth,
        vx: (rand() - 0.5) * 6 * depth,
        vy: (-3.5 - rand() * 7.5) * depth,
        swayPhase: rand() * Math.PI * 2,
        swayAmp: 6 + rand() * 14,
        alpha: 0.14 + rand() * 0.28,
        depth
      });
    }

    // Sparse natural fireflies tucked mostly into shadowed side foliage
    fireflies = [];
    const flyCount = isNarrow ? 12 : 22;
    for (let i = 0; i < flyCount; i += 1) {
      const sideBias = rand() < 0.72;
      const x = sideBias
        ? rand() < 0.5
          ? rand() * width * 0.34
          : width * (0.66 + rand() * 0.34)
        : width * (0.28 + rand() * 0.44);
      fireflies.push({
        x,
        y: height * (0.22 + rand() * 0.7),
        vx: (rand() - 0.5) * 10,
        vy: (rand() - 0.5) * 7,
        size: 1.2 + rand() * 1.6,
        phase: rand() * Math.PI * 2,
        pulseSpeed: 0.9 + rand() * 1.3,
        warm: rand() > 0.4
      });
    }
  }

  function resize() {
    const rect = hero.getBoundingClientRect();
    width = Math.max(1, Math.round(rect.width));
    height = Math.max(1, Math.round(rect.height));
    dpr = clamp(window.devicePixelRatio || 1, 1, MAX_DPR);

    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    canvas.style.width = width + "px";
    canvas.style.height = height + "px";
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    buildAtmosphere();
  }

  function applyArtworkParallax() {
    if (!artwork) return;
    if (prefersReducedMotion()) {
      artwork.style.transform = "translate3d(0, 0, 0) scale(1.04)";
      return;
    }
    const breath = 1.05 + Math.sin(elapsed * 0.14) * 0.01;
    const tx = (parallaxX * -14 - breezeCurrent * 0.12).toFixed(2);
    const ty = (parallaxY * -9).toFixed(2);
    artwork.style.transform = `translate3d(${tx}px, ${ty}px, 0) scale(${breath.toFixed(4)})`;
  }

  function drawLightShafts(t) {
    ctx.save();
    ctx.globalCompositeOperation = "screen";
    for (let i = 0; i < shafts.length; i += 1) {
      const s = shafts[i];
      const breathe = 0.68 + 0.32 * Math.sin(t * s.speed + s.phase);
      const centerX = s.xFrac * width + parallaxX * -20 + Math.sin(t * 0.12 + s.phase) * 18;
      const beamLen = height * 1.25;
      const beamHalfW = (s.topW + s.botW) * 0.42;
      const angle = Math.atan2(height * s.slant, height);

      ctx.save();
      ctx.translate(centerX, -height * 0.08);
      ctx.rotate(-angle);
      // Soft feathered elliptical light shaft (zero hard polygon edges)
      const grad = ctx.createRadialGradient(0, beamLen * 0.25, 0, 0, beamLen * 0.4, beamLen * 0.65);
      grad.addColorStop(0, `rgba(242, 232, 194, ${(s.alpha * 1.15 * breathe).toFixed(4)})`);
      grad.addColorStop(0.5, `rgba(216, 224, 184, ${(s.alpha * 0.55 * breathe).toFixed(4)})`);
      grad.addColorStop(1, "rgba(120, 152, 118, 0)");

      ctx.translate(0, beamLen * 0.38);
      ctx.scale(beamHalfW / (beamLen * 0.55), 1);
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(0, 0, beamLen * 0.55, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    ctx.restore();
  }

  function drawFogLayers() {
    if (!mistSprite) return;
    ctx.save();
    for (let i = 0; i < fogLayers.length; i += 1) {
      const f = fogLayers[i];
      const fx = f.x + parallaxX * -26 * f.depth;
      const fy = f.yFrac * height + parallaxY * -10 * f.depth;
      ctx.globalAlpha = f.alpha;
      ctx.drawImage(mistSprite, fx - f.w * 0.5, fy - f.h * 0.5, f.w, f.h);
    }
    ctx.restore();
  }

  function drawMotes(t) {
    ctx.save();
    for (let i = 0; i < motes.length; i += 1) {
      const m = motes[i];
      const mx = m.x + Math.sin(t * 0.55 + m.swayPhase) * m.swayAmp + parallaxX * -24 * m.depth;
      const my = m.y + parallaxY * -10 * m.depth;
      ctx.fillStyle = `rgba(234, 232, 200, ${m.alpha.toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(mx, my, m.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  function drawFireflies(t) {
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    for (let i = 0; i < fireflies.length; i += 1) {
      const f = fireflies[i];
      const wave = 0.5 + 0.5 * Math.sin(t * f.pulseSpeed + f.phase);
      const pulse = 0.14 + 0.86 * Math.pow(wave, 2.2);
      if (pulse < 0.16) continue;
      const r = f.size * (2.4 + pulse * 2.1);
      const fx = f.x + parallaxX * -30;
      const fy = f.y + parallaxY * -12;
      const core = f.warm ? "rgba(244, 224, 146," : "rgba(216, 232, 152,";
      const grad = ctx.createRadialGradient(fx, fy, 0, fx, fy, r);
      grad.addColorStop(0, `${core} ${(0.72 * pulse).toFixed(3)})`);
      grad.addColorStop(0.35, `${core} ${(0.22 * pulse).toFixed(3)})`);
      grad.addColorStop(1, "rgba(180, 198, 110, 0)");
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(fx, fy, r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  function drawRipples() {
    for (let i = 0; i < ripples.length; i += 1) {
      const rp = ripples[i];
      const progress = rp.age / rp.life;
      const alpha = (1 - progress) * 0.28;
      const radius = 12 + progress * 128;
      ctx.strokeStyle = `rgba(220, 228, 196, ${alpha.toFixed(3)})`;
      ctx.lineWidth = Math.max(0.6, (1 - progress) * 1.6);
      ctx.beginPath();
      ctx.arc(rp.x, rp.y, radius, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  function drawFallingLeaves() {
    for (let i = 0; i < fallingLeaves.length; i += 1) {
      const lf = fallingLeaves[i];
      const lifeRatio = clamp(1 - lf.age / lf.maxAge, 0, 1);
      const flip = 0.22 + 0.78 * Math.abs(Math.cos(lf.tumble));
      ctx.save();
      ctx.globalAlpha = lifeRatio * 0.88;
      ctx.translate(lf.x, lf.y);
      ctx.rotate(lf.rot);
      ctx.scale(1, flip);

      ctx.fillStyle = lf.color;
      ctx.beginPath();
      ctx.moveTo(-lf.size, 0);
      ctx.quadraticCurveTo(-lf.size * 0.15, -lf.size * 0.52, lf.size, 0);
      ctx.quadraticCurveTo(-lf.size * 0.15, lf.size * 0.48, -lf.size, 0);
      ctx.closePath();
      ctx.fill();

      ctx.strokeStyle = "rgba(218, 226, 184, 0.28)";
      ctx.lineWidth = 0.75;
      ctx.beginPath();
      ctx.moveTo(-lf.size * 0.85, 0);
      ctx.lineTo(lf.size * 0.85, 0);
      ctx.stroke();
      ctx.restore();
    }
  }

  function updateSimulation(dt) {
    elapsed += dt;
    parallaxX += (parallaxTargetX - parallaxX) * Math.min(1, dt * 3.8);
    parallaxY += (parallaxTargetY - parallaxY) * Math.min(1, dt * 3.8);
    breezeCurrent += (breezeTarget - breezeCurrent) * Math.min(1, dt * 3.2);
    breezeTarget *= Math.pow(0.26, dt);

    for (let i = 0; i < fogLayers.length; i += 1) {
      const f = fogLayers[i];
      f.x += (f.speed + breezeCurrent * 0.45 * f.depth) * dt;
      if (f.x - f.w * 0.5 > width + 80) f.x = -f.w * 0.5 - 60;
      if (f.x + f.w * 0.5 < -80) f.x = width + f.w * 0.5 + 60;
    }

    for (let i = 0; i < motes.length; i += 1) {
      const m = motes[i];
      m.x += (m.vx + breezeCurrent * 0.35 * m.depth) * dt;
      m.y += m.vy * dt;
      if (m.y < -12) {
        m.y = height + 12;
        m.x = Math.random() * width;
      }
      if (m.x > width + 20) m.x = -20;
      if (m.x < -20) m.x = width + 20;
    }

    for (let i = 0; i < fireflies.length; i += 1) {
      const f = fireflies[i];
      f.vx += Math.sin(elapsed * 0.65 + f.phase) * 3.8 * dt;
      f.vy += Math.cos(elapsed * 0.55 + f.phase * 1.3) * 3.1 * dt;
      f.vx *= Math.pow(0.58, dt);
      f.vy *= Math.pow(0.58, dt);
      f.x += (f.vx + breezeCurrent * 0.14) * dt;
      f.y += f.vy * dt;
      if (f.x < -20) f.x = width + 20;
      if (f.x > width + 20) f.x = -20;
      if (f.y < height * 0.14) f.vy += 12 * dt;
      if (f.y > height * 0.94) f.vy -= 12 * dt;
    }

    for (let i = ripples.length - 1; i >= 0; i -= 1) {
      ripples[i].age += dt;
      if (ripples[i].age >= ripples[i].life) ripples.splice(i, 1);
    }

    for (let i = fallingLeaves.length - 1; i >= 0; i -= 1) {
      const lf = fallingLeaves[i];
      lf.age += dt;
      lf.vy += 38 * dt;
      lf.vx += Math.sin(elapsed * 2.8 + lf.phase) * 26 * dt + breezeCurrent * 0.45 * dt;
      lf.vx *= Math.pow(0.42, dt);
      lf.vy = Math.min(lf.vy, 82);
      lf.x += lf.vx * dt;
      lf.y += lf.vy * dt;
      lf.rot += lf.rotSpeed * dt;
      lf.tumble += lf.tumbleSpeed * dt;
      if (lf.age >= lf.maxAge || lf.y > height + 36) {
        fallingLeaves.splice(i, 1);
      }
    }
  }

  function renderFrame() {
    ctx.clearRect(0, 0, width, height);
    applyArtworkParallax();
    drawLightShafts(elapsed);
    drawFogLayers();
    drawRipples();
    drawMotes(elapsed);
    drawFireflies(elapsed);
    drawFallingLeaves();
  }

  function loop(timestamp) {
    if (!active || document.hidden || prefersReducedMotion()) {
      rafId = 0;
      return;
    }
    if (!lastTimestamp) lastTimestamp = timestamp;
    const dt = clamp((timestamp - lastTimestamp) / 1000, 0.001, 0.05);
    lastTimestamp = timestamp;

    updateSimulation(dt);
    renderFrame();
    rafId = window.requestAnimationFrame(loop);
  }

  const LEAF_COLORS = ["#274124", "#375429", "#4f6831", "#6c6430", "#1e331c"];

  function spawnCanopyRustle(clientX, clientY) {
    if (!active || prefersReducedMotion()) return;
    const rect = canvas.getBoundingClientRect();
    const x = clientX - rect.left;
    const y = clientY - rect.top;
    if (x < 0 || x > width || y < 0 || y > height) return;

    if (ripples.length >= MAX_RIPPLES) ripples.shift();
    ripples.push({ x, y, age: 0, life: 1.5 });

    for (let i = 0; i < 10; i += 1) {
      if (fallingLeaves.length >= MAX_LEAVES) fallingLeaves.shift();
      const angle = (Math.PI * 2 * i) / 10 + (Math.random() - 0.5) * 0.45;
      const speed = 28 + Math.random() * 68;
      fallingLeaves.push({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed * 0.55 - 24,
        size: 5 + Math.random() * 6,
        rot: Math.random() * Math.PI * 2,
        rotSpeed: (Math.random() - 0.5) * 3.2,
        tumble: Math.random() * Math.PI * 2,
        tumbleSpeed: 2 + Math.random() * 2.4,
        phase: Math.random() * Math.PI * 2,
        age: 0,
        maxAge: 2.8 + Math.random() * 1.4,
        color: LEAF_COLORS[i % LEAF_COLORS.length]
      });
    }

    for (let i = 0; i < fireflies.length; i += 1) {
      const f = fireflies[i];
      const dx = f.x - x;
      const dy = f.y - y;
      const dist = Math.hypot(dx, dy);
      if (dist > 1 && dist < 210) {
        const push = (1 - dist / 210) * 90;
        f.vx += (dx / dist) * push;
        f.vy += (dy / dist) * push;
      }
    }
  }

  function isInteractiveTarget(target) {
    if (!target || typeof target.closest !== "function") return false;
    return Boolean(
      target.closest("a, button, dialog, input, select, textarea, .bar, .quick, .pillars-strip, .site-footer")
    );
  }

  hero.addEventListener("pointerdown", (event) => {
    if (!active || prefersReducedMotion()) return;
    if (event.button !== undefined && event.button !== 0 && event.pointerType === "mouse") return;
    if (isInteractiveTarget(event.target)) return;
    pointerDown = true;
    pointerId = event.pointerId;
    pointerStartX = event.clientX;
    pointerStartY = event.clientY;
    pointerLastX = event.clientX;
    pointerDragged = false;
  });

  window.addEventListener(
    "pointermove",
    (event) => {
      if (!active) return;
      const rect = hero.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0 && event.pointerType !== "touch") {
        parallaxTargetX = clamp(((event.clientX - rect.left) / rect.width - 0.5) * 2, -1, 1);
        parallaxTargetY = clamp(((event.clientY - rect.top) / rect.height - 0.5) * 2, -1, 1);
      }
      if (pointerDown && event.pointerId === pointerId) {
        const dx = event.clientX - pointerLastX;
        pointerLastX = event.clientX;
        if (Math.hypot(event.clientX - pointerStartX, event.clientY - pointerStartY) >= 8) {
          pointerDragged = true;
        }
        breezeTarget = clamp(breezeTarget + dx * 0.42, -40, 40);
      }
    },
    { passive: true }
  );

  function finishPointer(event) {
    if (!pointerDown || event.pointerId !== pointerId) return;
    const wasDrag = pointerDragged;
    pointerDown = false;
    pointerId = null;
    if (event.type === "pointerup" && !wasDrag && !isInteractiveTarget(event.target)) {
      spawnCanopyRustle(event.clientX, event.clientY);
    }
  }

  window.addEventListener("pointerup", finishPointer, { passive: true });
  window.addEventListener("pointercancel", finishPointer, { passive: true });

  function start() {
    if (active) return;
    active = true;
    resize();
    renderFrame();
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
    fallingLeaves.length = 0;
    ripples.length = 0;
    pointerDown = false;
    pointerId = null;
    pointerDragged = false;
    lastTimestamp = 0;
  }

  function syncLifecycle() {
    if (isJungleActive() && !document.hidden) {
      if (!active) {
        start();
      } else if (!rafId && !prefersReducedMotion()) {
        lastTimestamp = 0;
        rafId = window.requestAnimationFrame(loop);
      }
    } else if (isJungleActive() && document.hidden) {
      if (rafId) {
        window.cancelAnimationFrame(rafId);
        rafId = 0;
      }
      lastTimestamp = 0;
    } else {
      stop();
    }
  }

  let resizeTimer = 0;
  window.addEventListener(
    "resize",
    () => {
      if (!active) return;
      window.clearTimeout(resizeTimer);
      resizeTimer = window.setTimeout(() => {
        if (!active) return;
        resize();
        if (prefersReducedMotion() && !document.hidden) renderFrame();
      }, 90);
    },
    { passive: true }
  );

  document.addEventListener("festival-theme-change", syncLifecycle);
  document.addEventListener("visibilitychange", syncLifecycle);
  if (reducedMotionQuery && typeof reducedMotionQuery.addEventListener === "function") {
    reducedMotionQuery.addEventListener("change", () => {
      if (!active) return;
      if (prefersReducedMotion()) {
        if (rafId) {
          window.cancelAnimationFrame(rafId);
          rafId = 0;
        }
        fallingLeaves.length = 0;
        ripples.length = 0;
        if (!document.hidden) renderFrame();
      } else if (!document.hidden && !rafId) {
        lastTimestamp = 0;
        rafId = window.requestAnimationFrame(loop);
      }
    });
  }

  if (isJungleActive()) {
    start();
  }
})();
