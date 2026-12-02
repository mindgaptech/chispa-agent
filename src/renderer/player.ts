/**
 * Replay driver (spec section 9, REC-2, REC-6). Pure and clock-free: the caller passes the wall time
 * (ms, from requestAnimationFrame) to `tick`. It uses buildSchedule and sessionTimeAt of the core.
 */
import { createEngine, type EngineConfig, type Engine, type Snapshot } from "../core/engine";
import { buildSchedule, type ReplayOptions, type Schedule } from "../core/replay";
import type { SafeEvent } from "../core/events";
import type { CaptionLevel } from "../core/config";

export type PlayerState = "waiting" | "playing" | "paused" | "ended";

/** A longer gap between two frames (tab in the background) is counted as this much. */
export const MAX_FRAME_MS = 1000;

export interface TickResult {
  /** Snapshots at the events that were passed in this frame, in order. For the minimum-time rules. */
  readonly passed: readonly Snapshot[];
  /** The snapshot at the session time of this frame. */
  readonly snapshot: Snapshot;
  /** Session time (ms) of this frame, relative to the first event. */
  readonly sessionMs: number;
}

export class Player {
  private schedule: Schedule;
  private engine: Engine;
  private next = 0;
  private wall = 0;
  private lastNow: number | null = null;
  private status: PlayerState = "waiting";

  constructor(
    private readonly events: readonly SafeEvent[],
    private cfg: EngineConfig,
    private opts: ReplayOptions,
  ) {
    this.schedule = buildSchedule(events, opts);
    this.engine = createEngine(cfg);
  }

  get state(): PlayerState { return this.status; }
  get wallMs(): number { return this.wall; }
  get durationMs(): number { return this.schedule.durationMs; }
  get firstT(): number { return this.schedule.events[0]?.t ?? 0; }
  get hasEvents(): boolean { return this.events.length > 0; }

  /** Start or resume. At the end it starts again from the beginning. */
  play(): void {
    if (this.status === "ended") this.restart();
    this.status = "playing";
    this.lastNow = null;
  }
  pause(): void { if (this.status === "playing") this.status = "paused"; }
  toggle(): void { if (this.status === "playing") this.pause(); else this.play(); }

  /** Back to the first frame. Stays waiting (the caller calls `play`). */
  restart(): void {
    this.wall = 0;
    this.lastNow = null;
    this.rebuild(this.firstT - 1);
    this.status = "waiting";
  }

  /** Change speed or fit. The replay goes on from the same session time. */
  setOptions(opts: ReplayOptions): void {
    const at = this.schedule.sessionTimeAt(this.wall);
    this.opts = opts;
    this.schedule = buildSchedule(this.events, opts);
    // Smallest wall time whose session time is at least `at`.
    let lo = 0;
    let hi = this.schedule.durationMs;
    for (let i = 0; i < 60; i++) {
      const mid = (lo + hi) / 2;
      if (this.schedule.sessionTimeAt(mid) >= at) hi = mid;
      else lo = mid;
    }
    this.wall = this.status === "waiting" && this.wall === 0 ? 0 : hi;
  }

  /** Change the caption level. The engine is built again and brought to the current session time. */
  setLevel(level: CaptionLevel): void {
    this.cfg = { ...this.cfg, captionLevel: level };
    this.rebuild(this.status === "waiting" && this.wall === 0 ? this.firstT - 1 : this.schedule.sessionTimeAt(this.wall));
  }

  /** The view before any event. */
  initial(): Snapshot { return this.engine.snapshot(0); }

  /** Advance to wall time `now` (when playing) and return what to show. */
  tick(now: number): TickResult {
    if (this.status === "playing") {
      if (this.lastNow !== null) this.wall += Math.min(Math.max(0, now - this.lastNow), MAX_FRAME_MS);
      this.lastNow = now;
      if (this.wall >= this.schedule.durationMs) {
        this.wall = this.schedule.durationMs;
        this.status = "ended";
      }
    }
    return this.sample();
  }

  /** The current frame without moving time. */
  sample(): TickResult {
    const t = this.status === "waiting" && this.wall === 0 ? this.firstT - 1 : this.schedule.sessionTimeAt(this.wall);
    const passed: Snapshot[] = [];
    while (this.next < this.schedule.events.length && (this.schedule.events[this.next] as SafeEvent).t <= t) {
      const e = this.schedule.events[this.next] as SafeEvent;
      this.engine.apply(e);
      passed.push(this.engine.snapshot(e.t));
      this.next++;
    }
    const snapshot = this.engine.snapshot(Math.max(0, t));
    return { passed, snapshot, sessionMs: Math.max(0, t - this.firstT) };
  }

  private rebuild(t: number): void {
    this.engine = createEngine(this.cfg);
    this.next = 0;
    while (this.next < this.schedule.events.length && (this.schedule.events[this.next] as SafeEvent).t <= t) {
      this.engine.apply(this.schedule.events[this.next] as SafeEvent);
      this.next++;
    }
  }
}
