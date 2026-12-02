// Placeholder. The ui-builder replaces this file.
import { createEngine } from "../core/engine";

const engine = createEngine({ goal: "", captionLevel: 1, agents: {} });
const el = document.getElementById("msg");
if (el) el.textContent = `Chispa Agent (agents: ${Object.keys(engine.snapshot(0).agents).length})`;
