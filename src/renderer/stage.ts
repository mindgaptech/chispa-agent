/**
 * The stage: the recorded frame (spec sections 2 to 8). Browser only.
 * All text goes in as text (textContent). The only HTML that is inserted is the sanitised skin SVG.
 * The renderer knows the hooks of spec 5.4 and the keys of spec 5.2, and nothing else about a skin.
 */
import type { AvatarState } from "../core/engine";
import type { LoadedSkin } from "./skinLoader";
import { objectFor, resolveColours } from "./skinManifest";
import { withUid } from "./svg";
import { helperWord, type AvatarView, type CaptionView } from "./view";

export type Layout = "vertical" | "wide";
export type StepsView =
  | { kind: "none" }
  | { kind: "pips"; on: number; total: number; text: string }
  | { kind: "time"; text: string };

let uidCounter = 0;
const el = <K extends keyof HTMLElementTagNameMap>(tag: K, cls?: string): HTMLElementTagNameMap[K] => {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  return e;
};

export class Stage {
  readonly root: HTMLElement;
  private readonly screen = el("div", "screen");
  private readonly goalText = el("p", "goal-text");
  private readonly steps = el("div", "steps");
  private readonly pips = el("div", "pips");
  private readonly stepsN = el("span", "steps-n");
  private readonly who = el("div", "who");
  private readonly sky = el("div", "sky");
  private readonly more = el("div", "more");
  private readonly caption = el("p", "caption");

  private avatar!: HTMLElement;
  private layerHost!: HTMLElement;
  private prop!: HTMLElement;
  private obj!: HTMLElement;
  private tag!: HTMLElement;
  private nameEl!: HTMLElement;

  private motionReduced = false;
  private shownState: AvatarState | null = null;
  private objKey: string | null | undefined = undefined;
  private want: { key: string | null; label: string } = { key: null, label: "" };
  private shownLabel = "";
  private objTimer = 0;
  private labelTimer = 0;
  private capKey = "";
  private capWant: CaptionView | null = null;
  private capTimer = 0;
  private pipTotal = -1;
  private moreKey = "";
  private resizeObs: ResizeObserver | null = null;

  constructor(parent: HTMLElement, private readonly skin: LoadedSkin, colourOverride: Record<string, unknown>) {
    const root = el("div", `stage skin-${skin.manifest.name}`);
    this.root = root;
    root.setAttribute("role", "group");
    root.setAttribute("aria-label", "Chispa Agent");
    root.dataset.layout = "vertical";
    root.dataset.level = "1";
    root.dataset.mood = "idle";
    root.dataset.motion = "full";
    root.dataset.ready = "0";

    const colours = resolveColours(skin.manifest, colourOverride);
    for (const [k, v] of colours.tokens) root.style.setProperty(k, v);
    this.coloursIgnored = colours.ignored;
    this.tokens = colours.tokens;

    const goal = el("div", "goal");
    const stepsWrap = this.steps;
    stepsWrap.append(this.pips, this.stepsN);
    goal.append(this.goalText, stepsWrap);
    this.who.append(this.sky);
    this.sky.append(this.more);
    this.more.hidden = true;
    const brand = el("span", "brand");
    brand.textContent = "chispa agent";
    this.caption.append(el("span", "cap"));
    this.screen.append(goal, this.who, this.caption, brand);
    root.append(this.screen);
    parent.append(root);

    this.buildAvatar();
    this.steps.hidden = true;
    this.goalText.hidden = true;

    if (typeof ResizeObserver !== "undefined") {
      this.resizeObs = new ResizeObserver((entries) => {
        const h = entries[0]?.contentRect.height ?? 0;
        if (h > 0) root.style.setProperty("--who-h", `${h}px`);
      });
      this.resizeObs.observe(this.who);
    }
  }

  readonly coloursIgnored: boolean;
  /** Custom property name and value of each skin colour, with the config overrides. */
  readonly tokens: ReadonlyArray<readonly [string, string]>;

  /** The night colour after overrides, so the page behind the stage matches. */
  get night(): string | null {
    return this.root.style.getPropertyValue("--night") || null;
  }

  /** Colour tokens for the page chrome (the control bar). */
  get tokenStyle(): CSSStyleDeclaration { return this.root.style; }

