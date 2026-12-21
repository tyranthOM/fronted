# Pratishtha 2026 Pre-Theme-Reveal UI (`magma`)

A spoiler-free pre-theme-reveal landing page for Pratishtha 2026 featuring the classic warm parchment default and an interactive **Magma** mode (volcanic obsidian forge and tectonic embers). Zero external runtime dependencies, hiding all festival theme details until the official announcement.

## Overview

- **Classic & Magma theme switch:** Loads on warm parchment (`data-theme="parchment"`) with a rectangular `MAGMA` switch in the navigation bar next to the Trophy icon and `Sign Up` button. Clicking `MAGMA` (or visiting `/?theme=magma`) smoothly cross-fades via CSS `::before` opacity layers into `data-theme="magma"`, updates the URL query (`?theme=magma`), flips the button to `CLASSIC`, and updates `<meta name="theme-color">` to `#060504` (`#ffe2a6` in Classic). Switching back to `CLASSIC` stops the animation loop completely (`0%` `requestAnimationFrame`).
- **Procedural basalt & embers canvas (`public/js/magma.js`):**
  - **Tectonic basalt crust:** Seeded Voronoi-style polygonal basalt plates with shared jagged fault lines rendered onto offscreen layers (`basalt`, outer ember glow, molten gold-amber core) plus live breathing thermal waves that stay calm behind the center copy and blaze outward along the edges.
  - **Rising embers & ash motes:** Multi-depth incandescent spark streaks and tumbling basalt ash motes drifting upward with sinusoidal thermal turbulence.
  - **Interactive:** Click or tap empty basalt to trigger a tectonic molten shockwave ring that illuminates nearby fissures and launches an upward ember burst. Horizontal or diagonal drag subtly bends thermal wind drift while preserving vertical mobile scrolling (`touch-action: pan-y`).
  - **Lifecycle:** Pauses when the tab is hidden, honors `prefers-reduced-motion: reduce`, and uses rounded DPR canvas sizing.
- **Navigation bar & drawer:** Displays crisp `SAKEC` and `Student Council` badges on the left (solid `#ffffff` squares with zero glow in Magma mode; transparent bar in Magma mode), with `MAGMA`/`CLASSIC`, Leaderboard icon, `Sign Up`, and mobile drawer on the right. The Pratishtha gold wordmark sits solely in the main body.
- **Hero, verticals strip, & footer:** Features `SAKEC * 2026`, gold `PRATISHTHA` wordmark, `Theme Reveal Soon` heading with amber flanking arrows in Magma mode, official Instagram/WhatsApp/YouTube links, a hairline-divided `Yuva` / `Aurum` / `Olympus` / `Verve` strip (`#070504` basalt in Magma, `#f8dfa9` in Classic), bottom floating quick nav (`Home`, `Team`, `Gallery`, `Events`), and a clean footer (`#000000` in Magma mode).
- **Pre-launch pages & API:** Includes custom SVG favicon, `/privacy`, `/terms`, `/404.html`, `/api/status`, and `/api/health`. Direct visits to locked routes (`/sakec`, `/student-council`, `/events`, `/team`, `/gallery`, `/leaderboard`, `/department-leaderboard`, `/sign-up`, `/signup`, `/login`, `/dashboard`, `/announcements`, `/partners`, `/contact`, and sub-paths) open the page with the matching `Theme Reveal Soon` dialog.

## Run Locally

```powershell
npm start
```

Open `http://127.0.0.1:3000` (or `http://127.0.0.1:3000/?theme=magma`).

For live reloads while editing:

```powershell
npm run dev
```

For syntax checks:

```powershell
npm run check
```

## Benchmarks

Measured asset sizes in `public/` (13 files):

| Metric | Measured Value |
| --- | --- |
| Total `public/` bundle size | 1,097,002 bytes (1.05 MiB) |
| `public/index.html` | 9,449 bytes |
| `public/css/styles.css` | 25,355 bytes |
| `public/js/app.js` | 9,122 bytes |
| `public/js/magma.js` | 28,317 bytes |
| `public/privacy.html` | 7,644 bytes |
| `public/terms.html` | 7,543 bytes |
| `public/404.html` | 921 bytes |
| `public/assets/favicon.svg` | 570 bytes |
| `public/assets/logo/` (3 PNG logos) | 727,319 bytes |
| `public/assets/fonts/YatraOne-Regular.ttf` | 276,324 bytes |
| `public/assets/fonts/OFL.txt` | 4,438 bytes |

No synthetic load test has been run.

## Links

- **GitHub (`magma` branch):** https://github.com/tyranthOM/fronted/tree/magma
- **Vercel:** https://fronted-eight-delta.vercel.app
