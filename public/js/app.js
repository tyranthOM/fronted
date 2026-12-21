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
    "/dashboard": "signup"
  };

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
      if (lastTriggerEl && lastTriggerEl !== document.body && typeof lastTriggerEl.focus === "function") {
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
    const mappedKey =
      ROUTE_TRIGGER_MAP[currentPath] ||
      (currentPath.startsWith("/events/") ? "events" : null);
    if (mappedKey) {
      openRevealModal(mappedKey, null);
    }
  }

  // Smooth switch between Classic warm parchment, Space galaxy, and Roar twin-tiger themes
  const themeToggleBtn = document.getElementById("theme-toggle");
  const themeToggleLabel = document.getElementById("theme-toggle-label");
  const roarToggleBtn = document.getElementById("roar-toggle");
  const roarToggleLabel = document.getElementById("roar-toggle-label");
  const metaThemeColor = document.getElementById("meta-theme-color");

  const THEME_COLORS = {
    parchment: "#ffe2a6",
    space: "#000000",
    roar: "#051311"
  };

  if ((themeToggleBtn || roarToggleBtn) && document.body.hasAttribute("data-theme")) {
    function applyTheme(nextTheme) {
      const normalized =
        nextTheme === "space" || nextTheme === "roar" ? nextTheme : "parchment";
      const isSpace = normalized === "space";
      const isRoar = normalized === "roar";

      document.body.setAttribute("data-theme", normalized);

      if (themeToggleBtn) {
        themeToggleBtn.setAttribute("aria-pressed", String(isSpace));
        themeToggleBtn.setAttribute(
          "aria-label",
          isSpace ? "Switch to Classic theme" : "Switch to Space theme"
        );
      }
      if (themeToggleLabel) {
        themeToggleLabel.textContent = isSpace ? "Classic" : "Space";
      }

      if (roarToggleBtn) {
        roarToggleBtn.setAttribute("aria-pressed", String(isRoar));
        roarToggleBtn.setAttribute(
          "aria-label",
          isRoar ? "Switch to Classic theme" : "Switch to Roar theme"
        );
      }
      if (roarToggleLabel) {
        roarToggleLabel.textContent = isRoar ? "Classic" : "Roar";
      }

      if (metaThemeColor) {
        metaThemeColor.setAttribute("content", THEME_COLORS[normalized]);
      }

      document.dispatchEvent(
        new CustomEvent("festival-theme-change", { detail: { theme: normalized } })
      );
    }

    function syncUrl(theme) {
      const url = new URL(window.location.href);
      if (theme === "space" || theme === "roar") {
        url.searchParams.set("theme", theme);
      } else {
        url.searchParams.delete("theme");
      }
      window.history.replaceState({}, "", url.pathname + url.search + url.hash);
    }

    const params = new URLSearchParams(window.location.search);
    const paramTheme = params.get("theme");
    applyTheme(paramTheme === "space" || paramTheme === "roar" ? paramTheme : "parchment");

    if (themeToggleBtn) {
      themeToggleBtn.addEventListener("click", () => {
        const current = document.body.getAttribute("data-theme");
        const next = current === "space" ? "parchment" : "space";
        applyTheme(next);
        syncUrl(next);
      });
    }

    if (roarToggleBtn) {
      roarToggleBtn.addEventListener("click", () => {
        const current = document.body.getAttribute("data-theme");
        const next = current === "roar" ? "parchment" : "roar";
        applyTheme(next);
        syncUrl(next);
      });
    }
  }
})();
