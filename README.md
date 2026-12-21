# Pratishtha 2026 Pre-Theme-Reveal UI

A minimal, spoiler-free pre-theme-reveal landing page for Pratishtha 2026 built with zero-dependency Node.js, HTML, CSS, and JavaScript. It keeps the parchment, maroon, bronze, and gold palette and navigation bar layout while hiding all theme details until the announcement.

## Overview

- **Navigation bar & drawer:** Displays the SAKEC and Student Council logos on the left, with a unified 8-UI glide switcher (`< | Classic v | >` dropdown, prev/next steppers, and `[` / `]` keyboard shortcuts), Leaderboard icon, Sign Up button, and mobile menu drawer on the right. The Pratishtha wordmark is placed in the main body. Clicking any navigation item, quick-nav button (`Home`, `Team`, `Gallery`, `Events`), or category row (`Yuva`, `Aurum`, `Olympus`, `Verve`) opens a `Theme Reveal Soon` dialog.
- **Classic + 4 interactive extensions:** Opens on warm parchment (`data-theme="parchment"`) with direct links below the social channels (`Space`, `Jungle`, `Origami`, `Spotify`, `Pratishtha`, `Reveal`, `Heritage`), plus the top-bar dropdown and `<` / `>` steppers to switch back to `Classic` or glide between themes from anywhere.
  - **`Space` (`/?theme=space`):** Pitch-black (`#000000`) 3D spiral galaxy in cool ice-blue, cyan, silver, and white with crisp optical-glint white/R/G/B stars, hairline ice-blue orbital rings with outer degree ticks, subtle corner registration ticks, shooting stars, and transparent navbar with solid white logo badges. Drag to orbit 360 degrees and tilt with damped inertia; click to launch a shooting star; double-click or press `R` to reset; use `Arrow` keys to steer; hold `Ctrl`/`Alt` + wheel to zoom.
  - **`Jungle` (`/?theme=jungle`):** Photorealistic old-growth dawn rainforest stage using responsive progressive desktop and portrait mobile photography with depth-parallax motion, drifting layered morning mist, soft crepuscular light shafts, sunlit moisture motes, sparse natural fireflies, click-to-rustle dew ripple with tumbling leaves, and transparent navbar with solid white logo badges.
  - **`Origami` (`/origami`, or `/?theme=origami`):** Handcrafted paper-cut hill theatre with an interactive red paper crane that unfolds into a 3D note with fold-a-plane and fold-a-boat animations, animated sailing boat, swallow flock, paper butterflies, water splash ripples, scenery cycle (`Auto cycle`, `Sunrise`, `Daylight`, `Rain`, `Sunset`), pause button, and matching `Origami` theme switcher panel linking back to every theme. Reuses the shared festival logos and font.
  - **`Spotify` (`/?theme=spotify`):** Authentic dark 3-pane Spotify Desktop layout (`#000000` outer gutters, `#121212` elevated panels, `#1db954` emerald accent, zero purple/violet or pill radii): collapsed left icon rail, center home feed with featured banner + live EQ spectrum + filter chips + 2x3 quick-access grid, right Now Playing cover & spoiler-free `Teaser note` card, top Home/Search bar, and full-width bottom transport bar with shuffle, repeat, scrubbable timeline, mute, and live Web Audio volume slider.
  - **Standalone pages (`/pratishtha`, `/reveal`, `/heritage`):** Direct links in the theme dropdown and Classic strip open the three self-contained HTML builds (`pratishtha.html`, `reveal.html`, `heritage.html`) with a scoped inline-capable CSP while `/` and `/origami` remain on the strict `'self'` CSP. Each page loads `/js/ui-glide.js` to render an isolated Shadow DOM `< | [UI] v | >` glide dock with all 8 routes and smooth fade transitions (honoring `prefers-reduced-motion: reduce`).
  - All main-stage canvas loops stop completely when inactive (`0%` rAF in Classic mode), and all themes honor `prefers-reduced-motion: reduce`.
- **Pre-launch pages & API:** Includes custom SVG favicon, `/privacy`, `/terms`, `/404.html`, `/api/status`, and `/api/health`. Direct visits to locked festival routes (`/sakec`, `/student-council`, `/events`, `/team`, `/gallery`, `/leaderboard`, `/sign-up`, `/announcements`, `/partners`, `/contact`, etc.) open the teaser page with the matching `Theme Reveal Soon` notice.
- **Deployment setup:** Runs locally via `server.js` (Node.js built-in `http`) and deploys to Vercel via `vercel.json` and serverless functions under `api/`.

## Run Locally

```powershell
npm start
```

Open `http://127.0.0.1:3000` (or `/?theme=space`, `/?theme=jungle`, `/origami`, `/?theme=spotify`).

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
| Total `public/` bundle size | 29,133,945 bytes (27.78 MiB) |
| `public/index.html` | 31,417 bytes |
| `public/css/styles.css` | 57,786 bytes |
| `public/css/ui-glide.css` | 6,015 bytes |
| `public/js/app.js` | 12,191 bytes |
| `public/js/ui-glide.js` | 13,978 bytes |
| `public/js/galaxy.js` | 31,829 bytes |
| `public/js/jungle.js` | 18,598 bytes |
| `public/js/spotify.js` | 21,582 bytes |
| `public/origami/` (HTML, CSS, 4 JS, 3 WebP) | 979,791 bytes |
| `public/pratishtha.html` | 3,667,441 bytes |
| `public/reveal.html` | 9,741,681 bytes |
| `public/heritage.html` | 13,080,377 bytes |
| `public/assets/jungle/jungle-desktop.jpg` | 211,409 bytes |
| `public/assets/jungle/jungle-mobile.jpg` | 233,344 bytes |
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
