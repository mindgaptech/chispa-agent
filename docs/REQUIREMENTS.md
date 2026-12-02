# Chispa Agent: Build Requirements

| Item | Value |
|---|---|
| Status | Draft 2 (adds the constellation of agents, the name Chispa Agent, and the licence) |
| Date | 2026-12-02 |
| Project name | Chispa Agent ("chispa" is Spanish for "spark"). Each agent on the screen is a chispa. |
| Source | Blog post "The idea" and the research of 2026-11-29 and 2026-12-02 |

## 1. Purpose

The product shows an AI agent as a friendly entity that does work. A team of agents shows as a constellation: one chispa for each agent. A person with no technical knowledge can watch a short video and understand three things:

1. An AI agent does the work.
2. What the agent does at this moment.
3. How far the agent is from the goal.

The product does not show a terminal, code, file names, or commands.

## 2. Users

| User | Need |
|---|---|
| Creator | Operates an agent and wants a video for Instagram, TikTok, or YouTube. Wants to connect quickly and record from a phone. |
| Viewer | Watches the video. Has no knowledge of agent tools. Must not need an explanation. |

## 3. Goals and non-goals

### 3.1 Goals

- G1. Easy to see and easy to record.
- G2. Works with each major agent program and with local models.
- G3. The viewer can follow the train of thought of the agent.
- G4. Tool use shows as plain actions, not as technical data.
- G5. The creator connects and records from a phone.
- G6. The creator can change the look.
- G7. The viewer can follow a team of agents: who gives work to whom, and which agent does what.

### 3.2 Non-goals

- No control of the agent. The product only shows the agent.
- No office simulation. The constellation shows who does what. It has no desks, rooms, or characters that walk.
- No developer dashboard (cost, tokens, diffs, traces).
- No hosted service in version 1.

## 4. Decisions on the three open questions

### 4.1 How to get the data: hooks, MCP, or skills?

Use all three, each for a different function.

| Method | Function | Reason |
|---|---|---|
| Hooks and session logs | Primary source of activity | The agent does not have to cooperate. No change to the prompt. |
| MCP server with a `narrate` tool | Source of the train of thought | The agent writes one public sentence. Works in each agent program that supports MCP. |
| Skill or instruction file | Tells the agent when to call `narrate` | Small, optional, easy to remove. |
| OpenAI-compatible proxy | Source for local models and custom agents | Reads tool calls from the request and the response. No hook is necessary. |

### 4.2 Which form: humanoid, toy, or abstract?

Give the option. Make the abstract form first.

- An abstract form (a core with light and motion) is the fastest to build and has no uncanny effect.
- The avatar is a skin on a fixed set of states (see section 8). Thus a toy skin or a humanoid skin can come later with no change to the engine.

### 4.3 Phone, PC, or both?

Both, with different functions.

- The PC operates the agent and the collector.
- The renderer is a web page. It operates in a phone browser and in a PC browser.
- The phone is the primary screen to view and to record. The vertical layout (9:16) is the first layout.

## 5. Architecture

```
Agent program            PC (private)                          Phone or PC browser
+----------------+      +-------------------------------+      +------------------+
| Claude Code    |----->| Adapters                      |      |                  |
| Codex          |      |   -> raw events               |      |                  |
| Other programs |      | Gate (allowlist)              |      |                  |
| Local model    |      |   -> safe events              |----->| Renderer         |
+----------------+      | Story engine                  |      |  avatar, actions,|
                        |   -> state, captions, beats   |      |  captions, goal  |
                        | Event store (for replay)      |      +------------------+
                        +-------------------------------+
```

Rule: raw events stay in the collector process. Only safe events go to the renderer.

## 6. Safe event format

Each safe event is one JSON object. The gate makes a new object. The gate does not copy an object and then remove fields.

