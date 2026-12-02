# QA report, cycle 1 (M0)

Verdict: PASS with 1 minor FAIL (favicon 404 console error). No blocking defect.

| # | Check | Result |
|---|---|---|
| 1 | `npm run build` (typecheck + bundle) | PASS |
| 1 | `npm test` | PASS (11 files, 145 tests) |
| 2 | 8 states at 1080x1920 match DESIGN.md table and mockups/screens | PASS |
| 3 | 10 actions at 1080x1920 (object, label, caption) match mockup | PASS |
| 4 | Team rule (helpers=2, focus=helper): "+2 helpers" stars, "Writer" by-line over caption "Writes" | PASS |
| 5 | Caption level 0 (caption and label hidden, area kept) and level 2 (said text) | PASS |
| 6 | 1920x1080: browse, waits, done (avatar left, caption right) | PASS |
| 7 | Live replay frames show the control bar (birthday, party-team) | PASS |
| 8 | One caption max: 1 `.caption` element, at most 1 visible text on all 24 preview pages | PASS |
| 9 | Caption font size / stage height >= 0.04 | PASS (see numbers) |
| 10 | No file name, path, command, code in stage text (regex scan, all 24 pages) | PASS (0 matches) |
| 11 | States differ without colour (g-*.png) | PASS, with note |
| 12 | Network: only http://127.0.0.1:4173, 0 failed requests on `/`, party-team, long-session | PASS |
| 13 | Zero console errors | FAIL (minor): `/favicon.ico` 404 |
| 14 | Fit 60 s on long-session | PASS: 60.01 s and 60.04 s (limit 58 to 62) |
| 15 | 16x on birthday-site | PASS: durationMs 4593.75 = 73500/16; wall 4.60 s |
| 16 | Fonts local and loaded | PASS |
| 17 | Leak test | NOT REQUIRED (no gate or store change this cycle) |
| 18 | Agent safety test | NOT REQUIRED (no hook or adapter change) |

## Measured numbers
- Vertical: stage height 1920 px. Caption font 88.3 px = 0.046 (template). Said text (speaks, level 2) 78.7 px = 0.041 (margin only 0.001).
- Wide: stage height 1080 px, caption 79.9 px = 0.074.
- Fonts (document.fonts, status loaded): Bricolage Grotesque and Figtree, from /fonts/*.woff2 on 127.0.0.1:4173.
- Requests per page: 29, all same origin. party-team: zero console errors.

## Notes
- Success vs done in greyscale (g-success.png vs g-done.png): same face, rays, glow. Only the check disc (and caption) differs. This follows spec 6.4, so PASS, but it is the weakest pair. Setback, idle, thinks, speaks, waits differ clearly by face, pose, rings or object.
- The control bar (creator only) overlaps the "chispa agent" brand in v-live-*.png. Not in record view. Informational.
- The bar hides after 3 s (spec 9.1); the script moves the mouse before the live shots.
- Screenshots use `motion=0`, so only still poses were judged, not animation.

## FAIL details and reproduction
FAIL 13, favicon 404 (first load):
```
cd chispa-agent  # the repo root && npm start &
export PW_DIR=<playwright node_modules folder> CHROME=$HOME/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome
node qa/scripts/c1-live.mjs | grep favicon
curl -s -o /dev/null -w "%{http_code}\n" http://127.0.0.1:4173/favicon.ico   # 404
```
Suggested fix: add `<link rel="icon" href="data:,">` to the page, or serve a local icon.

## Screenshots (qa/screenshots/c1/)
- v-state-{idle,thinks,acts,speaks,waits,success,setback,done}.png
- v-act-{read,look,browse,write,run,check,delegate,plan,ask_human,tool}.png
- v-team-helper.png, v-level0-write.png, v-level2-write.png
- w-act-browse.png, w-state-waits.png, w-state-done.png
- v-live-birthday.png, v-live-team.png
- g-{idle,thinks,speaks,waits,success,setback,done}.png (greyscale)

## Reproduce everything
```
cd chispa-agent  # the repo root
npm run build && npm test
npm start &        # 127.0.0.1:4173
export PW_DIR=<playwright node_modules folder> CHROME=$HOME/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome
node qa/scripts/c1-shots.mjs   # screenshots and DOM measures
node qa/scripts/c1-live.mjs    # live frames, network, fonts, fit 60, 16x
```
