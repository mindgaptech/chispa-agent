/** The control bar (spec 9.1). Creator only: never made in the record view. Browser only. */
import type { CaptionLevel } from "../core/config";
import type { LayoutChoice } from "./params";

export type SpeedChoice = { kind: "speed"; speed: 1 | 4 | 16 } | { kind: "fit" };

export interface ControlHandlers {
  playPause(): void;
  restart(): void;
  speed(s: 1 | 4 | 16): void;
  fit(seconds: number): void;
  fitSeconds(seconds: number): void;
  layout(l: LayoutChoice): void;
  level(l: CaptionLevel): void;
  record(): void;
}

export interface ControlState {
  playLabel: string;
  speed: SpeedChoice;
  fitSeconds: number;
  layout: LayoutChoice;
  level: CaptionLevel;
  time: string;
  notes: readonly string[];
}

export const HIDE_AFTER_MS = 3000;

const mk = <K extends keyof HTMLElementTagNameMap>(tag: K, cls?: string, text?: string): HTMLElementTagNameMap[K] => {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text !== undefined) e.textContent = text;
  return e;
};

export class Controls {
  readonly root = mk("div", "bar");
  private readonly playBtn = mk("button", undefined, "Pause");
  private readonly status = mk("div", "status");
  private readonly timeEl = mk("span");
  private readonly notesEl = mk("span");
  private readonly chips = new Map<string, HTMLButtonElement>();
  private readonly fitInput = mk("input");
  private hideTimer = 0;
  private readonly onActivity = () => this.reveal();

  constructor(private readonly h: ControlHandlers, private readonly previewOnly: boolean, init: ControlState) {
    const root = this.root;
    root.setAttribute("role", "toolbar");
    root.setAttribute("aria-label", "Replay controls");
    const row = mk("div", "row");

    const chip = (id: string, text: string, on: () => void, parent: HTMLElement): void => {
      const b = mk("button", undefined, text);
      b.type = "button";
      b.addEventListener("click", on);
      this.chips.set(id, b);
      parent.append(b);
    };
    const group = (): HTMLElement => {
      const g = mk("div", "group");
      row.append(g);
      return g;
    };

    if (!previewOnly) {
      const g1 = group();
      this.playBtn.type = "button";
      this.playBtn.addEventListener("click", () => h.playPause());
      const restart = mk("button", undefined, "Restart");
      restart.type = "button";
      restart.addEventListener("click", () => h.restart());
      g1.append(this.playBtn, restart);

      const g2 = group();
      chip("speed:1", "1x", () => h.speed(1), g2);
      chip("speed:4", "4x", () => h.speed(4), g2);
      chip("speed:16", "16x", () => h.speed(16), g2);
      chip("fit", "Fit", () => h.fit(Number(this.fitInput.value) || 60), g2);
      this.fitInput.type = "number";
      this.fitInput.min = "10";
      this.fitInput.max = "3600";
      this.fitInput.step = "1";
      this.fitInput.setAttribute("aria-label", "Fit to this many seconds");
      this.fitInput.addEventListener("change", () => {
        const n = Math.round(Number(this.fitInput.value));
        const ok = Number.isFinite(n) ? Math.min(3600, Math.max(10, n)) : 60;
        this.fitInput.value = String(ok);
        h.fitSeconds(ok);
      });
      g2.append(this.fitInput, mk("span", undefined, "s"));
    }

    const g3 = group();
    chip("layout:vertical", "Phone", () => h.layout("vertical"), g3);
    chip("layout:wide", "Wide", () => h.layout("wide"), g3);
    chip("layout:auto", "Auto", () => h.layout("auto"), g3);

    const g4 = group();
    chip("level:0", "No text", () => h.level(0), g4);
    chip("level:1", "Short", () => h.level(1), g4);
    chip("level:2", "Words", () => h.level(2), g4);

    const g5 = group();
    const rec = mk("button", undefined, "Record view");
    rec.type = "button";
    rec.addEventListener("click", () => h.record());
    g5.append(rec);

    this.status.append(this.timeEl, this.notesEl);
    root.append(row, this.status);
    this.set(init);

    document.addEventListener("pointermove", this.onActivity);
    document.addEventListener("pointerdown", this.onActivity);
    document.addEventListener("keydown", this.onActivity);
    this.reveal();
  }

  mount(parent: HTMLElement): void { parent.append(this.root); }

  set(s: ControlState): void {
    this.playBtn.textContent = s.playLabel;
    this.fitInput.value = String(s.fitSeconds);
    this.mark("speed:1", s.speed.kind === "speed" && s.speed.speed === 1);
    this.mark("speed:4", s.speed.kind === "speed" && s.speed.speed === 4);
    this.mark("speed:16", s.speed.kind === "speed" && s.speed.speed === 16);
    this.mark("fit", s.speed.kind === "fit");
    for (const l of ["vertical", "wide", "auto"]) this.mark(`layout:${l}`, s.layout === l);
    for (const l of [0, 1, 2]) this.mark(`level:${l}`, s.level === l);
    this.setTime(s.time);
    this.setNotes(s.notes);
  }

  setPlayLabel(t: string): void { if (this.playBtn.textContent !== t) this.playBtn.textContent = t; }
  setTime(t: string): void { if (this.timeEl.textContent !== t) this.timeEl.textContent = t; this.timeEl.hidden = t === "" || this.previewOnly; }
  setNotes(notes: readonly string[]): void {
    this.notesEl.replaceChildren(...notes.map((n) => mk("span", undefined, n)));
  }

  private mark(id: string, on: boolean): void {
    this.chips.get(id)?.setAttribute("aria-pressed", String(on));
  }

  /** Show the bar; hide it again after 3 s with no pointer move, tap or key. */
  reveal(): void {
    this.root.classList.remove("hidden");
    window.clearTimeout(this.hideTimer);
    this.hideTimer = window.setTimeout(() => this.maybeHide(), HIDE_AFTER_MS);
  }

  private maybeHide(): void {
    // Keep the bar while the pointer rests on it.
    if (this.root.matches(":hover")) {
      this.hideTimer = window.setTimeout(() => this.maybeHide(), HIDE_AFTER_MS);
      return;
    }
    this.root.classList.add("hidden");
  }

  destroy(): void {
    window.clearTimeout(this.hideTimer);
    document.removeEventListener("pointermove", this.onActivity);
    document.removeEventListener("pointerdown", this.onActivity);
    document.removeEventListener("keydown", this.onActivity);
    this.root.remove();
  }
}