| Field | Type | Values |
|---|---|---|
| `t` | number | Milliseconds from the start of the session |
| `agent` | string | Public role name, for example "Builder". The name is unique in a session. |
| `parent` | string | Public role name of the agent that started this agent. Only with `kind: start`. Optional. |
| `to` | string | Public role name of the helper. Only with `action: delegate`. Optional. |
| `kind` | string | `start`, `think`, `act`, `say`, `ask_human`, `milestone`, `verdict`, `end` |
| `action` | string | See section 7. Only with `kind: act`. |
| `label` | string | Public label from the label map. Optional. |
| `count` | object | Numbers only, for example `{"lines": 42}` |
| `result` | string | `ok`, `fail`, `none` |
| `text` | string | Only with `kind: say`. Maximum 140 characters. |

## 7. Plain-language action map

The gate changes each tool call into one action. The renderer shows the action as an object that the avatar uses.

| Raw tool call | Action | Caption template | Object |
|---|---|---|---|
| Read a file | `read` | "Reads a document" | Open book |
| Search in files | `look` | "Looks for something" | Magnifier |
| Web search or fetch | `browse` | "Looks on the internet" | Globe |
| Write or edit a file | `write` | "Writes" | Pencil |
| Run a command | `run` | "Runs a job" | Gears |
| Run tests | `check` | "Checks the work" | Checklist |
| Start a subagent | `delegate` | "Asks a helper" | Second small avatar |
| Plan or task update | `plan` | "Makes a plan" | Map |
| Permission request | `ask_human` | "Waits for a person" | Raised hand |
| Unknown tool | `tool` | "Uses a tool" | Toolbox |

## 8. Avatar states

Each skin must supply all states.

| State | Trigger |
|---|---|
| Idle | No event for 10 seconds |
| Thinks | Model generates, no tool call |
| Acts | An action is in progress (one variant for each action in section 7) |
| Speaks | A `say` event shows |
| Waits for a person | `ask_human` |
| Success | `milestone` or `verdict` with `ok` |
| Setback | `verdict` with `fail` |
| Done | `end` |

## 8a. Constellation (more than one agent)

When a session has more than one agent, the screen shows a constellation.

| Rule | Description |
|---|---|
| One chispa for each agent | The lead agent is the largest chispa, near the centre. Each helper is a smaller chispa around it. |
| Lines | A line joins each helper to the agent that started it (`parent`). |
| Light on a line | When an agent gives work to a helper, a light moves along the line to the helper. When the helper ends, a light moves back. |
| Focus | One agent is in focus at a time: the agent of the newest important event. The caption is for this agent and shows its name. The other chispas are dimmer and show only their object. |
| Limit | A maximum of 4 chispas show with detail. More agents show as small stars with a count, for example "+2 helpers". |
| Record of work | A helper that is done stays in the constellation with the "done" state. At the end, the picture shows the full constellation of the session. |

## 9. Requirements

Priority: M = must have in version 1. S = should have. L = later.

### 9.1 Capture

| ID | Requirement | Pri |
|---|---|---|
| CAP-1 | The collector must read Claude Code events from hooks and from session log files. | M |
| CAP-2 | The collector must read Codex events from session log files. | M |
| CAP-3 | The collector must supply an MCP server with one tool, `narrate(text)`. | M |
| CAP-4 | The collector must accept events on a local HTTP endpoint in the format of section 6. | M |
| CAP-5 | The collector must supply an OpenAI-compatible proxy for local models (Ollama, LM Studio, llama.cpp). | S |
| CAP-6 | The collector must supply adapters for Gemini CLI, Antigravity, Cursor, and opencode. First find which hooks or logs each program has. | S |
| CAP-7 | The collector must accept OpenTelemetry GenAI spans. | L |
| CAP-8 | A hook must not stop or delay the agent. A hook write must time out in 200 ms. | M |
| CAP-9 | One command must install the hooks. One command must remove them. | M |

### 9.2 Gate

