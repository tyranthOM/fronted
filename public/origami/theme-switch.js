(() => {
  "use strict";

  const picker = document.getElementById("origami-theme-picker");
  const toggle = document.getElementById("origami-theme-btn");
  const menu = document.getElementById("origami-theme-menu");
  if (!picker || !toggle || !menu) return;

  function setOpen(open) {
    menu.hidden = !open;
    toggle.setAttribute("aria-expanded", String(open));
  }

  toggle.addEventListener("click", () => {
    const willOpen = menu.hidden;
    setOpen(willOpen);
    if (willOpen) {
      const current = menu.querySelector('[aria-checked="true"]') || menu.querySelector("a");
      if (current) current.focus();
    }
  });

  document.addEventListener("pointerdown", (event) => {
    if (!menu.hidden && !picker.contains(event.target)) {
      setOpen(false);
    }
  });

  picker.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && !menu.hidden) {
      event.stopPropagation();
      setOpen(false);
      toggle.focus();
    }
  });

  menu.addEventListener("click", (event) => {
    const link = event.target && typeof event.target.closest === "function"
      ? event.target.closest("a[data-glide-id]")
      : null;
    if (!link) return;
    const id = link.getAttribute("data-glide-id");
    if (!id) return;
    if (window.PratishthaGlide && typeof window.PratishthaGlide.go === "function") {
      event.preventDefault();
      setOpen(false);
      window.PratishthaGlide.go(id);
    }
  });

  menu.addEventListener("keydown", (event) => {
    const items = Array.from(menu.querySelectorAll("a"));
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
})();
