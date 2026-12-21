(() => {
  "use strict";

  const THEME_PARCHMENT = "parchment";
  const THEME_ROAR = "roar";
  const THEME_META_COLORS = {
    [THEME_PARCHMENT]: "#ffe2a6",
    [THEME_ROAR]: "#051311"
  };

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

  const themeToggle = document.getElementById("theme-toggle");
  const metaThemeColor = document.getElementById("meta-theme-color");

  function openRevealModal(key, triggerEl) {
    if (!modal) return;
    const entry = REVEAL_COPY[key] || REVEAL_COPY.pratishtha;
    lastTriggerEl = triggerEl || null;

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

  function applyTheme(theme, updateUrl) {
    const next = theme === THEME_ROAR ? THEME_ROAR : THEME_PARCHMENT;
    const isRoar = next === THEME_ROAR;

    document.body.dataset.theme = next;

    if (themeToggle) {
      themeToggle.textContent = isRoar ? "Classic" : "Roar";
      themeToggle.setAttribute("aria-pressed", isRoar ? "true" : "false");
      themeToggle.setAttribute(
        "aria-label",
        isRoar ? "Switch to Classic theme" : "Switch to Roar theme"
      );
    }

    if (metaThemeColor) {
      metaThemeColor.setAttribute("content", THEME_META_COLORS[next]);
    }

    if (updateUrl && window.history && typeof window.history.replaceState === "function") {
      const url = new URL(window.location.href);
      if (isRoar) {
        url.searchParams.set("theme", THEME_ROAR);
      } else {
        url.searchParams.delete("theme");
      }
      window.history.replaceState(null, "", url.pathname + url.search + url.hash);
    }

    document.dispatchEvent(new CustomEvent("festival-theme-change", { detail: { theme: next } }));
  }

  if (themeToggle) {
    const params = new URLSearchParams(window.location.search);
    const initialTheme = params.get("theme") === THEME_ROAR ? THEME_ROAR : THEME_PARCHMENT;
    applyTheme(initialTheme, false);

    window.requestAnimationFrame(() => {
      document.body.classList.add("theme-ready");
    });

    themeToggle.addEventListener("click", () => {
      const next = document.body.dataset.theme === THEME_ROAR ? THEME_PARCHMENT : THEME_ROAR;
      applyTheme(next, true);
    });
  }

  document.addEventListener("click", (event) => {
    const trigger = event.target.closest("[data-reveal-trigger]");
    if (!trigger) return;

    event.preventDefault();
    const key = trigger.getAttribute("data-reveal-trigger") || "pratishtha";
    let returnFocusEl = trigger;

    if (trigger.hasAttribute("data-drawer-close") && mobileDrawer && mobileDrawer.open) {
      mobileDrawer.close();
      returnFocusEl = mobileOpenBtn || null;
    }

    openRevealModal(key, returnFocusEl);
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
      const target = lastTriggerEl;
      lastTriggerEl = null;
      if (target && target !== document.body && typeof target.focus === "function") {
        target.focus();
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
    const mappedKey =
      ROUTE_TRIGGER_MAP[currentPath] ||
      (currentPath.startsWith("/events/") ? "events" :
       currentPath.startsWith("/team/") ? "team" :
       currentPath.startsWith("/gallery/") ? "gallery" :
       currentPath.startsWith("/leaderboard/") ? "leaderboard" :
       currentPath.startsWith("/department-leaderboard/") ? "dept-leaderboard" :
       currentPath.startsWith("/sakec/") ? "sakec" :
       currentPath.startsWith("/student-council/") ? "council" :
       null);
    if (mappedKey) {
      openRevealModal(mappedKey, null);
    }
  }
})();
