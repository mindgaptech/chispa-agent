/**
 * Replay timing (REC-2, REC-6). Pure, DOM-free.
 *
 * `buildSchedule` turns the session times of the events into wall-clock offsets. First, each gap
 * longer than {@link IDLE_GAP_MS} is shortened to {@link IDLE_GAP_TO_MS} (idle compression). Then
 * the time line is scaled by the speed, or fitted to N seconds.
 */
import type { SafeEvent } from "./events";

/** A gap between two events longer than this (session ms) is compressed. */
export const IDLE_GAP_MS = 8_000;
/** A compressed gap becomes this long (session ms) before the speed is applied. */
export const IDLE_GAP_TO_MS = 3_000;

export type ReplayOptions = { speed: 1 | 4 | 16 } | { fitSeconds: number };

export interface Schedule {
  /** The events, sorted by `t` (stable). */
  readonly events: readonly SafeEvent[];
  /** For each event (same index), the wall-clock offset in ms. The first event is at 0. */
  readonly offsetsMs: readonly number[];
  /** Wall-clock length of the replay. The last event is at this offset. */
  readonly durationMs: number;
  /**
   * Session time (ms) that the replay shows at wall-clock offset `wallMs`. Piecewise linear and
   * never decreasing. Inside a compressed gap the session time still runs through the whole gap,
   * so a long pause shows the agents going idle. Clamped to the first and last event time.
   * At the offset of an event the result is exactly the `t` of that event.
   * Use it as: `engine.snapshot(schedule.sessionTimeAt(wall))`.
   */
  sessionTimeAt(wallMs: number): number;
}

/**
 * Build the replay schedule.
 * `{speed}`: wall time = compressed session time / speed.
 * `{fitSeconds}`: the compressed time line is scaled so that the last event is exactly at N seconds.
 * With one event, or events that all have the same `t`, every offset is 0 and the duration is 0.
 */
export function buildSchedule(input: readonly SafeEvent[], opts: ReplayOptions): Schedule {
  const events = input.map((e, i) => ({ e, i })).sort((a, b) => a.e.t - b.e.t || a.i - b.i).map((x) => x.e);
  const n = events.length;

  // Compressed time line, in session ms.
  const comp: number[] = [];
  let c = 0;
  for (let i = 0; i < n; i++) {
    if (i > 0) {
      const gap = (events[i] as SafeEvent).t - (events[i - 1] as SafeEvent).t;
      c += gap > IDLE_GAP_MS ? IDLE_GAP_TO_MS : gap;
    }
    comp.push(c);
  }
  const total = c;

  let scale: number;
  if ("fitSeconds" in opts) {
    const target = Math.max(0, opts.fitSeconds) * 1000;
    scale = total > 0 ? target / total : 0;
  } else {
    scale = 1 / opts.speed;
  }
  const offsets = comp.map((v) => v * scale);
  if ("fitSeconds" in opts && n > 0 && total > 0) offsets[n - 1] = Math.max(0, opts.fitSeconds) * 1000;
  const durationMs = n === 0 ? 0 : (offsets[n - 1] as number);
  const times = events.map((e) => e.t);

  function sessionTimeAt(wallMs: number): number {
    if (n === 0) return 0;
    if (!(wallMs > 0)) return times[0] as number;
    if (wallMs >= durationMs) return times[n - 1] as number;
    // Largest i with offsets[i] <= wallMs.
    let lo = 0;
    let hi = n - 1;
    while (lo < hi) {
      const mid = (lo + hi + 1) >> 1;
      if ((offsets[mid] as number) <= wallMs) lo = mid;
      else hi = mid - 1;
    }
    const w0 = offsets[lo] as number;
    const w1 = offsets[lo + 1] as number;
    const t0 = times[lo] as number;
    const t1 = times[lo + 1] as number;
    if (w1 <= w0) return t0;
    return t0 + ((wallMs - w0) / (w1 - w0)) * (t1 - t0);
  }

  return { events, offsetsMs: offsets, durationMs, sessionTimeAt };
}
