# Chispa Agent

Chispa Agent shows an AI agent as a friendly entity that does work. "Chispa" is Spanish for "spark": each agent on the
screen is a chispa. A team of agents is a constellation.
A person with no technical knowledge can watch a short video and understand three things:

1. An AI agent does the work.
2. What the agent does at this moment.
3. How far the agent is from the goal.

With a team of agents, the viewer also sees who gives work to whom.

Chispa Agent does not show a terminal, code, file names, or commands.

![The avatar states of the abstract skin](mockups/screens/states-sheet.png)

![A constellation of agents](mockups/screens/team-wide.png)

## Status

Build cycle 1 (M0) is done: `npm install && npm start`, then open http://127.0.0.1:4173 to replay a sample session. See [CYCLE_REPORT.md](CYCLE_REPORT.md).

| Item | Location |
|---|---|
| Requirements | [docs/REQUIREMENTS.md](docs/REQUIREMENTS.md) |
| Look and motion rules | [docs/DESIGN.md](docs/DESIGN.md) |
| Interactive mockup | [mockups/index.html](mockups/index.html) |
| Still pictures | [mockups/screens/](mockups/screens/) |
| Concept art for later skins | [mockups/concepts/](mockups/concepts/) |
| Sample sessions (safe event format) | [one agent](samples/birthday-site.jsonl), [a team of agents](samples/party-team.jsonl) |

## See the mockup

Open `mockups/index.html` in a browser. No install and no server are necessary.

- Select one agent or a constellation. Then select a state, an object, a caption level, and a screen shape.
- In the constellation, select a chispa to put it in focus.
- Select **Play the sample session** to see a full session.
- Select **Record view** to show only the screen. Then record with the phone or with OBS.
- Add a name to the address to get a still picture, for example `index.html#acts-write-rec`, `index.html#success-wide-rec`, or `index.html#team-rec`.

![Horizontal layout](mockups/screens/wide-acts-browse.png)

## Concept art for later skins

The abstract skin is first. A toy skin and a humanoid skin can come later (CUS-4). These pictures are AI-generated
concept art. They are references only, not product assets.

![Concept art: abstract, toy, and humanoid skins](mockups/concepts/contact-sheet.jpg)

## How it works

```
Agent program  ->  Collector on the PC (adapters, gate, story engine)  ->  Renderer in a phone or PC browser
```

Raw events stay on the PC. The gate makes new safe events from an allowlist. Only safe events go to the renderer.
The full design is in the requirements.

## Milestones

| Step | Result |
|---|---|
| M0 | A video from sample data: safe event format, renderer with the abstract skin, replay |
| M1 | A live view of a real Claude Code session |
| M2 | QR pairing and the first video recorded with a phone |
| M3 | Constellation view: a video of a team of agents |
| M4 | The train of thought shows (`narrate` MCP tool) |
| M5 | Codex adapter, the HTTP endpoint, and sessions joined into one constellation |
| M6 | Proxy for local models |
| M7 | MP4 export and highlight cut |
| M8 | More adapters and more skins |

## Licence

- Code: [Apache License 2.0](LICENSE).
- Skins, mockup pictures, and other art: [CC BY 4.0](LICENSE-ASSETS.md).

Copyright 2026 MindGap Technologies LLC. The licences give no right to the name "Chispa Agent".