  setLayout(l: Layout): void { this.root.dataset.layout = l; }
  setLevel(level: number): void { this.root.dataset.level = String(level); }
  setMotion(reduced: boolean): void {
    this.motionReduced = reduced;
    this.root.dataset.motion = reduced ? "reduced" : "full";
  }
  setReady(): void { this.root.dataset.ready = "1"; }

  /** Build a fresh avatar (first frame and restart: the skin plays its `arrive` motion). */
  buildAvatar(): void {
    window.clearTimeout(this.objTimer);
    window.clearTimeout(this.labelTimer);
    this.avatar?.remove();
    const a = el("div", "avatar");
    this.layerHost = a;
    this.prop = el("div", "prop");
    this.obj = el("div", "obj");
    this.tag = el("span", "tag");
    this.prop.append(this.obj, this.tag);
    this.nameEl = el("span", "name");
    a.append(this.prop, this.nameEl);
    this.sky.prepend(a);
    this.avatar = a;
    this.shownState = null;
    this.objKey = undefined;
    this.shownLabel = "";
    this.want = { key: null, label: "" };
    this.setState("idle");
    this.root.dataset.mood = "idle";
    a.dataset.state = "idle";
  }

  setName(name: string | null): void {
    const t = name ?? "";
    if (this.nameEl.textContent !== t) this.nameEl.textContent = t;
  }

  /** Show a displayed state, its object and its label. */
  setAvatar(a: AvatarView): void {
    this.avatar.dataset.state = a.state;
    if (a.state === "acts" && a.action) this.avatar.dataset.action = a.action;
    else delete this.avatar.dataset.action;
    this.root.dataset.mood = a.state;
    this.setState(a.state);
    this.setObject(objectFor(this.skin.manifest, a.state, a.action), a.label ?? "");
  }

  private setState(state: AvatarState): void {
    if (state === this.shownState) return;
    const first = this.shownState === null;
    this.shownState = state;
    const svg = this.skin.states[state] ?? this.skin.states.idle ?? "";
    const layer = el("div", "state-layer");
    layer.dataset.state = state;
    layer.innerHTML = withUid(svg, `u${++uidCounter}`);
    const old = [...this.avatar.querySelectorAll(":scope > .state-layer")];
    if (first || this.motionReduced) {
      for (const o of old) o.remove();
      this.avatar.prepend(layer);
      return;
    }
    // The new layer goes on top of the old ones (and under the object disc), then fades in.
    layer.classList.add("in");
    const lastOld = old[old.length - 1];
    if (lastOld) lastOld.after(layer);
    else this.avatar.prepend(layer);
    void layer.offsetWidth;
    layer.classList.remove("in");
    window.setTimeout(() => { for (const o of old) o.remove(); }, 340);
  }

  private setObject(key: string | null, label: string): void {
    const labelText = key === null ? "" : label;
    if (key === this.objKey) {
      this.setLabel(labelText);
      return;
    }
    const hadObject = this.objKey !== undefined && this.objKey !== null;
    this.objKey = key;
    this.want = { key, label: labelText };
    window.clearTimeout(this.objTimer);
    window.clearTimeout(this.labelTimer);
    this.tag.classList.remove("fade");
    if (hadObject) {
      this.prop.classList.remove("show");
      if (this.motionReduced) this.applyObject();
      else this.objTimer = window.setTimeout(() => this.applyObject(), 200);
    } else {
      this.applyObject();
    }
  }

  private applyObject(): void {
    const { key, label } = this.want;
    if (key === null) {
      this.prop.classList.remove("show");
      this.obj.replaceChildren();
      this.tag.textContent = "";
      this.shownLabel = "";
      return;
    }
    const svg = this.skin.objects[key] ?? this.skin.objects.tool ?? "";
    this.obj.innerHTML = withUid(svg, `u${++uidCounter}`);
    this.tag.textContent = label;
    this.shownLabel = label;
    // A new frame, so the scale transition starts from 0.
    void this.prop.offsetWidth;
    this.prop.classList.add("show");
  }

