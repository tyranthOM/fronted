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
      message: "Official announcements post here with the theme reveal."
    },
    partners: {
      eyebrow: "PARTNERS",
      title: "Theme Reveal Soon",
      message: "Festival partners are announced with the theme reveal."
    },
    contact: {
      eyebrow: "CONTACT",
      title: "Theme Reveal Soon",
      message: "Festival contact details open with the official theme reveal."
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
    let mappedKey = ROUTE_TRIGGER_MAP[currentPath] || null;
    if (!mappedKey) {
      const prefixes = Object.keys(ROUTE_TRIGGER_MAP).sort((a, b) => b.length - a.length);
      for (const prefix of prefixes) {
        if (currentPath.startsWith(prefix + "/")) {
          mappedKey = ROUTE_TRIGGER_MAP[prefix];
          break;
        }
      }
    }
    if (mappedKey) {
      openRevealModal(mappedKey, null);
    }
  }

  // Smooth theme switcher: Classic, Space, Jungle, Spotify, Origami (/origami)
  const themePicker = document.getElementById("theme-picker");
  const themeMenuBtn = document.getElementById("theme-menu-btn");
  const themeMenuLabel = document.getElementById("theme-menu-label");
  const themeMenu = document.getElementById("theme-menu");
  const metaThemeColor = document.getElementById("meta-theme-color");

  const THEME_META = {
    parchment: { label: "Classic", color: "#ffe2a6" },
    space: { label: "Space", color: "#000000" },
    jungle: { label: "Jungle", color: "#05170e" },
    spotify: { label: "Spotify", color: "#121212" }
  };

  if (document.body.hasAttribute("data-theme")) {
    function normalizeTheme(val) {
      return Object.prototype.hasOwnProperty.call(THEME_META, val) ? val : "parchment";
    }

    function setMenuOpen(open) {
      if (!themeMenuBtn || !themeMenu) return;
      themeMenu.hidden = !open;
      themeMenuBtn.setAttribute("aria-expanded", String(open));
    }

    function applyTheme(nextTheme) {
      const normalized = normalizeTheme(nextTheme);
      const info = THEME_META[normalized];
      document.body.setAttribute("data-theme", normalized);

      if (themeMenuLabel) {
        themeMenuLabel.textContent = info.label;
      }
      if (metaThemeColor) {
        metaThemeColor.setAttribute("content", info.color);
      }

      document.querySelectorAll(".theme-option[data-theme-option]").forEach((btn) => {
        const isCurrent = btn.getAttribute("data-theme-option") === normalized;
        btn.setAttribute("aria-checked", String(isCurrent));
      });

      document.dispatchEvent(
        new CustomEvent("festival-theme-change", { detail: { theme: normalized } })
      );
    }

    function syncUrl(theme) {
      const url = new URL(window.location.href);
      if (theme === "parchment") {
        url.searchParams.delete("theme");
      } else {
        url.searchParams.set("theme", theme);
      }
      window.history.replaceState({}, "", url.pathname + url.search + url.hash);
    }

    const STANDALONE_PAGES = {
      origami: "/origami",
      pratishtha: "/pratishtha",
      reveal: "/reveal",
      heritage: "/heritage"
    };

    const params = new URLSearchParams(window.location.search);
    const initialParam = params.get("theme");
    if (initialParam && Object.prototype.hasOwnProperty.call(STANDALONE_PAGES, initialParam)) {
      window.location.replace(STANDALONE_PAGES[initialParam]);
      return;
    }
    applyTheme(initialParam);

    document.addEventListener("festival-glide-select", (event) => {
      const next = normalizeTheme(event && event.detail ? event.detail.theme : "");
      applyTheme(next);
      syncUrl(next);
      setMenuOpen(false);
    });

    document.addEventListener("click", (event) => {
      const optionBtn = event.target.closest("[data-theme-option]");
      if (optionBtn) {
        const raw = optionBtn.getAttribute("data-theme-option");
        if (raw && Object.prototype.hasOwnProperty.call(STANDALONE_PAGES, raw)) {
          setMenuOpen(false);
          if (window.PratishthaGlide && typeof window.PratishthaGlide.go === "function") {
            window.PratishthaGlide.go(raw);
          } else {
            window.location.assign(STANDALONE_PAGES[raw]);
          }
          return;
        }
        const wasInMenu = Boolean(themeMenu && themeMenu.contains(optionBtn));
        const next = normalizeTheme(raw);
        if (window.PratishthaGlide && typeof window.PratishthaGlide.go === "function") {
          setMenuOpen(false);
          window.PratishthaGlide.go(next);
        } else {
          applyTheme(next);
          syncUrl(next);
          setMenuOpen(false);
        }
        if (wasInMenu && event.detail === 0 && themeMenuBtn) {
          themeMenuBtn.focus();
        }
        return;
      }

      if (themePicker && themeMenu && !themeMenu.hidden && !themePicker.contains(event.target)) {
        setMenuOpen(false);
      }
    });

    if (themePicker && themeMenuBtn && themeMenu) {
      themePicker.addEventListener("keydown", (event) => {
        if (event.key === "Escape" && !themeMenu.hidden) {
          event.stopPropagation();
          setMenuOpen(false);
          themeMenuBtn.focus();
        }
      });

      themeMenuBtn.addEventListener("click", () => {
        const willOpen = themeMenu.hidden;
        setMenuOpen(willOpen);
        if (willOpen) {
          const activeOpt =
            themeMenu.querySelector('[aria-checked="true"]') ||
            themeMenu.querySelector("[data-theme-option]");
          if (activeOpt) activeOpt.focus();
        }
      });

      themeMenu.addEventListener("keydown", (event) => {
        const items = Array.from(themeMenu.querySelectorAll("[data-theme-option]"));
        const idx = items.indexOf(document.activeElement);
        if (event.key === "ArrowDown") {
          event.preventDefault();
          event.stopPropagation();
          const next = items[(idx + 1 + items.length) % items.length];
          if (next) next.focus();
        } else if (event.key === "ArrowUp") {
          event.preventDefault();
          event.stopPropagation();
          const prev = items[(idx - 1 + items.length) % items.length];
          if (prev) prev.focus();
        }
      });
    }
  }
})();