| ID | Requirement | Pri |
|---|---|---|
| GATE-1 | The gate must use an allowlist. A field that is not in section 6 must not go out. | M |
| GATE-2 | The gate must not send paths, host names, commands, code, tool output, or model reasoning. | M |
| GATE-3 | The creator must be able to write a label map (pattern to public label). An item with no label gets a generic label. | M |
| GATE-4 | `say` text must go through a secret filter and a length limit. | M |
| GATE-5 | Live mode must have a delay that the creator can set (default 30 seconds) and a stop control. | S |
| GATE-6 | The creator must be able to see the raw event and the safe event side by side before a recording goes out. | S |

### 9.3 Train of thought

| ID | Requirement | Pri |
|---|---|---|
| NAR-1 | Level 0: icons and avatar states only. No text. | M |
| NAR-2 | Level 1: caption templates from section 7. This is the default. | M |
| NAR-3 | Level 2: sentences that the agent writes with `narrate`. | M |
| NAR-4 | Level 3: a local model writes captions from safe events only. | L |
| NAR-5 | The screen must show the goal in one sentence that the creator writes. | M |
| NAR-6 | The screen must show progress to the goal (steps done of steps total) when the agent has a plan or task list. | S |
| NAR-7 | The screen must show a maximum of one caption at a time. | M |

### 9.4 Renderer

| ID | Requirement | Pri |
|---|---|---|
| REN-1 | The renderer must be a web page with no install on the viewer device. | M |
| REN-2 | The renderer must have a vertical layout (1080 x 1920) and a horizontal layout (1920 x 1080). | M |
| REN-3 | Caption text must be a minimum of 4% of the screen height. | M |
| REN-4 | The renderer must show a maximum of 4 agents with detail. More agents show as a count (see section 8a). | M |
| REN-5 | The renderer must have a transparent background mode for OBS. | S |
| REN-6 | The renderer must operate at 60 frames per second on a mid-range phone. | S |
| REN-7 | Colour must not be the only signal for a state. | M |

### 9.5 Record and replay

| ID | Requirement | Pri |
|---|---|---|
| REC-1 | The collector must store the safe events of each session in a file. | M |
| REC-2 | The renderer must replay a stored session at 1x, 4x, 16x, and "fit to N seconds". | M |
| REC-3 | Version 1 records with the screen recorder of the phone or with OBS. | M |
| REC-4 | The product must export a session to an MP4 file with no screen recorder. | S |
| REC-5 | The product must make a highlight cut: start, each milestone, each setback, end. | S |
| REC-6 | Replay must compress idle time. | M |

### 9.6 Phone connection

| ID | Requirement | Pri |
|---|---|---|
| PHN-1 | The PC must show a QR code. The phone scans it and opens the renderer. | M |
| PHN-2 | The connection must use a one-time token. | M |
| PHN-3 | The server must listen only on localhost until the creator starts pairing. | M |
| PHN-4 | The renderer must connect again automatically after a network loss. | M |
| PHN-5 | A relay must let the phone connect when it is not on the same network. | L |

### 9.7 Customization

| ID | Requirement | Pri |
|---|---|---|
| CUS-1 | One config file must set the skin, the colours, the agent names, the goal text, and the caption level. | M |
| CUS-2 | A skin must be a folder with one asset for each state in section 8. | M |
| CUS-3 | The product must include one abstract skin. | M |
| CUS-4 | The product must include one toy skin and one humanoid skin. | L |
| CUS-5 | The creator must be able to change the caption templates and the language. | S |

### 9.8 Constellation

| ID | Requirement | Pri |
|---|---|---|
| CON-1 | Each safe event must have the public name of its agent. A `start` event of a helper must have the `parent`. | M |
| CON-2 | The story engine and the store must keep a separate state for each agent. | M |
| CON-3 | The renderer must show each agent as one chispa and join each helper to its parent with a line. | M |
| CON-4 | The caption must follow one agent in focus and show its name. The limit of one caption stays (NAR-7). | M |
| CON-5 | Delegation and the return of work must show as a light that moves along the line. | M |
| CON-6 | The Claude Code adapter must show subagents as helpers. First find which hook and log data identify a subagent. | M |
| CON-7 | The collector must be able to join more than one session into one constellation (for example an orchestrator and its workers in different programs). The creator writes a map from session to role name. | S |
| CON-8 | The end of a replay must show the full constellation of the session. | S |
| CON-9 | The creator must be able to keep the focus on one agent. | L |
| CON-10 | The constellation must show more than one level (a helper of a helper). | L |

