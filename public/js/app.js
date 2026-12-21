(() => {
  "use strict";

  const DEFAULT_STATUS = [
    { key: "theme", label: "Theme", status: "Sealed" },
    { key: "events", label: "Events", status: "Sealed" },
    { key: "schedule", label: "Schedule", status: "Sealed" },
    { key: "registrations", label: "Registrations", status: "Sealed" }
  ];

  const REVEAL_COPY = {
    sakec: {
      eyebrow: "SAKEC PORTAL",
      title: "Theme Reveal Soon",
      message: "External links and festival portals open together with the official Pratishtha 2026 theme reveal."
    },
    council: {
      eyebrow: "STUDENT COUNCIL",
      title: "Theme Reveal Soon",
      message: "Council updates and festival details for Pratishtha 2026 remain sealed until the announcement."
    },
    pratishtha: {
      eyebrow: "PRATISHTHA 2026",
      title: "Theme Reveal Soon",
      message: "You are on the pre-theme-reveal preview. The full Pratishtha 2026 experience opens once the theme is unveiled."
    },
    home: {
      eyebrow: "HOME",
      title: "Theme Reveal Soon",
      message: "The full homepage remains sealed until the Pratishtha 2026 theme reveal."
    },
    theme: {
      eyebrow: "OFFICIAL THEME",
      title: "Theme Reveal Soon",
      message: "No hints, no early previews. The official Pratishtha 2026 theme will be revealed shortly."
    },
    events: {
      eyebrow: "EVENTS",
      title: "Theme Reveal Soon",
      message: "The event lineup, rules, and schedules unlock right after the official theme reveal."
    },
    yuva: {
      eyebrow: "YUVA",
      title: "Theme Reveal Soon",
      message: "Yuva details and event listings remain sealed until the Pratishtha 2026 theme reveal."
    },
    aurum: {
      eyebrow: "AURUM",
      title: "Theme Reveal Soon",
      message: "Aurum competitions and registrations remain sealed until the Pratishtha 2026 theme reveal."
    },
    olympus: {
      eyebrow: "OLYMPUS",
      title: "Theme Reveal Soon",
      message: "Olympus fixtures and event entries remain sealed until the Pratishtha 2026 theme reveal."
    },
    verve: {
      eyebrow: "VERVE",
      title: "Theme Reveal Soon",
      message: "Verve performances and event entries remain sealed until the Pratishtha 2026 theme reveal."
    },
    team: {
      eyebrow: "TEAM",
      title: "Theme Reveal Soon",
      message: "The organizing team directory goes live with the full festival site after the theme reveal."
    },
    gallery: {
      eyebrow: "GALLERY",
      title: "Theme Reveal Soon",
      message: "The festival gallery opens after the Pratishtha 2026 theme reveal."
    },
    leaderboard: {
      eyebrow: "LEADERBOARD",
      title: "Theme Reveal Soon",
      message: "Rankings and live standings will be published once Pratishtha 2026 begins."
    },
    "dept-leaderboard": {
      eyebrow: "DEPARTMENT LEADERBOARD",
      title: "Theme Reveal Soon",
      message: "Department standings will unlock once events are underway after the theme reveal."
    },
    signup: {
      eyebrow: "SIGN UP & REGISTRATIONS",
      title: "Theme Reveal Soon",
      message: "Account creation and event registrations open after the official Pratishtha 2026 theme reveal."
    },
    schedule: {
      eyebrow: "SCHEDULE",
      title: "Theme Reveal Soon",
      message: "Official dates, timings, and venue details will be announced alongside the theme reveal."
    },
    overview: {
      eyebrow: "REVEAL STATUS",
      title: "Theme Reveal Soon",
      message: "Every festival section below is currently locked until the official announcement.",
      showStatus: true
    },
    channels: {
      eyebrow: "ANNOUNCEMENT CHANNELS",
      title: "Theme Reveal Soon",
      message: "Follow the official Pratishtha channels below to catch the theme reveal as soon as it drops."
    }
  };

  const ROUTE_TRIGGER_MAP = {
    "/events": "events",
    "/events/yuva": "yuva",
    "/events/aurum": "aurum",
    "/events/olympus": "olympus",
    "/events/verve": "verve",
    "/team": "team",
    "/gallery": "gallery",
    "/leaderboard": "leaderboard",
    "/department-leaderboard": "dept-leaderboard",
    "/sign-up": "signup",
    "/signup": "signup",
    "/login": "signup",
    "/dashboard": "signup"
  };

  let lockedSections = DEFAULT_STATUS.slice();
  let lastTriggerEl = null;

  const modal = document.getElementById("reveal-modal");
  const modalEyebrow = document.getElementById("modal-eyebrow");
  const modalTitle = document.getElementById("modal-title");
  const modalMessage = document.getElementById("modal-message");
  const modalStatusList = document.getElementById("modal-status-list");
  const modalCloseBtn = document.getElementById("modal-close");
  const modalDoneBtn = document.getElementById("modal-done-btn");
  const copyLinkBtn = document.getElementById("copy-link-btn");
  const copyFeedback = document.getElementById("copy-feedback");

  const mobileDrawer = document.getElementById("mobile-drawer");
  const mobileOpenBtn = document.getElementById("mobile-menu-open");
  const mobileCloseBtn = document.getElementById("mobile-menu-close");
  const sealButton = document.getElementById("seal-button");
  const motionToggle = document.getElementById("motion-toggle");
  const motionToggleLabel = document.getElementById("motion-toggle-label");
  const canvas = document.getElementById("ambient-canvas");

  function renderStatusList() {
    if (!modalStatusList) return;
    modalStatusList.replaceChildren();
    lockedSections.forEach((item) => {
      const li = document.createElement("li");
      const name = document.createElement("span");
      name.textContent = item.label;
      const badge = document.createElement("span");
      badge.className = "modal-status-badge";
      badge.textContent = item.status || "Sealed";
      li.appendChild(name);
      li.appendChild(badge);
      modalStatusList.appendChild(li);
    });
  }

  function openRevealModal(key, triggerEl) {
    if (!modal) return;
    const entry = REVEAL_COPY[key] || REVEAL_COPY.pratishtha;
    lastTriggerEl = triggerEl || document.activeElement;

    modalEyebrow.textContent = entry.eyebrow;
    modalTitle.textContent = entry.title;
    modalMessage.textContent = entry.message;

    if (copyFeedback) {
      copyFeedback.textContent = "";
    }

    if (entry.showStatus) {
      renderStatusList();
      modalStatusList.hidden = false;
    } else {
      modalStatusList.hidden = true;
    }

    if (!modal.open) {
      modal.showModal();
    }
  }

  function closeRevealModal() {
    if (modal && modal.open) {
      modal.close();
    }
  }

  function pulseSeal() {
    if (!sealButton) return;
    sealButton.classList.remove("seal-pulse");
    void sealButton.offsetWidth;
    sealButton.classList.add("seal-pulse");
  }

  // Wire all reveal triggers (nav items, quick nav, mobile drawer, seal, tiles, buttons)
  document.addEventListener("click", (event) => {
    const trigger = event.target.closest("[data-reveal-trigger]");
    if (!trigger) return;

    event.preventDefault();
    const key = trigger.getAttribute("data-reveal-trigger") || "pratishtha";

    if (trigger.hasAttribute("data-drawer-close") && mobileDrawer && mobileDrawer.open) {
      mobileDrawer.close();
    }

    if (trigger === sealButton && document.body.getAttribute("data-motion") !== "paused") {
      pulseSeal();
    }

    openRevealModal(key, trigger);
  });

  // Modal controls
  if (modalCloseBtn) {
    modalCloseBtn.addEventListener("click", closeRevealModal);
  }
  if (modalDoneBtn) {
    modalDoneBtn.addEventListener("click", closeRevealModal);
  }
  if (modal) {
    modal.addEventListener("click", (event) => {
      if (event.target === modal) {
        closeRevealModal();
      }
    });
    modal.addEventListener("close", () => {
      if (lastTriggerEl && typeof lastTriggerEl.focus === "function") {
        lastTriggerEl.focus();
      }
    });
  }

  // Copy announcement link
  if (copyLinkBtn && copyFeedback) {
    copyLinkBtn.addEventListener("click", async () => {
      const shareUrl = window.location.origin + "/";
      try {
        if (navigator.clipboard && typeof navigator.clipboard.writeText === "function") {
          await navigator.clipboard.writeText(shareUrl);
        } else {
          const temp = document.createElement("textarea");
          temp.value = shareUrl;
          temp.setAttribute("readonly", "");
          temp.style.position = "absolute";
          temp.style.left = "-9999px";
          document.body.appendChild(temp);
          temp.select();
          document.execCommand("copy");
          document.body.removeChild(temp);
        }
        copyFeedback.textContent = "Link copied: " + shareUrl;
      } catch {
        copyFeedback.textContent = "Copy manually: " + shareUrl;
      }
    });
  }

  // Mobile drawer controls
  if (mobileOpenBtn && mobileDrawer) {
    mobileOpenBtn.addEventListener("click", () => {
      if (!mobileDrawer.open) {
        mobileDrawer.showModal();
      }
    });
  }
  if (mobileCloseBtn && mobileDrawer) {
    mobileCloseBtn.addEventListener("click", () => {
      mobileDrawer.close();
    });
  }
  if (mobileDrawer) {
    mobileDrawer.addEventListener("click", (event) => {
      if (event.target === mobileDrawer) {
        mobileDrawer.close();
      }
    });
  }

  // Sync status from Node.js API (safe fallback already loaded)
  fetch("/api/status", { headers: { Accept: "application/json" } })
    .then((res) => (res.ok ? res.json() : null))
    .then((data) => {
      if (data && Array.isArray(data.lockedSections) && data.lockedSections.length > 0) {
        lockedSections = data.lockedSections;
      }
    })
    .catch(() => {
      // Fallback list remains active if offline
    });

  // Auto-open modal when a visitor navigates directly to a locked festival route
  const currentPath = window.location.pathname.replace(/\/+$/, "") || "/";
  if (currentPath !== "/" && currentPath !== "/privacy" && currentPath !== "/terms") {
    const mappedKey =
      ROUTE_TRIGGER_MAP[currentPath] ||
      (currentPath.startsWith("/events/") ? "events" : null);
    if (mappedKey) {
      openRevealModal(mappedKey, null);
    }
  }

  // Ambient golden motes canvas (abstract atmosphere only, zero theme motifs)
  const prefersReduced = window.matchMedia("(prefers-reduced-motion: reduce)");
  let motionPaused = prefersReduced.matches;
  let rafId = null;

  function setMotionState(paused) {
    motionPaused = paused;
    document.body.setAttribute("data-motion", paused ? "paused" : "active");
    if (motionToggle && motionToggleLabel) {
      motionToggle.setAttribute("aria-pressed", String(paused));
      motionToggleLabel.textContent = paused ? "Motion Off" : "Motion On";
    }
    if (paused && rafId !== null) {
      cancelAnimationFrame(rafId);
      rafId = null;
      if (canvas) {
        const ctx = canvas.getContext("2d");
        if (ctx) ctx.clearRect(0, 0, canvas.width, canvas.height);
      }
    } else if (!paused && canvas && rafId === null && !document.hidden) {
      startAmbientCanvas();
    }
  }

  function startAmbientCanvas() {
    if (!canvas || motionPaused) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let width = 0;
    let height = 0;
    let dpr = Math.min(window.devicePixelRatio || 1, 2);
    const motes = [];

    function resize() {
      const rect = canvas.getBoundingClientRect();
      width = Math.max(1, Math.floor(rect.width));
      height = Math.max(1, Math.floor(rect.height));
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = width * dpr;
      canvas.height = height * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    function seedMotes() {
      motes.length = 0;
      const count = Math.min(46, Math.max(20, Math.floor(width / 32)));
      for (let i = 0; i < count; i += 1) {
        motes.push({
          x: Math.random() * width,
          y: Math.random() * height,
          r: 0.9 + Math.random() * 1.9,
          vy: 0.14 + Math.random() * 0.28,
          vx: (Math.random() - 0.5) * 0.14,
          alpha: 0.16 + Math.random() * 0.44,
          phase: Math.random() * Math.PI * 2,
          speed: 0.008 + Math.random() * 0.012
        });
      }
    }

    resize();
    seedMotes();

    const onResize = () => {
      resize();
      seedMotes();
    };
    window.addEventListener("resize", onResize, { passive: true });

    function frame() {
      if (motionPaused || document.hidden) {
        rafId = null;
        return;
      }

      ctx.clearRect(0, 0, width, height);
      for (let i = 0; i < motes.length; i += 1) {
        const m = motes[i];
        m.y -= m.vy;
        m.x += m.vx + Math.sin(m.phase) * 0.08;
        m.phase += m.speed;

        if (m.y < -10) {
          m.y = height + 10;
          m.x = Math.random() * width;
        }
        if (m.x < -10) m.x = width + 10;
        if (m.x > width + 10) m.x = -10;

        const twinkle = 0.58 + 0.42 * Math.sin(m.phase * 2.1);
        ctx.fillStyle = `rgba(255, 224, 152, ${(m.alpha * twinkle).toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(m.x, m.y, m.r, 0, Math.PI * 2);
        ctx.fill();
      }

      rafId = requestAnimationFrame(frame);
    }

    rafId = requestAnimationFrame(frame);
  }

  if (motionToggle) {
    motionToggle.addEventListener("click", () => {
      setMotionState(!motionPaused);
    });
  }

  document.addEventListener("visibilitychange", () => {
    if (document.hidden && rafId !== null) {
      cancelAnimationFrame(rafId);
      rafId = null;
    } else if (!document.hidden && !motionPaused && rafId === null && canvas) {
      startAmbientCanvas();
    }
  });

  if (canvas) {
    setMotionState(motionPaused);
  }
})();
