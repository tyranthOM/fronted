(() => {
  "use strict";

  const canvas = document.getElementById("spotify-canvas");
  const hero = document.getElementById("main-stage");
  const dock = document.getElementById("spotify-dock");
  const nowPane = document.getElementById("sp-now-pane");
  if (!canvas || !hero) return;

  const ctx = canvas.getContext("2d", { alpha: true });
  if (!ctx) return;

  const reducedMotionQuery = window.matchMedia
    ? window.matchMedia("(prefers-reduced-motion: reduce)")
    : { matches: false };

  const playBtn = document.getElementById("sp-play-btn");
  const heroPlayBtn = document.getElementById("sp-hero-play-btn");
  const heroPlayLabel = document.getElementById("sp-hero-play-label");
  const prevBtn = document.getElementById("sp-prev-btn");
  const nextBtn = document.getElementById("sp-next-btn");
  const shuffleBtn = document.getElementById("sp-shuffle-btn");
  const repeatBtn = document.getElementById("sp-repeat-btn");
  const muteBtn = document.getElementById("sp-mute-btn");
  const volumeSlider = document.getElementById("sp-volume");
  const queueBtn = document.getElementById("sp-queue-btn");
  const focusNoteBtn = document.getElementById("sp-focus-note-btn");

  const trackTitleEl = document.getElementById("sp-track-title");
  const trackSubEl = document.getElementById("sp-track-sub");
  const coverCodeEl = document.getElementById("sp-cover-code");
  const miniCoverEl = document.getElementById("sp-mini-cover");
  const progressBar = document.getElementById("sp-progress-bar");
  const progressFill = document.getElementById("sp-progress-fill");
  const timeCurEl = document.getElementById("sp-time-cur");
  const timeDurEl = document.getElementById("sp-time-dur");

  const cueCountEl = document.getElementById("sp-cue-count");
  const largeCoverEl = document.getElementById("sp-cover-large");
  const largeCodeEl = document.getElementById("sp-large-code");
  const nowTitleEl = document.getElementById("sp-now-title");
  const nowSubEl = document.getElementById("sp-now-sub");
  const teaserCardEl = document.getElementById("sp-teaser-card");
  const teaserTextEl = document.getElementById("sp-teaser-text");

  const TRACKS = [
    {
      code: "01",
      title: "Theme Reveal Soon",
      sub: "Pratishtha 2026 - Pre-Reveal",
      note: "Events, schedules, and registrations open with the reveal.",
      duration: 32,
      rgb: [29, 185, 84],
      bpm: 92,
      freqs: [130.81, 164.81, 196.0, 246.94]
    },
    {
      code: "02",
      title: "Festival Pulse",
      sub: "Pratishtha 2026 - Sound Check",
      note: "Follow Instagram, WhatsApp, or YouTube for the official announcement.",
      duration: 28,
      rgb: [33, 178, 152],
      bpm: 108,
      freqs: [146.83, 174.61, 220.0, 261.63]
    },
    {
      code: "03",
      title: "Main Stage Cue",
      sub: "Pratishtha 2026 - Countdown",
      note: "Yuva, Aurum, Olympus, and Verve lineups go live after the reveal.",
      duration: 36,
      rgb: [115, 194, 72],
      bpm: 120,
      freqs: [164.81, 196.0, 246.94, 293.66]
    }
  ];

  const MAX_DPR = 2;
  const BAR_COUNT_DESKTOP = 64;
  const BAR_COUNT_MOBILE = 40;
  const MAX_RIPPLES = 4;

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
  let shuffleOn = false;
  let repeatOn = false;
  let volumeLevel = volumeSlider ? Number(volumeSlider.value) / 100 : 0.65;
  let trackTime = 0;
  let barValues = [];
  let eqFocusX = 0.5;
  let eqFocusActive = 0;
  let ripples = [];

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

  function targetGainValue() {
    return clamp(volumeLevel, 0, 1) * 0.08;
  }

  function applyTrackAccent() {
    const t = currentTrack();
    hero.style.setProperty("--sp-accent", `rgb(${t.rgb[0]}, ${t.rgb[1]}, ${t.rgb[2]})`);
    hero.style.setProperty("--sp-accent-soft", `rgba(${t.rgb[0]}, ${t.rgb[1]}, ${t.rgb[2]}, 0.16)`);
  }

  function updateDockUI() {
    const t = currentTrack();
    const cueStr = String(trackIndex);

    if (trackTitleEl) trackTitleEl.textContent = t.title;
    if (trackSubEl) trackSubEl.textContent = t.sub;
    if (coverCodeEl) coverCodeEl.textContent = t.code;
    if (miniCoverEl) miniCoverEl.setAttribute("data-cue", cueStr);
    if (timeCurEl) timeCurEl.textContent = formatTime(trackTime);
    if (timeDurEl) timeDurEl.textContent = formatTime(t.duration);

    if (cueCountEl) cueCountEl.textContent = t.code + " / 0" + TRACKS.length;
    if (largeCoverEl) largeCoverEl.setAttribute("data-cue", cueStr);
    if (largeCodeEl) largeCodeEl.textContent = t.code;
    if (nowTitleEl) nowTitleEl.textContent = t.title;
    if (nowSubEl) nowSubEl.textContent = "Pratishtha 2026, SAKEC";
    if (teaserCardEl) teaserCardEl.setAttribute("data-cue", cueStr);
    if (teaserTextEl) teaserTextEl.textContent = t.note;

    document.querySelectorAll(".sp-card[data-sp-cue]").forEach((card) => {
      const idx = Number(card.getAttribute("data-sp-cue"));
      card.classList.toggle("is-current", idx === trackIndex);
    });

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
    if (heroPlayBtn) {
      heroPlayBtn.setAttribute("aria-pressed", String(playing));
    }
    if (heroPlayLabel) {
      heroPlayLabel.textContent = playing ? "Pause teaser" : "Play teaser";
    }
    if (shuffleBtn) {
      shuffleBtn.setAttribute("aria-pressed", String(shuffleOn));
    }
    if (repeatBtn) {
      repeatBtn.setAttribute("aria-pressed", String(repeatOn));
    }
    if (muteBtn) {
      muteBtn.setAttribute("aria-pressed", String(muted || volumeLevel <= 0.001));
      muteBtn.setAttribute("aria-label", muted ? "Unmute audio" : "Mute audio");
      muteBtn.classList.toggle("is-muted", muted || volumeLevel <= 0.001);
    }
    if (dock) {
      dock.classList.toggle("is-playing", playing);
    }
    if (nowPane) {
      nowPane.classList.toggle("is-playing", playing);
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
      filter.frequency.value = 560;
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
    if (muted || volumeLevel <= 0.001 || !playing || !isSpotifyActive()) {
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
    masterGain.gain.setTargetAtTime(targetGainValue(), now, 0.25);
  }

  function chooseNextTrack(direction) {
    if (shuffleOn && TRACKS.length > 1) {
      let next = trackIndex;
      while (next === trackIndex) {
        next = Math.floor(Math.random() * TRACKS.length);
      }
      return next;
    }
    return ((trackIndex + direction) % TRACKS.length + TRACKS.length) % TRACKS.length;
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
    spawnRipple(width * 0.5, height * 0.5, 0.22);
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
      spawnRipple(width * 0.5, height * 0.5, 0.26);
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

  function setFilter(mode) {
    document.querySelectorAll(".sp-chip[data-sp-filter]").forEach((chip) => {
      const match = chip.getAttribute("data-sp-filter") === mode;
      chip.classList.toggle("is-active", match);
      chip.setAttribute("aria-selected", String(match));
    });
    document.querySelectorAll(".sp-card[data-sp-kind]").forEach((card) => {
      const kind = card.getAttribute("data-sp-kind");
      card.hidden = mode !== "all" && kind !== mode;
    });
  }

  function spawnRipple(x, y, maxAlpha) {
    if (!active || reducedMotionQuery.matches || width < 4 || height < 4) return;
    if (ripples.length >= MAX_RIPPLES) ripples.shift();
    ripples.push({
      x,
      y,
      age: 0,
      life: 1.15,
      maxRadius: Math.min(220, Math.max(80, width * 0.28)),
      maxAlpha: maxAlpha || 0.2
    });
  }

  function resize() {
    const parent = canvas.parentElement || hero;
    const rect = parent.getBoundingClientRect();
    if (rect.width < 4 || rect.height < 4) {
      width = 0;
      height = 0;
      return;
    }
    width = Math.round(rect.width);
    height = Math.round(rect.height);
    dpr = clamp(window.devicePixelRatio || 1, 1, MAX_DPR);

    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const targetCount = width < 520 ? BAR_COUNT_MOBILE : BAR_COUNT_DESKTOP;
    if (barValues.length !== targetCount) {
      barValues = new Array(targetCount).fill(0.12);
    }
  }

  function update(dt) {
    elapsed += dt;
    eqFocusActive = Math.max(0, eqFocusActive - dt * 0.6);

    const track = currentTrack();
    const beatHz = track.bpm / 60;
    const beatPulse = playing
      ? Math.pow(0.5 + 0.5 * Math.sin(elapsed * beatHz * Math.PI * 2), 3.0)
      : 0.14 + 0.07 * Math.sin(elapsed * 0.9);

    if (playing) {
      trackTime += dt;
      if (trackTime >= track.duration) {
        if (repeatOn) {
          setTrack(trackIndex, true);
        } else {
          setTrack(chooseNextTrack(1), true);
        }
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
      const eqBump = eqFocusActive * Math.exp(-(distFocus * distFocus) / 0.022) * 0.28;

      const base = playing ? 0.16 + 0.52 * beatPulse : 0.1;
      const harmonic = (0.5 + 0.5 * waveA) * 0.32 + (0.5 + 0.5 * waveB) * 0.22;
      const target = clamp((base + harmonic * (playing ? 0.78 : 0.3)) * (0.38 + 0.62 * centerShape) + eqBump, 0.05, 1);
      const speed = target > barValues[i] ? 10.5 : 4.2;
      barValues[i] += (target - barValues[i]) * Math.min(1, dt * speed);
    }

    for (let i = ripples.length - 1; i >= 0; i -= 1) {
      ripples[i].age += dt;
      if (ripples[i].age >= ripples[i].life) ripples.splice(i, 1);
    }
  }

  function drawFrame() {
    if (width < 4 || height < 4) return;
    ctx.clearRect(0, 0, width, height);
    const track = currentTrack();
    const [r, g, b] = track.rgb;

    const glow = ctx.createRadialGradient(
      width * 0.5,
      height * 0.42,
      14,
      width * 0.5,
      height * 0.5,
      Math.max(width, height) * 0.68
    );
    glow.addColorStop(0, `rgba(${r}, ${g}, ${b}, ${playing ? 0.3 : 0.2})`);
    glow.addColorStop(0.55, `rgba(${r}, ${g}, ${b}, ${playing ? 0.1 : 0.06})`);
    glow.addColorStop(1, "rgba(8, 11, 9, 0)");
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, width, height);

    for (let i = 0; i < ripples.length; i += 1) {
      const rp = ripples[i];
      const p = rp.age / rp.life;
      const eased = 1 - Math.pow(1 - p, 2.4);
      const rad = 12 + eased * rp.maxRadius;
      const alpha = Math.pow(1 - p, 1.8) * rp.maxAlpha;
      if (alpha <= 0.008) continue;
      ctx.strokeStyle = `rgba(${r}, ${g}, ${b}, ${alpha.toFixed(3)})`;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(rp.x, rp.y, rad, 0, Math.PI * 2);
      ctx.stroke();
    }

    const count = barValues.length;
    if (count > 0) {
      const horizPad = Math.max(16, width * 0.04);
      const span = width - horizPad * 2;
      const step = span / count;
      const barW = Math.max(2, Math.min(4, step * 0.52));
      const baseLine = height - 18;
      const maxBarH = clamp(height * 0.32, 34, 72);

      for (let i = 0; i < count; i += 1) {
        const val = barValues[i];
        const barH = Math.max(3, val * maxBarH);
        const x = horizPad + i * step + (step - barW) * 0.5;
        const y = baseLine - barH;
        const alpha = playing ? 0.34 + val * 0.54 : 0.22 + val * 0.36;
        ctx.fillStyle = `rgba(${r}, ${g}, ${b}, ${clamp(alpha, 0, 1).toFixed(3)})`;
        ctx.fillRect(Math.round(x), Math.round(y), Math.round(barW), Math.round(barH));

        ctx.fillStyle = `rgba(${r}, ${g}, ${b}, ${clamp(alpha * 0.24, 0, 1).toFixed(3)})`;
        ctx.fillRect(Math.round(x), Math.round(baseLine + 3), Math.round(barW), Math.round(barH * 0.16));
      }

      ctx.fillStyle = "rgba(255, 255, 255, 0.08)";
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
    if (width < 4) {
      window.requestAnimationFrame(() => {
        if (!active) return;
        resize();
        if (!document.hidden) drawFrame();
      });
    } else if (!document.hidden) {
      drawFrame();
    }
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
      } else {
        resize();
        if (!reducedMotionQuery.matches) {
          startLoop();
        } else {
          drawFrame();
        }
      }
    } else if (isSpotifyActive() && document.hidden) {
      stopLoop();
      stopAudio();
    } else {
      stop();
    }
  }

  if (playBtn) playBtn.addEventListener("click", togglePlay);
  if (heroPlayBtn) heroPlayBtn.addEventListener("click", togglePlay);
  if (prevBtn) prevBtn.addEventListener("click", () => setTrack(chooseNextTrack(-1)));
  if (nextBtn) nextBtn.addEventListener("click", () => setTrack(chooseNextTrack(1)));
  if (muteBtn) muteBtn.addEventListener("click", toggleMute);

  if (shuffleBtn) {
    shuffleBtn.addEventListener("click", () => {
      shuffleOn = !shuffleOn;
      updateDockUI();
    });
  }

  if (repeatBtn) {
    repeatBtn.addEventListener("click", () => {
      repeatOn = !repeatOn;
      updateDockUI();
    });
  }

  if (volumeSlider) {
    volumeSlider.addEventListener("input", () => {
      volumeLevel = clamp(Number(volumeSlider.value) / 100, 0, 1);
      if (volumeLevel > 0.001 && muted) muted = false;
      updateDockUI();
      if (masterGain && audioCtx && playing && !muted) {
        masterGain.gain.setTargetAtTime(Math.max(0.0001, targetGainValue()), audioCtx.currentTime, 0.05);
      } else if (volumeLevel <= 0.001) {
        stopAudio();
      }
    });
  }

  if (queueBtn) {
    queueBtn.addEventListener("click", () => {
      setFilter("cues");
      const grid = document.getElementById("sp-grid");
      if (grid && typeof grid.scrollIntoView === "function") {
        grid.scrollIntoView({ behavior: reducedMotionQuery.matches ? "auto" : "smooth", block: "nearest" });
      }
    });
  }

  if (focusNoteBtn && nowPane) {
    focusNoteBtn.addEventListener("click", () => {
      if (typeof nowPane.scrollIntoView === "function") {
        nowPane.scrollIntoView({ behavior: reducedMotionQuery.matches ? "auto" : "smooth", block: "nearest" });
      }
    });
  }

  document.querySelectorAll("[data-sp-cue]").forEach((el) => {
    el.addEventListener("click", () => {
      const idx = Number(el.getAttribute("data-sp-cue"));
      if (Number.isFinite(idx)) {
        setTrack(idx, true);
      }
    });
  });

  document.querySelectorAll(".sp-chip[data-sp-filter]").forEach((chip) => {
    chip.addEventListener("click", () => {
      const mode = chip.getAttribute("data-sp-filter") || "all";
      setFilter(mode);
    });
  });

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
    progressBar.addEventListener("keydown", (event) => {
      if (event.key === "ArrowRight") {
        event.preventDefault();
        trackTime = clamp(trackTime + 3, 0, currentTrack().duration);
        updateDockUI();
      } else if (event.key === "ArrowLeft") {
        event.preventDefault();
        trackTime = clamp(trackTime - 3, 0, currentTrack().duration);
        updateDockUI();
      }
    });
  }

  const bannerArt = canvas.parentElement;
  if (bannerArt) {
    bannerArt.addEventListener("pointermove", (event) => {
      if (!active || event.pointerType === "touch") return;
      const rect = bannerArt.getBoundingClientRect();
      if (rect.width <= 0) return;
      eqFocusX = clamp((event.clientX - rect.left) / rect.width, 0, 1);
      eqFocusActive = 1;
    }, { passive: true });
  }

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
