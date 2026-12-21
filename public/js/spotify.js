(() => {
  "use strict";

  const canvas = document.getElementById("spotify-canvas");
  const hero = document.getElementById("main-stage");
  const dock = document.getElementById("spotify-dock");
  if (!canvas || !hero) return;

  const ctx = canvas.getContext("2d", { alpha: true });
  if (!ctx) return;

  const reducedMotionQuery = window.matchMedia
    ? window.matchMedia("(prefers-reduced-motion: reduce)")
    : { matches: false };

  const playBtn = document.getElementById("sp-play-btn");
  const prevBtn = document.getElementById("sp-prev-btn");
  const nextBtn = document.getElementById("sp-next-btn");
  const muteBtn = document.getElementById("sp-mute-btn");
  const trackTitleEl = document.getElementById("sp-track-title");
  const trackSubEl = document.getElementById("sp-track-sub");
  const coverCodeEl = document.getElementById("sp-cover-code");
  const progressBar = document.getElementById("sp-progress-bar");
  const progressFill = document.getElementById("sp-progress-fill");
  const timeCurEl = document.getElementById("sp-time-cur");
  const timeDurEl = document.getElementById("sp-time-dur");

  const TRACKS = [
    {
      code: "01",
      title: "Theme Reveal Soon",
      sub: "Pratishtha 2026 - Pre-Reveal",
      duration: 32,
      rgb: [29, 185, 84],
      bpm: 92,
      freqs: [130.81, 164.81, 196.0, 246.94] // Cmaj7 warm pad
    },
    {
      code: "02",
      title: "Festival Pulse",
      sub: "Pratishtha 2026 - Sound Check",
      duration: 28,
      rgb: [33, 178, 152],
      bpm: 108,
      freqs: [146.83, 174.61, 220.0, 261.63] // Dm7 teal groove
    },
    {
      code: "03",
      title: "Main Stage Cue",
      sub: "Pratishtha 2026 - Countdown",
      duration: 36,
      rgb: [115, 194, 72],
      bpm: 120,
      freqs: [164.81, 196.0, 246.94, 293.66] // Em7 bright lift
    }
  ];

  const MAX_DPR = 2;
  const BAR_COUNT_DESKTOP = 96;
  const BAR_COUNT_MOBILE = 52;
  const MAX_RIPPLES = 5;

  let width = 0;
  let height = 0;
  let dpr = 1;
  let rafId = null;
  let active = false;
  let lastTime = 0;
  let elapsed = 0;

  let trackIndex = 0;
  let playing = false;
  let muted = false;
  let trackTime = 0;
  let barValues = [];
  let eqFocusX = 0.5;
  let eqFocusActive = 0;
  let ripples = [];

  // Optional subtle Web Audio synth pad (starts strictly on user Play click)
  let audioCtx = null;
  let masterGain = null;
  let synthOscs = [];

  function clamp(v, min, max) {
    return v < min ? min : v > max ? max : v;
  }

  function isSpotifyActive() {
    return document.body.dataset.theme === "spotify";
  }

  function formatTime(sec) {
    const whole = Math.max(0, Math.floor(sec));
    const m = Math.floor(whole / 60);
    const s = whole % 60;
    return m + ":" + (s < 10 ? "0" : "") + s;
  }

  function currentTrack() {
    return TRACKS[trackIndex];
  }

  function applyTrackAccent() {
    const t = currentTrack();
    hero.style.setProperty("--sp-accent", `rgb(${t.rgb[0]}, ${t.rgb[1]}, ${t.rgb[2]})`);
    hero.style.setProperty("--sp-accent-soft", `rgba(${t.rgb[0]}, ${t.rgb[1]}, ${t.rgb[2]}, 0.18)`);
  }

  function updateDockUI() {
    const t = currentTrack();
    if (trackTitleEl) trackTitleEl.textContent = t.title;
    if (trackSubEl) trackSubEl.textContent = t.sub;
    if (coverCodeEl) coverCodeEl.textContent = t.code;
    if (timeCurEl) timeCurEl.textContent = formatTime(trackTime);
    if (timeDurEl) timeDurEl.textContent = formatTime(t.duration);
    if (progressFill) {
      const pct = clamp((trackTime / t.duration) * 100, 0, 100);
      progressFill.style.width = pct.toFixed(2) + "%";
    }
    if (progressBar) {
      progressBar.setAttribute("aria-valuenow", String(Math.round((trackTime / t.duration) * 100)));
    }
    if (playBtn) {
      playBtn.setAttribute("aria-pressed", String(playing));
      playBtn.setAttribute("aria-label", playing ? "Pause preview" : "Play preview");
      playBtn.classList.toggle("is-playing", playing);
    }
    if (muteBtn) {
      muteBtn.setAttribute("aria-pressed", String(muted));
      muteBtn.setAttribute("aria-label", muted ? "Unmute audio" : "Mute audio");
      muteBtn.classList.toggle("is-muted", muted);
    }
    if (dock) {
      dock.classList.toggle("is-playing", playing);
    }
  }

  function stopAudio() {
    if (synthOscs.length > 0 && audioCtx && masterGain) {
      const now = audioCtx.currentTime;
      try {
        masterGain.gain.cancelScheduledValues(now);
        masterGain.gain.setTargetAtTime(0.0001, now, 0.08);
      } catch {
        // Ignore teardown issues
      }
      const oldOscs = synthOscs;
      synthOscs = [];
      window.setTimeout(() => {
        oldOscs.forEach((osc) => {
          try {
            osc.stop();
            osc.disconnect();
          } catch {
            // Already stopped
          }
        });
      }, 260);
    }
  }

  function ensureAudioContext() {
    const AudioCtor = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtor) return false;
    if (!audioCtx) {
      audioCtx = new AudioCtor();
      masterGain = audioCtx.createGain();
      masterGain.gain.value = 0.0001;
      const filter = audioCtx.createBiquadFilter();
      filter.type = "lowpass";
      filter.frequency.value = 540;
      filter.Q.value = 0.9;
      masterGain.connect(filter);
      filter.connect(audioCtx.destination);
    }
    if (audioCtx.state === "suspended") {
      audioCtx.resume().catch(() => {});
    }
    return true;
  }

  function startAudioForTrack() {
    if (muted || !playing || !isSpotifyActive()) {
      stopAudio();
      return;
    }
    if (!ensureAudioContext()) return;
    stopAudio();

    const t = currentTrack();
    const now = audioCtx.currentTime;
    const created = [];
    for (let i = 0; i < t.freqs.length; i += 1) {
      const osc = audioCtx.createOscillator();
      osc.type = i === 0 ? "sine" : "triangle";
      osc.frequency.setValueAtTime(t.freqs[i], now);
      osc.detune.setValueAtTime((i - 1.5) * 4, now);
      const voiceGain = audioCtx.createGain();
      voiceGain.gain.value = i === 0 ? 0.38 : 0.16;
      osc.connect(voiceGain);
      voiceGain.connect(masterGain);
      osc.start(now);
      created.push(osc);
    }
    synthOscs = created;
    masterGain.gain.cancelScheduledValues(now);
    masterGain.gain.setTargetAtTime(0.06, now, 0.25);
  }

  function setTrack(nextIdx, autoPlay) {
    trackIndex = ((nextIdx % TRACKS.length) + TRACKS.length) % TRACKS.length;
    trackTime = 0;
    applyTrackAccent();
    if (typeof autoPlay === "boolean") {
      playing = autoPlay;
    }
    updateDockUI();
    if (playing) {
      startAudioForTrack();
    } else {
      stopAudio();
    }
    spawnRipple(width * 0.5, height * 0.72, 0.22);
    if (reducedMotionQuery.matches && active && !document.hidden) {
      drawFrame();
    }
  }

  function togglePlay() {
    if (!isSpotifyActive()) return;
    playing = !playing;
    updateDockUI();
    if (playing) {
      startAudioForTrack();
      spawnRipple(width * 0.5, height * 0.62, 0.26);
    } else {
      stopAudio();
    }
  }

  function toggleMute() {
    muted = !muted;
    updateDockUI();
    if (muted) {
      stopAudio();
    } else if (playing) {
      startAudioForTrack();
    }
  }

  function spawnRipple(x, y, maxAlpha) {
    if (!active || reducedMotionQuery.matches) return;
    if (ripples.length >= MAX_RIPPLES) ripples.shift();
    ripples.push({
      x,
      y,
      age: 0,
      life: 1.25,
      maxRadius: Math.min(260, Math.max(120, width * 0.2)),
      maxAlpha: maxAlpha || 0.2
    });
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

    const targetCount = width < 700 ? BAR_COUNT_MOBILE : BAR_COUNT_DESKTOP;
    if (barValues.length !== targetCount) {
      barValues = new Array(targetCount).fill(0.08);
    }
  }

  function update(dt) {
    elapsed += dt;
    eqFocusActive = Math.max(0, eqFocusActive - dt * 0.6);

    const track = currentTrack();
    const beatHz = track.bpm / 60;
    const beatPulse = playing
      ? Math.pow(0.5 + 0.5 * Math.sin(elapsed * beatHz * Math.PI * 2), 3.0)
      : 0.15 + 0.08 * Math.sin(elapsed * 0.9);

    if (playing) {
      trackTime += dt;
      if (trackTime >= track.duration) {
        setTrack(trackIndex + 1, true);
      } else {
        updateDockUI();
      }
    }

    const count = barValues.length;
    for (let i = 0; i < count; i += 1) {
      const u = i / Math.max(1, count - 1);
      const centerShape = Math.sin(u * Math.PI);
      const waveA = Math.sin(elapsed * (playing ? 3.8 : 1.15) + i * 0.34);
      const waveB = Math.cos(elapsed * (playing ? 2.4 : 0.72) - i * 0.19);
      const distFocus = Math.abs(u - eqFocusX);
      const eqBump = eqFocusActive * Math.exp(-(distFocus * distFocus) / 0.018) * 0.32;

      const base = playing ? 0.16 + 0.52 * beatPulse : 0.08;
      const harmonic = (0.5 + 0.5 * waveA) * 0.32 + (0.5 + 0.5 * waveB) * 0.22;
      const target = clamp((base + harmonic * (playing ? 0.78 : 0.28)) * (0.35 + 0.65 * centerShape) + eqBump, 0.04, 1);
      const speed = target > barValues[i] ? 10.5 : 4.2;
      barValues[i] += (target - barValues[i]) * Math.min(1, dt * speed);
    }

    for (let i = ripples.length - 1; i >= 0; i -= 1) {
      ripples[i].age += dt;
      if (ripples[i].age >= ripples[i].life) ripples.splice(i, 1);
    }
  }

  function drawFrame() {
    ctx.clearRect(0, 0, width, height);
    const track = currentTrack();
    const [r, g, b] = track.rgb;

    // Soft top Spotify studio ambient radial wash
    const topGlow = ctx.createRadialGradient(width * 0.5, -height * 0.08, 20, width * 0.5, height * 0.18, Math.max(width, height) * 0.66);
    topGlow.addColorStop(0, `rgba(${r}, ${g}, ${b}, ${playing ? 0.24 : 0.16})`);
    topGlow.addColorStop(0.45, `rgba(${r}, ${g}, ${b}, ${playing ? 0.08 : 0.05})`);
    topGlow.addColorStop(1, "rgba(18, 18, 18, 0)");
    ctx.fillStyle = topGlow;
    ctx.fillRect(0, 0, width, height);

    // Subtle concentric studio acoustic ripples
    for (let i = 0; i < ripples.length; i += 1) {
      const rp = ripples[i];
      const p = rp.age / rp.life;
      const eased = 1 - Math.pow(1 - p, 2.4);
      const rad = 14 + eased * rp.maxRadius;
      const alpha = Math.pow(1 - p, 1.8) * rp.maxAlpha;
      if (alpha <= 0.008) continue;
      ctx.strokeStyle = `rgba(${r}, ${g}, ${b}, ${alpha.toFixed(3)})`;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(rp.x, rp.y, rad, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Crisp minimal studio equalizer spectrum anchored cleanly behind bottom dock
    const count = barValues.length;
    if (count > 0) {
      const horizPad = Math.max(20, width * 0.05);
      const span = width - horizPad * 2;
      const step = span / count;
      const barW = Math.max(2, Math.min(4, step * 0.48));
      const baseLine = height - (width < 768 ? 206 : 174);
      const maxBarH = clamp(height * 0.14, 56, 118);

      for (let i = 0; i < count; i += 1) {
        const val = barValues[i];
        const barH = Math.max(3, val * maxBarH);
        const x = horizPad + i * step + (step - barW) * 0.5;
        const y = baseLine - barH;
        const alpha = playing ? 0.26 + val * 0.56 : 0.16 + val * 0.34;
        ctx.fillStyle = `rgba(${r}, ${g}, ${b}, ${clamp(alpha, 0, 1).toFixed(3)})`;
        ctx.fillRect(Math.round(x), Math.round(y), Math.round(barW), Math.round(barH));

        // Faint reflected lower tail
        ctx.fillStyle = `rgba(${r}, ${g}, ${b}, ${(clamp(alpha * 0.22, 0, 1)).toFixed(3)})`;
        ctx.fillRect(Math.round(x), Math.round(baseLine + 3), Math.round(barW), Math.round(barH * 0.22));
      }

      // Clean 1px studio baseline rule
      ctx.fillStyle = "rgba(255, 255, 255, 0.07)";
      ctx.fillRect(Math.round(horizPad), Math.round(baseLine), Math.round(span), 1);
    }
  }

  function tick(now) {
    rafId = null;
    if (!active || !isSpotifyActive() || document.hidden || reducedMotionQuery.matches) {
      return;
    }
    const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
    lastTime = now;
    update(dt);
    drawFrame();
    rafId = window.requestAnimationFrame(tick);
  }

  function startLoop() {
    if (rafId !== null || !active || !isSpotifyActive() || document.hidden || reducedMotionQuery.matches) {
      return;
    }
    lastTime = performance.now();
    rafId = window.requestAnimationFrame(tick);
  }

  function stopLoop() {
    if (rafId !== null) {
      window.cancelAnimationFrame(rafId);
      rafId = null;
    }
  }

  function start() {
    if (active) return;
    active = true;
    applyTrackAccent();
    updateDockUI();
    resize();
    if (!document.hidden) drawFrame();
    if (!reducedMotionQuery.matches && !document.hidden) {
      startLoop();
    }
  }

  function stop() {
    if (!active) return;
    active = false;
    playing = false;
    stopAudio();
    stopLoop();
    ripples = [];
    updateDockUI();
    if (width > 0 && height > 0) {
      ctx.clearRect(0, 0, width, height);
    }
  }

  function syncLifecycle() {
    if (isSpotifyActive() && !document.hidden) {
      if (!active) {
        start();
      } else if (!reducedMotionQuery.matches) {
        startLoop();
      }
    } else if (isSpotifyActive() && document.hidden) {
      stopLoop();
      stopAudio();
    } else {
      stop();
    }
  }

  if (playBtn) playBtn.addEventListener("click", togglePlay);
  if (prevBtn) prevBtn.addEventListener("click", () => setTrack(trackIndex - 1));
  if (nextBtn) nextBtn.addEventListener("click", () => setTrack(trackIndex + 1));
  if (muteBtn) muteBtn.addEventListener("click", toggleMute);

  if (progressBar) {
    progressBar.addEventListener("click", (event) => {
      const rect = progressBar.getBoundingClientRect();
      if (rect.width <= 0) return;
      const ratio = clamp((event.clientX - rect.left) / rect.width, 0, 1);
      trackTime = ratio * currentTrack().duration;
      updateDockUI();
      if (reducedMotionQuery.matches && active && !document.hidden) {
        drawFrame();
      }
    });
  }

  function isInteractiveTarget(target) {
    if (!target || typeof target.closest !== "function") return false;
    return Boolean(
      target.closest("a, button, dialog, input, select, textarea, .spotify-dock, .bar, .quick, .pillars-strip, .site-footer")
    );
  }

  hero.addEventListener("click", (event) => {
    if (!active || reducedMotionQuery.matches) return;
    if (isInteractiveTarget(event.target)) return;
    const rect = canvas.getBoundingClientRect();
    spawnRipple(event.clientX - rect.left, event.clientY - rect.top, 0.22);
  });

  window.addEventListener(
    "pointermove",
    (event) => {
      if (!active || event.pointerType === "touch") return;
      const rect = hero.getBoundingClientRect();
      if (rect.width <= 0) return;
      eqFocusX = clamp((event.clientX - rect.left) / rect.width, 0, 1);
      eqFocusActive = 1;
    },
    { passive: true }
  );

  let resizeTimer = 0;
  window.addEventListener("resize", () => {
    if (!active) return;
    window.clearTimeout(resizeTimer);
    resizeTimer = window.setTimeout(() => {
      if (!active) return;
      resize();
      if (!document.hidden) drawFrame();
    }, 90);
  });

  document.addEventListener("festival-theme-change", syncLifecycle);
  document.addEventListener("visibilitychange", syncLifecycle);
  if (typeof reducedMotionQuery.addEventListener === "function") {
    reducedMotionQuery.addEventListener("change", () => {
      if (!active) return;
      if (reducedMotionQuery.matches) {
        stopLoop();
        ripples = [];
        if (!document.hidden) drawFrame();
      } else if (!document.hidden) {
        startLoop();
      }
    });
  }

  syncLifecycle();
})();
