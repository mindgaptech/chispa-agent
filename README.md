# Chispa

Chispa (Spanish for "spark") shows an AI agent as a friendly entity that does work.
A person with no technical knowledge can watch a short video and understand three things:

1. An AI agent does the work.
2. What the agent does at this moment.
3. How far the agent is from the goal.

Chispa does not show a terminal, code, file names, or commands.

![The avatar states of the abstract skin](mockups/screens/states-sheet.png)

## Status

Draft. The requirements and the mockups are complete. The build has not started.

| Item | Location |
|---|---|
| Requirements | [docs/REQUIREMENTS.md](docs/REQUIREMENTS.md) |
| Look and motion rules | [docs/DESIGN.md](docs/DESIGN.md) |
| Interactive mockup | [mockups/index.html](mockups/index.html) |
| Still pictures | [mockups/screens/](mockups/screens/) |
| Concept art for later skins | [mockups/concepts/](mockups/concepts/) |
| Sample session (safe event format) | [samples/birthday-site.jsonl](samples/birthday-site.jsonl) |

## See the mockup

Open `mockups/index.html` in a browser. No install and no server are necessary.

- Select a state, an object, a caption level, and a screen shape.
- Select **Play the sample session** to see a full session.
- Select **Record view** to show only the screen. Then record with the phone or with OBS.
- Add a name to the address to get a still picture, for example `index.html#acts-write-rec` or `index.html#success-wide-rec`.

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
| M3 | The train of thought shows (`narrate` MCP tool) |
| M4 | Codex adapter and the HTTP endpoint |
| M5 | Proxy for local models |
| M6 | MP4 export and highlight cut |
| M7 | More adapters and more skins |

## Licence

The licence is not decided. Until a licence file is in this repo, all rights are reserved by MindGap Technologies LLC.
