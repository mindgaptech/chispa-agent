# Cycle 1 (M0) — 2026-12-02

## Done
- **Project setup** (coder, ac37fb4): TypeScript, esbuild, vitest. `npm start` builds and serves on 127.0.0.1:4173
  and plays `samples/birthday-site.jsonl`. Evidence: build passes, 145 unit tests pass (11 files).
- **Safe event format** (ac37fb4): `src/core/events.ts` builds a new object field by field from the section 6
  allowlist. It rejects unknown fields and wrong field combinations. Evidence: test/events.test.ts.
- **Samples** (ac37fb4): the two samples are kept, with only `"count":{"steps":5}` added to their first plan act.
  New `samples/long-session.jsonl` (2 h, deterministic generator `scripts/make-long-sample.ts`).
- **Story engine** (ac37fb4): a state, parent, and object for each agent, a focus hold, one caption, and progress.
  Evidence: test/engine.test.ts checks the state and parent of all 6 agents of `party-team.jsonl` at several times.
- **Spec** (designer, bdc0fad): `docs/specs/m0-renderer.md`.
- **Renderer + abstract skin** (ui-builder, dfa9ab1): `skins/abstract/` holds 8 state SVGs, 12 object SVGs,
  skin.json and skin.css. Vertical and wide layouts, caption levels 0/1/2, goal and "Step N of M", +N helpers count,
  1x/4x/16x/Fit N controls, record view, preview mode. Fonts are local OFL woff2 files; `docs/ASSETS.md` lists each asset.
- **Replay**: idle gaps over 8 s are shortened to 3 s. Fit 60 on the 2 h sample played in 60.01 s and 60.04 s
  (QA, browser wall clock).
- **QA** (qa, daae844): build and tests PASS. All 8 states, 10 actions, team rule, levels 0/2, and 3 wide states match
  the mockup. Max 1 caption. Caption height is 0.046 of the screen height (said text 0.041, wide 0.074). No file name or
  command on the stage. All requests go to 127.0.0.1, zero failed. `party-team` plays with zero console errors.
  Full report: `qa/c1-report.md`.
- Leak test: not required (no gate or store in this cycle).

## Screenshots
- `qa/screenshots/c1/v-state-<state>.png` (8 states), `v-act-<action>.png` (10 actions), at 1080 x 1920
- `qa/screenshots/c1/w-act-browse.png`, `w-state-waits.png`, `w-state-done.png` at 1920 x 1080
- `qa/screenshots/c1/v-team-helper.png`, `v-level0-write.png`, `v-level2-write.png`, `v-live-birthday.png`,
  `v-live-team.png`, greyscale checks `g-*.png`

## Rejected/Retried
- No retries.
- Manager fix: two engine captions now use the mockup wording ("That did not work. Tries again.",
  "The work is done"). Before the fix, the live replay and the previews showed different words.
- Manager fix: QA found a favicon 404 console error. An empty favicon link fixes it; a browser re-check shows 0 errors.
- Manager fix: removed private absolute paths from the QA report and scripts before the commit.

## Blocked
- None.

## Next
- Notes for the director:
  - In greyscale, success and done are the weakest pair. Only the check disc and the caption differ. Consider a
    stronger shape difference when viewers test the skin.
  - The level-2 said text is at 4.1% of the screen height, just above the 4% minimum.
  - The goal comes from `chispa.config.json`, so `party-team` shows the birthday goal. Set a goal for each session in M1.
- Next milestone: M1 (Claude Code adapter, gate, label map, live view). This brings the leak test into the gates.
