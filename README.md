# Pratishtha 2026 Pre-Theme-Reveal UI

A minimal, spoiler-free pre-theme-reveal landing page for Pratishtha 2026 built with zero-dependency Node.js, HTML, CSS, and JavaScript. It keeps the parchment, maroon, bronze, and gold palette and navigation bar layout while hiding all theme details until the announcement.

## Overview

- **Navigation bar & drawer:** Displays the SAKEC and Student Council logos on the left, with a unified 4-theme dropdown switcher (`Classic`, `Space`, `Roar`, `Jungle`), Leaderboard icon, Sign Up button, and mobile menu drawer on the right. The Pratishtha wordmark is placed in the main body. Clicking any navigation item, quick-nav button (`Home`, `Team`, `Gallery`, `Events`), or category row (`Yuva`, `Aurum`, `Olympus`, `Verve`) opens a `Theme Reveal Soon` dialog.
- **Classic + 3 interactive extensions:** Opens on warm parchment (`data-theme="parchment"`) with a faint diamond hairline frame and direct links below the social channels (`Space`, `Roar`, `Jungle`), plus the top-bar dropdown to switch back to `Classic` or jump between themes from anywhere.
  - **`Space` (`/?theme=space`):** Pitch-black (`#000000`) 3D spiral galaxy in cool ice-blue, cyan, silver, and white with crisp optical-glint white/R/G/B stars, hairline ice-blue orbital rings with outer degree ticks, subtle corner registration ticks, shooting stars, and transparent navbar with solid white logo badges. Drag to orbit 360 degrees and tilt with damped inertia; click to launch a shooting star; double-click or press `R` to reset; use `Arrow` keys to steer; hold `Ctrl`/`Alt` + wheel to zoom.
  - **`Roar` (`/?theme=roar`):** Deep emerald-obsidian (`#051311`) twin-tiger stage using responsive desktop and portrait mobile artwork, rotating fine gold sunburst halo behind the wordmark, drifting teal cloud mist, tumbling hibiscus and marigold petals, rising embers, click-to-scatter gold echo ring + spark burst, and transparent navbar with solid white logo badges.
  - **`Jungle` (`/?theme=jungle`):** Photorealistic old-growth dawn rainforest stage using responsive progressive desktop and portrait mobile photography with depth-parallax motion, drifting layered morning mist, soft crepuscular light shafts, sunlit moisture motes, sparse natural fireflies, click-to-rustle dew ripple with tumbling leaves, and transparent navbar with solid white logo badges.
  - All three canvas loops stop completely when inactive (`0%` rAF in Classic mode) and honor `prefers-reduced-motion: reduce`.
- **Pre-launch pages & API:** Includes custom SVG favicon, `/privacy`, `/terms`, `/404.html`, `/api/status`, and `/api/health`. Direct visits to locked festival routes (`/sakec`, `/student-council`, `/events`, `/team`, `/gallery`, `/leaderboard`, `/sign-up`, `/announcements`, `/partners`, `/contact`, etc.) open the teaser page with the matching `Theme Reveal Soon` notice.
- **Deployment setup:** Runs locally via `server.js` (Node.js built-in `http`) and deploys to Vercel via `vercel.json` and serverless functions under `api/`.

## Run Locally

```powershell
npm start
```

Open `http://127.0.0.1:3000` (or `/?theme=space`, `/?theme=roar`, `/?theme=jungle`).

For live reloads while editing:

```powershell
npm run dev
```

For syntax checks:

```powershell
npm run check
```

## Benchmarks

Measured asset sizes in `public/` on branch `main`:

| Metric | Measured Value |
| --- | --- |
| Total `public/` bundle size | 2,314,387 bytes (2.21 MiB) |
| `public/index.html` | 14,099 bytes |
| `public/css/styles.css` | 40,467 bytes |
| `public/js/app.js` | 10,943 bytes |
| `public/js/galaxy.js` | 31,829 bytes |
| `public/js/roar.js` | 18,550 bytes |
| `public/js/jungle.js` | 18,598 bytes |
| `public/assets/jungle/jungle-desktop.jpg` | 211,409 bytes |
| `public/assets/jungle/jungle-mobile.jpg` | 233,344 bytes |
| `public/assets/roar/roar-desktop.jpg` | 409,544 bytes |
| `public/assets/roar/roar-mobile.jpg` | 301,234 bytes |
| `public/privacy.html` | 7,463 bytes |
| `public/terms.html` | 7,369 bytes |
| `public/404.html` | 895 bytes |
| `public/assets/favicon.svg` | 562 bytes |
| `public/assets/logo/` (3 PNG logos) | 727,319 bytes |
| `public/assets/fonts/YatraOne-Regular.ttf` | 276,324 bytes |
| `public/assets/fonts/OFL.txt` | 4,438 bytes |

No synthetic load test has been run.

## Live Links

- **GitHub:** https://github.com/tyranthOM/fronted
- **Vercel:** https://fronted-eight-delta.vercel.app
