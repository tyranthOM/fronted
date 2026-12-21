# Pratishtha 2026 Pre-Theme-Reveal UI

A minimal, spoiler-free pre-theme-reveal landing page for Pratishtha 2026 built with zero-dependency Node.js, HTML, CSS, and JavaScript. It keeps the parchment, maroon, bronze, and gold palette and navigation bar from `website-4` while hiding all theme details until the announcement.

## Overview

- **Navigation bar & drawer:** Displays the SAKEC and Student Council logos on the left, with the Leaderboard icon, Sign Up button, and mobile menu drawer on the right. The Pratishtha wordmark is placed in the main body. Clicking any navigation item or bottom quick-nav button (`Home`, `Team`, `Gallery`, `Events`) opens a `Theme Reveal Soon` dialog.
- **Main hero:** Warm parchment canvas with the gold Pratishtha wordmark, `Theme Reveal Soon` heading, a one-line notice, and links to official Instagram, WhatsApp, and YouTube channels.
- **Pre-launch pages & API:** Includes custom SVG favicon, `/privacy`, `/terms`, `/404.html`, `/api/status`, and `/api/health`. Direct visits to locked festival routes (`/events`, `/team`, `/gallery`, `/leaderboard`, `/sign-up`, etc.) open the page with the corresponding `Theme Reveal Soon` notice.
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

## Benchmarks

Measured asset sizes in `public/`:

| Metric | Measured Value |
| --- | --- |
| Total `public/` bundle size | 1,052,344 bytes (1.00 MiB) |
| `public/index.html` | 8,796 bytes |
| `public/css/styles.css` | 13,539 bytes |
| `public/js/app.js` | 5,497 bytes |
| `public/privacy.html` | 7,534 bytes |
| `public/terms.html` | 7,440 bytes |
| `public/404.html` | 895 bytes |
| `public/assets/logo/` (3 PNG logos) | 727,319 bytes |
| `public/assets/fonts/YatraOne-Regular.ttf` | 276,324 bytes |

No synthetic load test has been run.

## Live Links

- **GitHub:** https://github.com/tyranthOM/fronted
- **Vercel:** https://fronted-eight-delta.vercel.app
