/**
 * Minimum time on screen (spec 6.6 and 7). Pure and clock-free: the caller passes `now` (wall ms).
 *
 * `observe` is called for every snapshot that the replay passes (also the ones between two frames),
 * `tick` is called once for each frame and returns what to show.
 * Rule: a shown value stays for at least `holdMs(value)`. When the hold ends the newest value shows.
 * If a priority value was seen during the hold and was not shown, it shows first (the newest of them),
 * then the newest value after its own hold.
 */
export interface HoldOptions<T> {
  key(v: T): string;
  priority(v: T): boolean;
  holdMs(v: T): number;
}

export class Hold<T> {
  private shown: T | undefined;
  private hasShown = false;
  private shownAt = 0;
  private latest: T | undefined;
  private hasLatest = false;
  private pendingPriority: T | undefined;
  private hasPending = false;

  constructor(private readonly o: HoldOptions<T>) {}

  /** Show `v` now and forget everything that waits (restart, seek, layout or level change). */
  reset(v: T, now: number): void {
    this.shown = v;
    this.hasShown = true;
    this.shownAt = now;
    this.latest = v;
    this.hasLatest = true;
    this.pendingPriority = undefined;
    this.hasPending = false;
  }

  observe(v: T): void {
    this.latest = v;
    this.hasLatest = true;
    if (this.hasShown && this.o.key(v) !== this.o.key(this.shown as T) && this.o.priority(v)) {
      this.pendingPriority = v;
      this.hasPending = true;
    }
  }

  /** What to show at wall time `now`. Undefined until the first value. */
  tick(now: number): T | undefined {
    if (!this.hasLatest) return this.shown;
    if (!this.hasShown) {
      this.show(this.latest as T, now);
      return this.shown;
    }
    if (now - this.shownAt < this.o.holdMs(this.shown as T)) return this.shown;
    const k = this.o.key(this.shown as T);
    if (this.hasPending && this.o.key(this.pendingPriority as T) !== k) {
      this.show(this.pendingPriority as T, now);
    } else if (this.o.key(this.latest as T) !== k) {
      this.show(this.latest as T, now);
    }
    this.hasPending = false;
    this.pendingPriority = undefined;
    return this.shown;
  }

  private show(v: T, now: number): void {
    this.shown = v;
    this.hasShown = true;
    this.shownAt = now;
  }
}

export const STATE_HOLD_MS = 600;
export const PRIORITY_HOLD_MS = 1200;
export const CAPTION_HOLD_MS = 1500;
