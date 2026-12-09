/**
 * Two timers, both on CaseClock:
 *  - the case timer counts UP from the chart stage and stops when the quiz
 *    starts. It has no limit: it is on the wall clock in the room and only
 *    works on the player's nerves.
 *  - the quiz timer counts DOWN from QUIZ_TIME_LIMIT_MS once the player starts
 *    the quiz; when it runs out the unanswered questions count as missed.
 */
export const QUIZ_TIME_LIMIT_MS = 5 * 60 * 1000;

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
