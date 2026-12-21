(() => {
  "use strict";

  const REVEAL_COPY = {
    sakec: {
      eyebrow: "SAKEC",
      title: "Theme Reveal Soon",
      message: "Festival links open with the official Pratishtha 2026 theme reveal."
    },
    council: {
      eyebrow: "STUDENT COUNCIL",
      title: "Theme Reveal Soon",
      message: "Student Council festival updates open with the theme reveal."
    },
    pratishtha: {
      eyebrow: "PRATISHTHA 2026",
      title: "Theme Reveal Soon",
      message: "The full Pratishtha 2026 website opens after the theme reveal."
    },
    home: {
      eyebrow: "HOME",
      title: "Theme Reveal Soon",
      message: "The full homepage opens after the official theme reveal."
    },
    events: {
      eyebrow: "EVENTS",
      title: "Theme Reveal Soon",
      message: "Event listings, rules, and schedules open with the theme reveal."
    },
    yuva: {
      eyebrow: "YUVA",
      title: "Theme Reveal Soon",
      message: "Yuva details open with the official theme reveal."
    },
    aurum: {
      eyebrow: "AURUM",
      title: "Theme Reveal Soon",
      message: "Aurum details open with the official theme reveal."
    },
    olympus: {
      eyebrow: "OLYMPUS",
      title: "Theme Reveal Soon",
      message: "Olympus details open with the official theme reveal."
    },
    verve: {
      eyebrow: "VERVE",
      title: "Theme Reveal Soon",
      message: "Verve details open with the official theme reveal."
    },
    team: {
      eyebrow: "TEAM",
      title: "Theme Reveal Soon",
      message: "The team page opens with the full festival website."
    },
    gallery: {
      eyebrow: "GALLERY",
      title: "Theme Reveal Soon",
      message: "The gallery opens after the official theme reveal."
    },
    leaderboard: {
      eyebrow: "LEADERBOARD",
      title: "Theme Reveal Soon",
      message: "Standings go live once Pratishtha 2026 events begin."
    },
    "dept-leaderboard": {
      eyebrow: "DEPT LEADERBOARD",
      title: "Theme Reveal Soon",
      message: "Department standings go live once events begin."
    },
    signup: {
      eyebrow: "SIGN UP",
      title: "Theme Reveal Soon",
      message: "Accounts and registrations open after the theme reveal."
    }
  };

  const ROUTE_TRIGGER_MAP = {
    "/sakec": "sakec",
    "/student-council": "council",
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
    "/dashboard": "signup",
    "/announcements": "pratishtha",
    "/partners": "pratishtha",
    "/contact": "pratishtha"
  };

  const THEME_COLOR = {
    parchment: "#ffe2a6",
    frost: "#eef6fa"
  };

  const root = document.documentElement;
  const themeColorMeta = document.querySelector('meta[name="theme-color"]');
  const themeToggleBtn = document.getElementById("theme-toggle");

  function syncInternalLinks(theme) {
    const links = document.querySelectorAll('a[href^="/"]');
    for (let i = 0; i < links.length; i += 1) {
      const link = links[i];
      if (link.hasAttribute("data-reveal-trigger")) continue;
      const rawHref = link.getAttribute("href");
      if (!rawHref) continue;
      if (rawHref === "/" || rawHref === "/privacy" || rawHref === "/terms" || rawHref.startsWith("/?theme=") || rawHref.startsWith("/privacy?theme=") || rawHref.startsWith("/terms?theme=")) {
        const base = rawHref.split("?")[0];
        link.setAttribute("href", theme === "frost" ? `${base}?theme=frost` : base);
      }
    }
  }

  function applyTheme(theme, updateUrl) {
    const isFrost = theme === "frost";
    const resolved = isFrost ? "frost" : "parchment";

    root.setAttribute("data-theme", resolved);

    if (themeColorMeta) {
      themeColorMeta.setAttribute("content", THEME_COLOR[resolved]);
    }

    if (themeToggleBtn) {
      themeToggleBtn.textContent = isFrost ? "Classic" : "Frost";
      themeToggleBtn.setAttribute("aria-pressed", String(isFrost));
      themeToggleBtn.setAttribute(
        "aria-label",
        isFrost ? "Switch to Classic theme" : "Switch to Frost theme"
      );
    }

    syncInternalLinks(resolved);

    if (updateUrl && window.history && typeof window.history.replaceState === "function") {
      const url = new URL(window.location.href);
      if (isFrost) {
        url.searchParams.set("theme", "frost");
      } else {
        url.searchParams.delete("theme");
      }
      const search = url.searchParams.toString();
      const next = url.pathname + (search ? `?${search}` : "") + url.hash;
      window.history.replaceState(null, "", next);
    }

    if (window.FrostCanvas) {
      if (isFrost) {
        window.FrostCanvas.start();
      } else {
        window.FrostCanvas.stop();
      }
    }
  }

  const initialParams = new URLSearchParams(window.location.search);
  const initialTheme = initialParams.get("theme") === "frost" ? "frost" : "parchment";
  applyTheme(initialTheme, false);

  if (themeToggleBtn) {
    themeToggleBtn.addEventListener("click", () => {
      const current = root.getAttribute("data-theme");
      applyTheme(current === "frost" ? "parchment" : "frost", true);
    });
  }

  let lastTriggerEl = null;

  const modal = document.getElementById("reveal-modal");
  const modalEyebrow = document.getElementById("modal-eyebrow");
  const modalTitle = document.getElementById("modal-title");
  const modalMessage = document.getElementById("modal-message");
  const modalCloseBtn = document.getElementById("modal-close");
  const modalDoneBtn = document.getElementById("modal-done-btn");

  const mobileDrawer = document.getElementById("mobile-drawer");
  const mobileOpenBtn = document.getElementById("mobile-menu-open");
  const mobileCloseBtn = document.getElementById("mobile-menu-close");

  function openRevealModal(key, triggerEl) {
    if (!modal) return;
    const entry = REVEAL_COPY[key] || REVEAL_COPY.pratishtha;
    lastTriggerEl = triggerEl || document.activeElement;

    modalEyebrow.textContent = entry.eyebrow;
    modalTitle.textContent = entry.title;
    modalMessage.textContent = entry.message;

    if (!modal.open) {
      modal.showModal();
    }
  }

  function closeRevealModal() {
    if (modal && modal.open) {
      modal.close();
    }
  }

  function resolveRouteTrigger(pathname) {
    if (ROUTE_TRIGGER_MAP[pathname]) {
      return ROUTE_TRIGGER_MAP[pathname];
    }
    const prefixes = Object.keys(ROUTE_TRIGGER_MAP).sort((a, b) => b.length - a.length);
    for (let i = 0; i < prefixes.length; i += 1) {
      const prefix = prefixes[i];
      if (pathname.startsWith(prefix + "/")) {
        return ROUTE_TRIGGER_MAP[prefix];
      }
    }
    return null;
  }

  document.addEventListener("click", (event) => {
    const trigger = event.target.closest("[data-reveal-trigger]");
    if (!trigger) return;

    event.preventDefault();
    const key = trigger.getAttribute("data-reveal-trigger") || "pratishtha";
    const fromDrawer = trigger.hasAttribute("data-drawer-close");

    if (fromDrawer && mobileDrawer && mobileDrawer.open) {
      mobileDrawer.close();
    }

    openRevealModal(key, fromDrawer ? mobileOpenBtn : trigger);
  });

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
      if (
        lastTriggerEl &&
        lastTriggerEl !== document.body &&
        typeof lastTriggerEl.focus === "function"
      ) {
        lastTriggerEl.focus();
      }
      lastTriggerEl = null;
    });
  }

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

  const currentPath = window.location.pathname.replace(/\/+$/, "") || "/";
  if (currentPath !== "/" && currentPath !== "/privacy" && currentPath !== "/terms") {
    const mappedKey = resolveRouteTrigger(currentPath);
    if (mappedKey) {
      openRevealModal(mappedKey, null);
    }
  }
})();
