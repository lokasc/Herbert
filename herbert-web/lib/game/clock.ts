/**
 * The whole-case timer. Per the scoring doc it counts up from the chart stage and
 * stops when the quiz starts. No doc gives a length yet, so the budget is 5
 * minutes. Nothing happens when it runs out (not designed yet), and there is no
 * scene clock art, so for now it only shows in the debug panel.
 */
export const CASE_TIME_LIMIT_MS = 5 * 60 * 1000;

export type ClockStatus = "waiting" | "running" | "stopped";

export interface ClockSave {
  status: ClockStatus;
  elapsedMs: number;
}

/** Counts only while the game is open: a reload resumes where the save left off. */
export class CaseClock {
  private banked: number;
  private since = Date.now();
  status: ClockStatus;

  constructor(saved: ClockSave = { status: "waiting", elapsedMs: 0 }) {
    this.status = saved.status;
    this.banked = saved.elapsedMs;
  }

  start() {
    if (this.status !== "waiting") return;
    this.status = "running";
    this.since = Date.now();
  }

  stop() {
    this.banked = this.elapsedMs();
    this.status = "stopped";
  }

  elapsedMs() {
    return this.status === "running" ? this.banked + Date.now() - this.since : this.banked;
  }

  toSave(): ClockSave {
    return { status: this.status, elapsedMs: this.elapsedMs() };
  }
}
