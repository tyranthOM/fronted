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
    },
    announcements: {
      eyebrow: "ANNOUNCEMENTS",
      title: "Theme Reveal Soon",
      message: "Festival announcements open after the official theme reveal."
    },
    partners: {
      eyebrow: "PARTNERS",
      title: "Theme Reveal Soon",
      message: "Partner details open with the official theme reveal."
    },
    contact: {
      eyebrow: "CONTACT",
      title: "Theme Reveal Soon",
      message: "Contact details open with the full festival website."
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
    "/announcements": "announcements",
    "/partners": "partners",
    "/contact": "contact"
  };

  const PREFIX_FALLBACKS = [
    ["/sakec/", "sakec"],
    ["/student-council/", "council"],
    ["/events/", "events"],
    ["/team/", "team"],
    ["/gallery/", "gallery"],
    ["/leaderboard/", "leaderboard"],
    ["/department-leaderboard/", "dept-leaderboard"],
    ["/sign-up/", "signup"],
    ["/signup/", "signup"],
    ["/login/", "signup"],
    ["/dashboard/", "signup"],
    ["/announcements/", "announcements"],
    ["/partners/", "partners"],
    ["/contact/", "contact"]
  ];

  const THEME_META_COLOR = {
    parchment: "#ffe2a6",
    magma: "#060504"
  };

  let lastTriggerEl = null;

  const themeToggleBtn = document.getElementById("theme-toggle");
  const themeColorMeta = document.querySelector('meta[name="theme-color"]');

  const modal = document.getElementById("reveal-modal");
  const modalEyebrow = document.getElementById("modal-eyebrow");
  const modalTitle = document.getElementById("modal-title");
  const modalMessage = document.getElementById("modal-message");
  const modalCloseBtn = document.getElementById("modal-close");
  const modalDoneBtn = document.getElementById("modal-done-btn");

  const mobileDrawer = document.getElementById("mobile-drawer");
  const mobileOpenBtn = document.getElementById("mobile-menu-open");
  const mobileCloseBtn = document.getElementById("mobile-menu-close");

  function getInitialTheme() {
    try {
      const params = new URLSearchParams(window.location.search);
      const requested = (params.get("theme") || "").toLowerCase();
      if (requested === "magma") return "magma";
    } catch {
      return "parchment";
    }
    return "parchment";
  }

  function applyTheme(theme, options) {
    const nextTheme = theme === "magma" ? "magma" : "parchment";
    const updateUrl = Boolean(options && options.updateUrl);

    document.documentElement.dataset.theme = nextTheme;

    if (themeColorMeta) {
      themeColorMeta.setAttribute("content", THEME_META_COLOR[nextTheme]);
    }

    if (themeToggleBtn) {
      const isMagma = nextTheme === "magma";
      themeToggleBtn.textContent = isMagma ? "CLASSIC" : "MAGMA";
      themeToggleBtn.setAttribute("aria-pressed", isMagma ? "true" : "false");
      themeToggleBtn.setAttribute(
        "aria-label",
        isMagma ? "Switch to Classic theme" : "Switch to Magma theme"
      );
    }

    if (updateUrl && window.history && typeof window.history.replaceState === "function") {
      try {
        const url = new URL(window.location.href);
        if (nextTheme === "magma") {
          url.searchParams.set("theme", "magma");
        } else {
          url.searchParams.delete("theme");
        }
        window.history.replaceState(null, "", url.pathname + url.search + url.hash);
      } catch {
        // Ignore history API restrictions.
      }
    }

    window.dispatchEvent(
      new CustomEvent("festival-theme-change", { detail: { theme: nextTheme } })
    );
  }

  applyTheme(getInitialTheme(), { updateUrl: false });

  if (themeToggleBtn) {
    themeToggleBtn.addEventListener("click", () => {
      const current = document.documentElement.dataset.theme;
      applyTheme(current === "magma" ? "parchment" : "magma", { updateUrl: true });
    });
  }

  function getMappedTrigger(pathname) {
    if (ROUTE_TRIGGER_MAP[pathname]) {
      return ROUTE_TRIGGER_MAP[pathname];
    }
    for (let i = 0; i < PREFIX_FALLBACKS.length; i += 1) {
      const entry = PREFIX_FALLBACKS[i];
      if (pathname.startsWith(entry[0])) {
        return entry[1];
      }
    }
    return null;
  }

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

  document.addEventListener("click", (event) => {
    const trigger = event.target.closest("[data-reveal-trigger]");
    if (!trigger) return;

    event.preventDefault();
    const key = trigger.getAttribute("data-reveal-trigger") || "pratishtha";
    const fromDrawer = trigger.hasAttribute("data-drawer-close");

    if (fromDrawer && mobileDrawer && mobileDrawer.open) {
      mobileDrawer.close();
    }

    const restoreTarget = fromDrawer ? (mobileOpenBtn || null) : trigger;
    openRevealModal(key, restoreTarget);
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
      if (lastTriggerEl && typeof lastTriggerEl.focus === "function" && lastTriggerEl.isConnected) {
        lastTriggerEl.focus();
      }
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
    const mappedKey = getMappedTrigger(currentPath);
    if (mappedKey) {
      openRevealModal(mappedKey, null);
    }
  }
})();
