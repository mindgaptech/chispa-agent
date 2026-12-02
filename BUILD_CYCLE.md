# Build Cycle 1 — M0: a video from sample data

Date: 2026-12-02. Source: `docs/REQUIREMENTS.md` section 11, step M0.

## Goal

Replay a file of sample events in the renderer with the abstract skin. The result is good enough to record a first
video. No integration with an agent program in this cycle.

## Scope

1. **Project setup:** TypeScript, build, unit tests, one command to start a local server for the renderer.
2. **Safe event format:** types and a validator for section 6, with `parent` and `to`. The validator rejects each field that is not in section 6.
3. **Sample events:** keep `samples/birthday-site.jsonl` and `samples/party-team.jsonl`. Add one long sample (2 hours of session time) for the replay tests.
4. **Story engine (minimum):** safe events in, avatar state + caption + progress out (sections 7 and 8). The engine keeps a
   separate state for each agent name and the parent of each agent (CON-1, CON-2).
5. **Renderer:** the abstract skin as a skin folder (CUS-2, CUS-3), built from `mockups/index.html` and `docs/DESIGN.md`.
   Vertical and horizontal layouts (REN-2). Caption levels 0, 1, and 2 (NAR-1 to NAR-3). Goal and progress (NAR-5, NAR-6).
   One caption maximum (NAR-7). REN-3, REN-4, REN-7.
6. **Replay:** 1x, 4x, 16x, and "fit to N seconds" (REC-2). Idle time is compressed (REC-6).
7. **Config file:** skin, colours, agent names, goal text, caption level (CUS-1).

## Not in scope

Adapters, hooks, the gate for raw events, the MCP server, QR pairing, MP4 export, more skins.
The constellation picture (lines, light, focus) is milestone M3. In this cycle, a session with more than one agent must
not cause an error: the renderer shows the lead agent and a count of the helpers.

## Acceptance criteria

- One command starts the renderer and plays `samples/birthday-site.jsonl`.
- Each of the eight states and each of the ten actions shows, and matches the mockup.
- "Fit to 60 seconds" plays the 2-hour sample in 60 seconds (within 2 seconds).
- Screenshots of each state at 1080 x 1920, and of three states at 1920 x 1080, in `qa/screenshots/c1/`.
- Fonts and assets are local files with a licence in `docs/ASSETS.md`. No network request at run time.
- `samples/party-team.jsonl` plays with no error. A unit test shows that the engine has a correct state and parent for each agent.
- Build and unit tests pass.
