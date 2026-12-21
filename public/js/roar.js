(() => {
  "use strict";

  const canvas = document.getElementById("roar-canvas");
  const hero = document.getElementById("main-stage");
  if (!canvas || !hero) return;

  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  const prefersReduced = window.matchMedia("(prefers-reduced-motion: reduce)");

  const EMBER_PALETTE = [
    [255, 237, 200],
    [245, 198, 102],
    [232, 134, 42],
    [208, 72, 42]
  ];

  const MAX_SPARKS = 140;

  let width = 0;
  let height = 0;
  let dpr = 1;
  let embers = [];
  let sparks = [];
  let rafId = null;
  let lastTime = 0;
  let elapsed = 0;
  let sprites = [];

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
    grad.addColorStop(0, `rgba(255, 250, 235, 1)`);
    grad.addColorStop(0.28, `rgba(${rgb[0]}, ${rgb[1]}, ${rgb[2]}, 0.92)`);
    grad.addColorStop(0.65, `rgba(${rgb[0]}, ${rgb[1]}, ${rgb[2]}, 0.24)`);
    grad.addColorStop(1, `rgba(${rgb[0]}, ${rgb[1]}, ${rgb[2]}, 0)`);
    octx.fillStyle = grad;
    octx.fillRect(0, 0, size, size);
    return off;
  }

  function initSprites() {
    if (sprites.length > 0) return;
    sprites = EMBER_PALETTE.map(makeGlowSprite);
  }

  function pickPaletteIndex() {
    const r = Math.random();
    if (r < 0.38) return 0;
    if (r < 0.78) return 1;
    if (r < 0.94) return 2;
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
      xRatio = spreadSide < 0.44 ? Math.random() * 0.34 :
               spreadSide < 0.88 ? 0.66 + Math.random() * 0.34 :
               0.28 + Math.random() * 0.44;
    }

    const colorIdx = pickPaletteIndex();
    return {
      x: xRatio * width,
      y: randomY ? Math.random() * height : height + 8 + Math.random() * 36,
      radius: 1.1 + Math.random() * 2.1,
      speedY: 8 + Math.random() * 14,
      swayAmp: 6 + Math.random() * 14,
      swayFreq: 0.35 + Math.random() * 0.45,
      phase: Math.random() * Math.PI * 2,
      twinkleFreq: 0.9 + Math.random() * 1.4,
      baseAlpha: 0.28 + Math.random() * 0.46,
      colorIdx
    };
  }

  function seedEmbers() {
    const count = width < 640 ? 22 : width < 1024 ? 30 : 38;
    embers = [];
    for (let i = 0; i < count; i += 1) {
      embers.push(createEmber(true));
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
      seedEmbers();
    } else if (oldW > 0 && oldH > 0) {
      const sx = width / oldW;
      const sy = height / oldH;
      for (let i = 0; i < embers.length; i += 1) {
        embers[i].x *= sx;
        embers[i].y *= sy;
      }
    }
  }

  function spawnSparkBurst(clientX, clientY) {
    if (!isRoarActive() || prefersReduced.matches || document.hidden) return;
    if (width <= 0 || height <= 0) return;

    const rect = canvas.getBoundingClientRect();
    const originX = clientX - rect.left;
    const originY = clientY - rect.top;
    if (originX < 0 || originY < 0 || originX > rect.width || originY > rect.height) return;

    const count = 14 + Math.floor(Math.random() * 5);
    for (let i = 0; i < count; i += 1) {
      const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.35;
      const speed = 28 + Math.random() * 78;
      const colorIdx = Math.random() < 0.14 ? 3 : Math.random() < 0.5 ? 2 : Math.random() < 0.8 ? 1 : 0;
      sparks.push({
        x: originX,
        y: originY,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 18,
        life: 0,
        maxLife: 0.55 + Math.random() * 0.55,
        radius: 1.2 + Math.random() * 1.9,
        colorIdx
      });
    }

    if (sparks.length > MAX_SPARKS) {
      sparks.splice(0, sparks.length - MAX_SPARKS);
    }

    startLoop();
  }

  function update(dt) {
    elapsed += dt;

    for (let i = 0; i < embers.length; i += 1) {
      const e = embers[i];
      e.y -= e.speedY * dt;
      if (e.y < -14) {
        embers[i] = createEmber(false);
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
      s.vy = s.vy * drag - 14 * dt;
      s.x += s.vx * dt;
      s.y += s.vy * dt;
    }
  }

  function draw() {
    ctx.clearRect(0, 0, width, height);

    ctx.globalCompositeOperation = "lighter";

    for (let i = 0; i < embers.length; i += 1) {
      const e = embers[i];
      const sprite = sprites[e.colorIdx];
      if (!sprite) continue;

      const driftX = e.x + Math.sin(elapsed * e.swayFreq + e.phase) * e.swayAmp;
      const edgeFadeY = e.y < 70 ? Math.max(0, e.y / 70) :
                        e.y > height - 60 ? Math.max(0, (height - e.y) / 60) : 1;
      const twinkle = 0.62 + 0.38 * Math.sin(elapsed * e.twinkleFreq + e.phase * 1.7);
      const alpha = e.baseAlpha * twinkle * edgeFadeY;
      if (alpha <= 0.01) continue;

      const drawSize = e.radius * 5.2;
      ctx.globalAlpha = alpha;
      ctx.drawImage(sprite, driftX - drawSize * 0.5, e.y - drawSize * 0.5, drawSize, drawSize);
    }

    for (let i = 0; i < sparks.length; i += 1) {
      const s = sparks[i];
      const sprite = sprites[s.colorIdx];
      if (!sprite) continue;

      const progress = s.life / s.maxLife;
      const fade = Math.pow(1 - progress, 1.55);
      const drawSize = s.radius * (4.8 - progress * 2.2);
      ctx.globalAlpha = Math.min(1, fade * 0.95);
      ctx.drawImage(sprite, s.x - drawSize * 0.5, s.y - drawSize * 0.5, drawSize, drawSize);
    }

    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = "source-over";
  }

  function stopLoop() {
    if (rafId !== null) {
      window.cancelAnimationFrame(rafId);
      rafId = null;
    }
  }

  function clearCanvas() {
    sparks = [];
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
      draw();
      return;
    }

    if (document.hidden) {
      stopLoop();
      return;
    }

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

  window.addEventListener("resize", () => {
    if (!isRoarActive()) return;
    resize(false);
    draw();
  });

  const onReducedChange = () => {
    if (!isRoarActive()) return;
    if (prefersReduced.matches) {
      stopLoop();
      sparks = [];
      draw();
    } else if (!document.hidden) {
      startLoop();
    }
  };
  if (typeof prefersReduced.addEventListener === "function") {
    prefersReduced.addEventListener("change", onReducedChange);
  }

  hero.addEventListener("click", (event) => {
    if (!isRoarActive() || prefersReduced.matches) return;
    if (event.target.closest("a, button, dialog, nav")) return;
    if (window.getSelection && String(window.getSelection()).length > 0) return;
    spawnSparkBurst(event.clientX, event.clientY);
  });

  syncState();
})();
