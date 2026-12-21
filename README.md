# Pratishtha 2026 Pre-Theme-Reveal UI

A spoiler-free pre-theme-reveal landing page for Pratishtha 2026 built with zero-dependency Node.js, HTML, CSS, and JavaScript. It keeps the parchment, maroon, bronze, and gold palette and navigation bar layout while keeping all theme details sealed until the announcement.

## Overview

- **Navigation bar & drawer:** Displays the SAKEC logo, Student Council logo, Pratishtha wordmark, Leaderboard icon, Sign Up button, mobile menu drawer, and bottom quick nav (`Home`, `Team`, `Gallery`, `Events`). Clicking any navigation item opens a context-specific `Theme Reveal Soon` dialog.
- **Sealed reveal stage:** Deep maroon pleated curtain backdrop with a toggleable ambient golden-mote canvas (`prefers-reduced-motion` aware), diamond lock seal, `Reveal Status` view, and four sealed status tiles (`Theme`, `Events`, `Schedule`, `Registrations`).
- **Pre-launch pages & API:** Includes custom SVG favicon, `/privacy`, `/terms`, `/404.html`, `/api/status`, and `/api/health`. Direct visits to locked festival routes (`/events`, `/team`, `/gallery`, `/leaderboard`, `/sign-up`, etc.) open the teaser page with the corresponding notice.
- **Deployment setup:** Runs locally via `server.js` (Node.js built-in `http`) and deploys to Vercel via `vercel.json` and serverless functions under `api/`.

## Run Locally

```powershell
npm start
```

Open `http://127.0.0.1:3000`.

For live reloads while editing:

```powershell
npm run dev
```

For syntax checks:

```powershell
npm run check
```

To use a different port or bind address:

```powershell
$env:PORT=4000; $env:HOST="0.0.0.0"; npm start
```

## Benchmarks

Measured locally on Node.js `v24.16.0` (Windows) with zero external npm dependencies:

| Metric | Measured Value |
| --- | --- |
| Total `public/` bundle size | 1,083,837 bytes (1.03 MiB) |
| `public/index.html` | 15,519 bytes |
| `public/css/styles.css` | 27,601 bytes |
| `public/js/app.js` | 13,732 bytes |
| `public/assets/logo/` (3 PNG logos) | 727,319 bytes |
| `public/assets/fonts/YatraOne-Regular.ttf` | 276,324 bytes |
| `GET /` (local loopback) | 200 in 96.27 ms |
| `GET /privacy` | 200 in 29.88 ms |
| `GET /terms` | 200 in 28.88 ms |
| `GET /events` (locked route rewrite) | 200 in 36.44 ms |
| `GET /api/status` | 200 in 18.35 ms (856 bytes) |
| `GET /api/health` | 200 in 18.24 ms (16 bytes) |

Reproduce syntax and route checks with `npm run check` and `npm start` (no synthetic load test has been run).

## Live Links

- **GitHub:** https://github.com/tyranthOM/fronted
- **Vercel:** https://fronted-eight-delta.vercel.app
