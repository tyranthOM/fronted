(() => {
  "use strict";

  const GLIDE_KEY = "pratishtha-glide-in";
  const CSS_HREF = "/css/ui-glide.css?v=glide1";
  const REDUCED_MOTION =
    typeof window.matchMedia === "function" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  const VIEWS = [
    { id: "parchment", label: "Classic", sub: "Parchment edition", href: "/", inline: true },
    { id: "space", label: "Space", sub: "3D spiral galaxy", href: "/?theme=space", inline: true },
    { id: "jungle", label: "Jungle", sub: "Rainforest canopy", href: "/?theme=jungle", inline: true },
    { id: "origami", label: "Origami", sub: "Paper craft theatre", href: "/origami", inline: false },
    { id: "spotify", label: "Spotify", sub: "Dark audio studio", href: "/?theme=spotify", inline: true },
    {
      id: "pratishtha",
      label: "Pratishtha",
      sub: "Retro standalone",
      href: "/pratishtha",
      inline: false,
      dividerBefore: true
    },
    { id: "reveal", label: "Reveal", sub: "Crimson standalone", href: "/reveal", inline: false },
    { id: "heritage", label: "Heritage", sub: "Grand standalone", href: "/heritage", inline: false }
  ];

  const VIEW_BY_ID = Object.create(null);
  VIEWS.forEach((v, idx) => {
    VIEW_BY_ID[v.id] = { view: v, index: idx };
  });

  function normalizedPath() {
    const raw = (window.location.pathname || "/").replace(/\/+$/, "") || "/";
    return raw.replace(/\.html$/i, "") || "/";
  }

  function isStandalonePage() {
    const p = normalizedPath();
    return p === "/pratishtha" || p === "/reveal" || p === "/heritage";
  }

  function currentId() {
    const p = normalizedPath();
    if (p === "/origami") return "origami";
    if (p === "/pratishtha") return "pratishtha";
    if (p === "/reveal") return "reveal";
    if (p === "/heritage") return "heritage";
    if (document.body && document.body.hasAttribute("data-theme")) {
      const t = document.body.getAttribute("data-theme");
      if (t && Object.prototype.hasOwnProperty.call(VIEW_BY_ID, t)) {
        return t;
      }
    }
    const q = new URLSearchParams(window.location.search).get("theme");
    if (q && Object.prototype.hasOwnProperty.call(VIEW_BY_ID, q)) {
      return q;
    }
    return "parchment";
  }

  function readGlideFlag() {
    try {
      const val = window.sessionStorage.getItem(GLIDE_KEY);
      if (val) window.sessionStorage.removeItem(GLIDE_KEY);
      return val;
    } catch {
      return null;
    }
  }

  function writeGlideFlag(val) {
    try {
      window.sessionStorage.setItem(GLIDE_KEY, val);
    } catch {
      // Ignore storage errors in restricted contexts
    }
  }

  function createSvg(pathD, className) {
    const ns = "http://www.w3.org/2000/svg";
    const svg = document.createElementNS(ns, "svg");
    svg.setAttribute("viewBox", "0 0 24 24");
    svg.setAttribute("fill", "none");
    svg.setAttribute("stroke", "currentColor");
    svg.setAttribute("stroke-width", "2.1");
    svg.setAttribute("stroke-linecap", "round");
    svg.setAttribute("stroke-linejoin", "round");
    svg.setAttribute("aria-hidden", "true");
    if (className) svg.setAttribute("class", className);
    const path = document.createElementNS(ns, "path");
    path.setAttribute("d", pathD);
    svg.appendChild(path);
    return svg;
  }

  let isNavigating = false;
  let softTimer = 0;
  let veil = null;
  let shadowRoot = null;
  let dockEl = null;
  let dockToggle = null;
  let dockMenu = null;

  function ensureHost() {
    if (shadowRoot) return shadowRoot;
    const host = document.createElement("div");
    host.id = "ui-glide-host";
    document.body.appendChild(host);
    shadowRoot = host.attachShadow({ mode: "open" });

    const link = document.createElement("link");
    link.rel = "stylesheet";
    link.href = CSS_HREF;

    veil = document.createElement("div");
    veil.className = "glide-veil";
    veil.setAttribute("aria-hidden", "true");

    if (isStandalonePage()) {
      dockEl = buildStandaloneDock(normalizedPath().slice(1));
      dockEl.hidden = true;
      const revealDock = () => {
        if (dockEl) dockEl.hidden = false;
      };
      link.addEventListener("load", revealDock, { once: true });
      link.addEventListener("error", revealDock, { once: true });
      window.setTimeout(revealDock, 600);
      shadowRoot.appendChild(link);
      shadowRoot.appendChild(veil);
      shadowRoot.appendChild(dockEl);
    } else {
      shadowRoot.appendChild(link);
      shadowRoot.appendChild(veil);
    }

    return shadowRoot;
  }

  function closeDockMenu() {
    if (!dockMenu || !dockToggle) return;
    dockMenu.hidden = true;
    dockToggle.setAttribute("aria-expanded", "false");
  }

  function buildStandaloneDock(pageId) {
    const info = VIEW_BY_ID[pageId] || VIEW_BY_ID.pratishtha;
    const dock = document.createElement("nav");
    dock.className = "glide-dock";
    dock.setAttribute("data-page", info.view.id);
    dock.setAttribute("aria-label", "Switch preview UI");

    const bar = document.createElement("div");
    bar.className = "glide-bar";

    const prevInfo = VIEWS[(info.index - 1 + VIEWS.length) % VIEWS.length];
    const nextInfo = VIEWS[(info.index + 1) % VIEWS.length];

    const prevBtn = document.createElement("button");
    prevBtn.type = "button";
    prevBtn.className = "glide-btn glide-step";
    prevBtn.setAttribute("aria-label", "Previous UI: " + prevInfo.label);
    prevBtn.title = "Previous: " + prevInfo.label + " ([)";
    prevBtn.appendChild(createSvg("M15 18l-6-6 6-6"));
    prevBtn.addEventListener("click", () => {
      closeDockMenu();
      step(-1);
    });

    const toggle = document.createElement("button");
    toggle.type = "button";
    toggle.className = "glide-btn glide-toggle";
    toggle.setAttribute("aria-haspopup", "menu");
    toggle.setAttribute("aria-expanded", "false");
    toggle.setAttribute("aria-controls", "glide-menu-list");
    const labelSpan = document.createElement("span");
    labelSpan.textContent = info.view.label;
    toggle.appendChild(labelSpan);
    toggle.appendChild(createSvg("M6 9l6 6 6-6", "glide-chevron"));
    dockToggle = toggle;

    const nextBtn = document.createElement("button");
    nextBtn.type = "button";
    nextBtn.className = "glide-btn glide-step";
    nextBtn.setAttribute("aria-label", "Next UI: " + nextInfo.label);
    nextBtn.title = "Next: " + nextInfo.label + " (])";
    nextBtn.appendChild(createSvg("M9 18l6-6-6-6"));
    nextBtn.addEventListener("click", () => {
      closeDockMenu();
      step(1);
    });

    const menu = document.createElement("div");
    menu.id = "glide-menu-list";
    menu.className = "glide-menu";
    menu.setAttribute("role", "menu");
    menu.setAttribute("aria-label", "Choose preview UI");
    menu.hidden = true;
    dockMenu = menu;

    VIEWS.forEach((view) => {
      if (view.dividerBefore) {
        const sep = document.createElement("div");
        sep.className = "glide-divider";
        sep.setAttribute("role", "separator");
        menu.appendChild(sep);
      }

      const item = document.createElement("button");
      item.type = "button";
      item.className = "glide-item";
      item.setAttribute("role", "menuitemradio");
      item.setAttribute("aria-checked", String(view.id === info.view.id));
      item.setAttribute("data-glide-id", view.id);

      const swatch = document.createElement("span");
      swatch.className = "glide-swatch swatch-" + view.id;
      swatch.setAttribute("aria-hidden", "true");

      const copy = document.createElement("span");
      copy.className = "glide-copy";
      const strong = document.createElement("strong");
      strong.textContent = view.label;
      const small = document.createElement("small");
      small.textContent = view.sub;
      copy.appendChild(strong);
      copy.appendChild(small);

      item.appendChild(swatch);
      item.appendChild(copy);
      item.addEventListener("click", () => {
        closeDockMenu();
        go(view.id);
      });
      menu.appendChild(item);
    });

    toggle.addEventListener("click", () => {
      const willOpen = menu.hidden;
      menu.hidden = !willOpen;
      toggle.setAttribute("aria-expanded", String(willOpen));
      if (willOpen) {
        const active = menu.querySelector('[aria-checked="true"]') || menu.querySelector(".glide-item");
        if (active) active.focus();
      }
    });

    dock.addEventListener("keydown", (event) => {
      if (event.key === "Escape" && !menu.hidden) {
        event.stopPropagation();
        closeDockMenu();
        toggle.focus();
      }
    });

    menu.addEventListener("keydown", (event) => {
      const items = Array.from(menu.querySelectorAll(".glide-item"));
      const idx = items.indexOf(shadowRoot.activeElement);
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

    bar.appendChild(prevBtn);
    bar.appendChild(toggle);
    bar.appendChild(nextBtn);
    dock.appendChild(bar);
    dock.appendChild(menu);
    return dock;
  }

  function revealOnArrival() {
    ensureHost();
    const arrivingId = readGlideFlag();
    if (!arrivingId || !veil || REDUCED_MOTION) return;

    veil.setAttribute("data-tone", arrivingId);
    veil.setAttribute("data-instant", "1");
    veil.setAttribute("data-open", "1");
    void veil.offsetWidth;

    window.requestAnimationFrame(() => {
      window.requestAnimationFrame(() => {
        veil.removeAttribute("data-instant");
        veil.removeAttribute("data-open");
      });
    });
  }

  function pulseInlineVeil(targetId) {
    ensureHost();
    if (!veil || REDUCED_MOTION) return;
    window.clearTimeout(softTimer);
    veil.setAttribute("data-tone", targetId);
    veil.setAttribute("data-soft", "1");
    void veil.offsetWidth;
    softTimer = window.setTimeout(() => {
      veil.removeAttribute("data-soft");
    }, 150);
  }

  function go(id) {
    const entry = VIEW_BY_ID[id];
    if (!entry) return;
    const target = entry.view;
    const onMainStage = Boolean(document.body && document.body.hasAttribute("data-theme"));
    const cur = currentId();

    if (target.id === cur) {
      closeDockMenu();
      return;
    }

    if (onMainStage && target.inline) {
      pulseInlineVeil(target.id);
      document.dispatchEvent(new CustomEvent("festival-glide-select", { detail: { theme: target.id } }));
      return;
    }

    if (isNavigating) return;
    isNavigating = true;
    closeDockMenu();
    writeGlideFlag(target.id);

    if (REDUCED_MOTION) {
      window.location.assign(target.href);
      return;
    }

    ensureHost();
    if (veil) {
      veil.setAttribute("data-tone", target.id);
      veil.removeAttribute("data-instant");
      veil.removeAttribute("data-soft");
      veil.setAttribute("data-open", "1");
    }

    window.setTimeout(() => {
      window.location.assign(target.href);
    }, 190);
  }

  function step(delta) {
    const cur = currentId();
    const entry = VIEW_BY_ID[cur] || VIEW_BY_ID.parchment;
    const nextIdx = (entry.index + delta + VIEWS.length) % VIEWS.length;
    go(VIEWS[nextIdx].id);
  }

  function updateStepperTitles() {
    const cur = currentId();
    const entry = VIEW_BY_ID[cur] || VIEW_BY_ID.parchment;
    const prev = VIEWS[(entry.index - 1 + VIEWS.length) % VIEWS.length];
    const next = VIEWS[(entry.index + 1) % VIEWS.length];
    document.querySelectorAll('[data-glide-step="-1"]').forEach((btn) => {
      btn.setAttribute("aria-label", "Previous UI: " + prev.label);
      btn.title = "Previous: " + prev.label + " ([)";
    });
    document.querySelectorAll('[data-glide-step="1"]').forEach((btn) => {
      btn.setAttribute("aria-label", "Next UI: " + next.label);
      btn.title = "Next: " + next.label + " (])";
    });
  }

  function isEditable(el) {
    if (!el || el.nodeType !== 1) return false;
    const tag = el.tagName;
    return tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || el.isContentEditable;
  }

  function init() {
    ensureHost();
    revealOnArrival();
    updateStepperTitles();

    document.addEventListener("click", (event) => {
      const target = event.target;
      if (!target || typeof target.closest !== "function") return;
      const btn = target.closest("[data-glide-step]");
      if (!btn) return;
      event.preventDefault();
      const delta = Number(btn.getAttribute("data-glide-step")) || 0;
      if (delta !== 0) step(delta);
    });

    document.addEventListener("pointerdown", (event) => {
      if (!dockMenu || dockMenu.hidden || !dockEl) return;
      const path = typeof event.composedPath === "function" ? event.composedPath() : [];
      if (!path.includes(dockEl)) {
        closeDockMenu();
      }
    });

    document.addEventListener("festival-theme-change", updateStepperTitles);

    document.addEventListener("keydown", (event) => {
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      if (isEditable(event.target)) return;
      if (event.key === "[") {
        event.preventDefault();
        step(-1);
      } else if (event.key === "]") {
        event.preventDefault();
        step(1);
      }
    });

    window.addEventListener("pageshow", () => {
      isNavigating = false;
      if (veil) {
        veil.removeAttribute("data-open");
        veil.removeAttribute("data-soft");
        veil.removeAttribute("data-instant");
      }
    });
  }

  window.PratishthaGlide = {
    views: VIEWS.slice(),
    currentId,
    go,
    step
  };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init, { once: true });
  } else {
    init();
  }
})();