### 9.9 Quality

| ID | Requirement | Pri |
|---|---|---|
| NFR-1 | The time from an event to the screen must be less than 1 second on a local network. | M |
| NFR-2 | The time from install to the first picture must be less than 5 minutes. | M |
| NFR-3 | The collector must have no network connection out of the local network in version 1. | M |
| NFR-4 | All assets must have a licence that permits free distribution. | M |

## 10. Suggested stack

This is a suggestion, not a requirement.

| Part | Choice | Reason |
|---|---|---|
| Collector | TypeScript on Node or Bun | Same language as the renderer. Most agent tools use it. |
| Transport | WebSocket, with Server-Sent Events as a fallback | Simple and works in each browser. |
| Renderer | Canvas or WebGL (PixiJS), or Rive for the avatar | Smooth motion on a phone. |
| Store | One JSONL file for each session | Easy to replay and to examine. |
| MP4 export | Headless browser and ffmpeg | No new render engine. |

## 11. Milestones

| Step | Content | Result |
|---|---|---|
| M0 | Safe event format (with `parent` and `to`), files of sample events, renderer with the abstract skin, replay, a state for each agent | A video from sample data. Tests the look before any integration. |
| M1 | Claude Code adapter, gate, label map, live view on the PC | A live view of a real session |
| M2 | QR pairing, vertical layout, record with the phone | The first video for social media |
| M3 | Constellation view: lines, light on a line, focus, count; Claude Code subagents as helpers | A video of a team of agents |
| M4 | `narrate` MCP tool and the skill | The train of thought shows |
| M5 | Codex adapter, the HTTP endpoint, and sessions joined into one constellation (CON-7) | Two agent programs in one picture |
| M6 | Proxy for local models | Local models |
| M7 | MP4 export and highlight cut | No screen recorder is necessary |
| M8 | More adapters and more skins | Wide support |

## 12. Acceptance tests

1. **Five-second test.** Show 5 seconds of video to a person who does not use agent tools. The person must say what the agent does.
2. **Leak test.** Put 20 fake secrets, paths, and host names into a session. Search the safe event file. The count of matches must be zero.
3. **Sixty-second test.** Replay a 2-hour session in 60 seconds. A viewer must be able to say the goal and the result.
4. **Phone test.** A new user must get the picture on a phone in less than 5 minutes.
5. **Agent safety test.** Stop the collector during a session. The agent must continue with no error.
6. **Constellation test.** Show 5 seconds of a session with one lead and three helpers to a person who does not use agent tools. The person must say how many agents work and what the agent in focus does.

## 13. Risks and open items

| Item | Note |
|---|---|
| `narrate` text is free text | It is the primary leak path. The secret filter, the delay, and the review before export decrease the risk. They do not remove it. |
| Log formats change | Session log formats are not documented. Keep each adapter small and test it against each new release. |
| Antigravity and Cursor data access | Not examined. Do this before CAP-6. |
| Avatar form | Test the abstract skin with real viewers before more skins are made. |
| Constellation on a phone | Four chispas, lines, and one caption are much content for a small screen. Test with real viewers. |
| Focus selection | Many events at the same time can make the focus jump. Set a minimum time for each focus. |
| Progress without a plan | Some sessions have no task list. Then the screen shows only the goal and the elapsed time. |
| Name | Chispa Agent (decision 2026-12-02). "Chispa" is also a dating app of Match Group and a package name on npm and PyPI. A web check found no product with the name "Chispa Agent". Search the USPTO records (classes 9 and 42) before the first release. |
| Licence | Decision 2026-12-02: Apache-2.0 for the code. CC BY 4.0 for the skins and the art. |
