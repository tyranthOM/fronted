# Pratishtha 2026 Pre-Theme-Reveal UI (Roar Branch)

A minimal, spoiler-free pre-theme-reveal landing page for Pratishtha 2026 with a smooth Classic to Roar theme switch, responsive twin roaring tiger artwork, and a subtle marigold-ember canvas effect. Built with zero-dependency Node.js, HTML, CSS, and JavaScript.

## Overview

- **Classic and Roar switch:** Loads on the warm-parchment Classic pre-theme (`data-theme="parchment"`). Clicking `ROAR` in the top navbar (or opening `/?theme=roar`) cross-fades via CSS `::before` opacity layers into the emerald-obsidian `#051311` Roar stage (`data-theme="roar"`), switches the button to `CLASSIC`, updates `<meta name="theme-color">`, and makes the navbar transparent over the artwork. Clicking `CLASSIC` transitions smoothly back and stops the canvas loop (0% rAF in Classic mode).
- **Navigation bar and drawer:** Displays the SAKEC and Student Council crests on the left (on crisp solid `#ffffff` square badges in Roar mode, with zero glow), plus the `ROAR`/`CLASSIC` switch, Leaderboard icon, `Sign Up` button, and mobile menu drawer on the right. The gold Pratishtha wordmark sits in the hero centerpiece, never inside `<nav>`.
- **Roar stage artwork and canvas:** Uses `<picture>` to serve `roar-mobile.jpg` for `(max-aspect-ratio: 4/5)` and `roar-desktop.jpg` on wider viewports (`object-fit: cover; object-position: center bottom;`), keeping centerpiece copy centered inside the tigers' negative space on desktop and lifted into the upper dark sky on mobile portrait. `public/js/roar.js` adds calm drifting golden marigold embers in Roar mode only, pauses when the tab is hidden, honors `prefers-reduced-motion: reduce`, and emits a small burst of warm sparks when clicking empty sky.
- **Festival sections strip and quick nav:** Includes a hairline-divided `Yuva`, `Aurum`, `Olympus`, and `Verve` strip below the hero, a floating bottom quick nav (`Home`, `Team`, `Gallery`, `Events`), and a clean footer (`Pratishtha`, `Privacy Policy`, `Terms and Conditions`, copyright). Clicking locked navigation items or section tiles opens the `Theme Reveal Soon` dialog and restores focus cleanly (including back to the mobile menu button when opened from the drawer).
- **Pre-launch pages and API:** Includes custom SVG favicon, `/privacy`, `/terms`, `/404.html`, `/api/status`, and `/api/health`. Direct visits to locked routes (`/sakec`, `/student-council`, `/events`, `/events/*`, `/team`, `/team/*`, `/gallery`, `/gallery/*`, `/leaderboard`, `/department-leaderboard`, `/sign-up`, `/signup`, `/login`, `/dashboard`, `/announcements`, `/partners`, `/contact`) serve the landing page with the matching `Theme Reveal Soon` modal in both `server.js` and `vercel.json`.

## Run Locally

```powershell
npm start
```

Open `http://127.0.0.1:3000` (or `http://127.0.0.1:3000/?theme=roar` to open directly in Roar mode).

For live reloads while editing:

```powershell
npm run dev
```

For syntax checks:

```powershell
npm run check
```

## Asset Sizes

Measured on-disk sizes in `public/` (branch `roar`, 15 files):

| Path | Measured Size |
| --- | --- |
| Total `public/` directory | 1,787,674 bytes (1.70 MiB) |
| `public/index.html` | 10,307 bytes |
| `public/css/styles.css` | 24,723 bytes |
| `public/js/app.js` | 7,939 bytes |
| `public/js/roar.js` | 9,214 bytes |
| `public/privacy.html` | 7,621 bytes |
| `public/terms.html` | 7,520 bytes |
| `public/404.html` | 921 bytes |
| `public/assets/favicon.svg` | 570 bytes |
| `public/assets/fonts/OFL.txt` | 4,438 bytes |
| `public/assets/fonts/YatraOne-Regular.ttf` | 276,324 bytes |
| `public/assets/logo/` (3 PNG crests) | 727,319 bytes |
| `public/assets/roar/roar-desktop.jpg` | 409,544 bytes |
| `public/assets/roar/roar-mobile.jpg` | 301,234 bytes |

No synthetic load test has been run.

## Links

- **GitHub:** https://github.com/tyranthOM/fronted
- **Branch:** `roar`
