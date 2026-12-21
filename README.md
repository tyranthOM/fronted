# Pratishtha 2026 Pre-Theme-Reveal UI (Frost Branch)

A minimal, spoiler-free pre-theme-reveal landing page for Pratishtha 2026 built with zero-dependency Node.js, HTML, CSS, and JavaScript. It loads by default in the Classic warm-parchment palette and switches smoothly into the **Frost** Arctic glacial daylight and ice geometry canvas mode (`/?theme=frost`).

## Overview

- **Classic & Frost theme switch:** `/` loads on warm-parchment Classic (`data-theme="parchment"`) with a crisp rectangular `FROST` toggle button next to the Leaderboard icon and `Sign Up`. Clicking `FROST` (or opening `/?theme=frost`) crossfades via opacity layers into Arctic daylight (`data-theme="frost"`), sets `?theme=frost`, updates `<meta name="theme-color">` to `#eef6fa`, and starts the procedural `<canvas>` (`public/js/frost.js`). Clicking `CLASSIC` transitions smoothly back and stops `requestAnimationFrame` completely.
- **Procedural Arctic ice canvas (`public/js/frost.js`):** Renders multi-depth drifting 6-fold hexagonal ice crystals and diamond dust, a subtle breathing 22-degree polar sundog ice halo with 4 cardinal parhelion glints behind the gold Pratishtha wordmark, and seeded faceted glacier ridges framing the bottom horizon. Clicking or tapping empty sky etches and blooms a procedural 6-branch fractal snowflake that rotates gently and sublimates over ~2.6s; horizontal drag shifts snow wind direction while preserving vertical scroll (`touch-action: pan-y`). Honors `prefers-reduced-motion: reduce`, pauses when the tab is hidden, and runs 0% `rAF` in Classic mode.
- **Navigation bar & drawer:** Displays the SAKEC and Student Council logos on the left (in crisp solid `#ffffff` square tiles in Frost mode), with the Leaderboard icon, `FROST`/`CLASSIC` toggle, rectangular `Sign Up` button (deep fjord `#0c2838` with `#a8d8eb` inset frame in Frost mode), and mobile drawer on the right. Closing the modal opened from the mobile drawer restores focus to the menu button.
- **Main hero, sections strip & footer:** Shows `SAKEC`, `2026`, the gold Pratishtha wordmark, `Theme Reveal Soon` in `Yatra One`, a one-line notice, and official Instagram, WhatsApp, and YouTube links. Directly beneath sits the `Yuva` / `Aurum` / `Olympus` / `Verve` strip (`#dcecf4` glacial surface in Frost, `#f8dfa9` in Classic), floating bottom quick nav (`Home`, `Team`, `Gallery`, `Events`), and deep fjord footer (`#0b2636` in Frost) with `Privacy Policy`, `Terms and Conditions`, and copyright notice.
- **Pre-launch pages & API:** Includes custom SVG favicon, `/privacy`, `/terms`, `/404.html`, `/api/status`, and `/api/health`. Direct visits to locked festival routes (`/sakec`, `/student-council`, `/events`, `/events/*`, `/team`, `/team/*`, `/gallery`, `/leaderboard`, `/department-leaderboard`, `/sign-up`, `/signup`, `/login`, `/dashboard`, `/announcements`, `/partners`, `/contact`) open the page with the corresponding `Theme Reveal Soon` dialog.
- **Deployment setup:** Runs locally via `server.js` (Node.js built-in `http`) and deploys to Vercel via `vercel.json` and serverless functions under `api/`.

## Run Locally

```powershell
npm start
```

Open `http://127.0.0.1:3000` (Classic) or `http://127.0.0.1:3000/?theme=frost` (Frost).

For live reloads while editing:

```powershell
npm run dev
```

For syntax checks:

```powershell
npm run check
```

## Measured Asset Sizes

Exact file sizes in `public/`:

| File / Directory | Measured Value |
| --- | --- |
| Total `public/` bundle size | 1,097,106 bytes (1.05 MiB) |
| `public/index.html` | 9,571 bytes |
| `public/css/styles.css` | 26,689 bytes |
| `public/js/frost.js` | 27,051 bytes |
| `public/js/app.js` | 8,735 bytes |
| `public/privacy.html` | 7,783 bytes |
| `public/terms.html` | 7,682 bytes |
| `public/404.html` | 944 bytes |
| `public/assets/favicon.svg` | 570 bytes |
| `public/assets/fonts/YatraOne-Regular.ttf` | 276,324 bytes |
| `public/assets/fonts/OFL.txt` | 4,438 bytes |
| `public/assets/logo/` (3 PNG logos) | 727,319 bytes |

No synthetic load test has been run.

## Links

- **GitHub Repository:** https://github.com/tyranthOM/fronted
- **Branch:** https://github.com/tyranthOM/fronted/tree/frost
