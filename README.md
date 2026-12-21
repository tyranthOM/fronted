# Pratishtha 2026 Pre-Theme-Reveal UI

A minimal, spoiler-free pre-theme-reveal landing page for Pratishtha 2026 built with zero-dependency Node.js, HTML, CSS, and JavaScript. It keeps the parchment, maroon, bronze, and gold palette and navigation bar layout while hiding all theme details until the announcement.

## Overview

- **Navigation bar & drawer:** Displays the SAKEC and Student Council logos on the left, with the `Space`/`Classic` theme toggle, Leaderboard icon, Sign Up button, and mobile menu drawer on the right. The Pratishtha wordmark is placed in the main body. Clicking any navigation item, quick-nav button (`Home`, `Team`, `Gallery`, `Events`), or category row (`Yuva`, `Aurum`, `Olympus`, `Verve`) opens a `Theme Reveal Soon` dialog.
- **Classic <-> Space mode:** Opens on warm parchment (`data-theme="parchment"`). Clicking `Space` (or loading `/?theme=space`) transitions smoothly to a pitch-black (`#000000`) 3D cosmic scene featuring a primary cool ice-blue/cyan/silver spiral galaxy, a second distant companion spiral galaxy, a distant luminous sun with a subtle horizontal lens flare, crisp white stars with red, blue, and green accents, hairline ice-blue orbital rings with outer degree ticks, subtle viewport corner registration ticks, shooting stars, and a transparent navbar with crisp white logo badges. The canvas animation loop stops completely in Classic mode.
- **3D space controls:** Drag anywhere on open space to orbit 360 degrees and tilt with damped inertia; click or tap to launch a shooting star; double-click or press `R` to glide smoothly back to default orientation; use `Arrow` keys while the hero is visible to steer; hold `Ctrl` or `Alt` with the scroll wheel to zoom without affecting normal page scrolling.
- **Pre-launch pages & API:** Includes custom SVG favicon, `/privacy`, `/terms`, `/404.html`, `/api/status`, and `/api/health`. Direct visits to locked festival routes (`/sakec`, `/student-council`, `/events`, `/team`, `/gallery`, `/leaderboard`, `/sign-up`, etc.) open the teaser page with the matching `Theme Reveal Soon` notice.
- **Deployment setup:** Runs locally via `server.js` (Node.js built-in `http`) and deploys to Vercel via `vercel.json` and serverless functions under `api/`.

## Run Locally

```powershell
npm start
```

Open `http://127.0.0.1:3000` (or `http://127.0.0.1:3000/?theme=space` for Space mode).

For live reloads while editing:

```powershell
npm run dev
```

For syntax checks:

```powershell
npm run check
```

## Benchmarks

Measured asset sizes in `public/` on branch `space`:

| Metric | Measured Value |
| --- | --- |
| Total `public/` bundle size | 11,03,237 bytes (1.05 MiB) |
| `public/index.html` | 10,486 bytes |
| `public/css/styles.css` | 22,912 bytes |
| `public/js/app.js` | 7,447 bytes |
| `public/js/galaxy.js` | 38,022 bytes |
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