  private setLabel(label: string): void {
    this.want = { key: this.objKey ?? null, label };
    if (label === this.shownLabel) return;
    window.clearTimeout(this.labelTimer);
    if (this.motionReduced) {
      this.tag.textContent = label;
      this.shownLabel = label;
      return;
    }
    this.tag.classList.add("fade");
    this.labelTimer = window.setTimeout(() => {
      this.tag.textContent = this.want.label;
      this.shownLabel = this.want.label;
      this.tag.classList.remove("fade");
    }, 100);
  }

  setGoal(goal: string): void {
    this.goalText.hidden = goal === "";
    if (goal === "") return;
    if (this.goalText.dataset.goal === goal) return;
    this.goalText.dataset.goal = goal;
    const span = el("span");
    span.textContent = "Goal:";
    this.goalText.replaceChildren(span, document.createTextNode(" " + goal));
  }

  setSteps(s: StepsView): void {
    if (s.kind === "none") {
      this.steps.hidden = true;
      return;
    }
    this.steps.hidden = false;
    if (this.stepsN.textContent !== s.text) this.stepsN.textContent = s.text;
    if (s.kind === "time") {
      this.pips.replaceChildren();
      this.pipTotal = -1;
      return;
    }
    const barMode = s.total > 12;
    if (this.pipTotal !== s.total) {
      this.pipTotal = s.total;
      const kids: HTMLElement[] = [];
      if (barMode) {
        const bar = el("div", "pip bar");
        bar.append(el("i"));
        kids.push(bar);
      } else for (let i = 0; i < s.total; i++) kids.push(el("div", "pip"));
      this.pips.replaceChildren(...kids);
    }
    if (barMode) {
      const fill = this.pips.firstElementChild?.firstElementChild as HTMLElement | null;
      if (fill) fill.style.width = `${(Math.min(s.on, s.total) / s.total) * 100}%`;
    } else {
      [...this.pips.children].forEach((p, i) => p.classList.toggle("on", i < s.on));
    }
  }

  /** The helper count (stars + "+N helpers"). `focus` is true when a helper does the work. */
  setHelpers(count: number, focus: boolean, level: number): void {
    const key = `${count}|${focus}|${level}`;
    if (key === this.moreKey) return;
    this.moreKey = key;
    this.more.hidden = count <= 0;
    if (count <= 0) {
      this.more.replaceChildren();
      return;
    }
    const kids: Node[] = [];
    for (let i = 0; i < Math.min(count, 3); i++) kids.push(el("i"));
    kids.push(document.createTextNode(helperWord(count, level)));
    this.more.replaceChildren(...kids);
    if (focus) this.more.dataset.focus = "helper";
    else delete this.more.dataset.focus;
  }

  /** The one caption. Old one out (0.15 s), then the new one in. Never two at once. */
  setCaption(c: CaptionView | null): void {
    const key = c?.key ?? "";
    if (key === this.capKey) return;
    this.capKey = key;
    this.capWant = c;
    window.clearTimeout(this.capTimer);
    const current = this.caption.firstElementChild as HTMLElement | null;
    const hasText = !!current && current.textContent !== "";
    if (this.motionReduced || !hasText) {
      this.swapCaption();
      return;
    }
    current.classList.add("out");
    this.capTimer = window.setTimeout(() => this.swapCaption(), 150);
  }

  private swapCaption(): void {
    const c = this.capWant;
    const span = el("span", "cap");
    if (c) {
      if (c.by) {
        const by = el("b", "by");
        by.textContent = c.by;
        span.append(by);
      }
      span.append(document.createTextNode(c.text));
    }
    this.caption.classList.toggle("said", !!c && c.said);
    this.caption.replaceChildren(span);
  }

  destroy(): void {
    this.resizeObs?.disconnect();
    window.clearTimeout(this.objTimer);
    window.clearTimeout(this.labelTimer);
    window.clearTimeout(this.capTimer);
    this.root.remove();
  }
}

/** The stage when the abstract skin cannot load (spec 13). Plain element, no skin. */
export function fatalStage(parent: HTMLElement): HTMLElement {
  const root = el("div", "stage");
  root.dataset.layout = "vertical";
  root.dataset.level = "1";
  root.dataset.motion = "full";
  const msg = el("div", "stage-error");
  msg.textContent = "The picture could not load";
  root.append(msg);
  parent.append(root);
  return root;
}
