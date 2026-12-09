import type { QuizState } from "./mcq";

export type Mode =
  | "interview" // dialogue card (also used for exam dialogue + intro)
  | "chart" // clipboard
  | "base" // main menu: patient + bottom bar
  | "explore" // physical exam: pan / zoom / click body parts
  | "debrief"; // exam finished: quiz, then results

export type Phase = "main" | "exam";

export type Speaker = "herbert" | "player" | "nurse" | "narrator";

export interface Line {
  id: number;
  speaker: Speaker;
  text: string;
  tags: string[];
  emotion?: "angry" | "happy";
  /** Herbert is annoyed because the same topic was asked again. */
  repeat?: boolean;
  /** The player's picked reply (ink choices are bracketed, so ink never prints it). */
  reply?: boolean;
}

export interface Choice {
  index: number;
  text: string;
  tags: string[];
}

/** The one-way steps: into the physical exam, and out of it into the quiz. */
export type Confirm = "physical" | "endExam";

export type InkValue = string | number | boolean | null;

export interface Snapshot {
  ready: boolean;
  mode: Mode;
  phase: Phase;
  /** The opening conversation is on screen, on the full-screen chart (the room is hidden). */
  intro: boolean;
  /** Increments every time ink produces a new beat; useful as a React key. */
  beatId: number;
  lines: Line[];
  /** Index into `lines` for dialogue-style display (interview). */
  cursor: number;
  /**
   * The conversation so far on the interview card: lines already read plus the
   * player's picked replies. Cleared when a new topic starts or the card closes.
   * May overlap `lines` (same ids); the card shows each id once.
   */
  transcript: Line[];
  /** Name of the topic being discussed ("Main complaint", "Neck"); shown as the red tag. */
  topic: string | null;
  choices: Choice[];
  nurse: Line | null;
  empathy: number;
  /** Every global ink variable of the active story, for the debug panel + UI. */
  vars: Record<string, InkValue>;
  /** knot name -> has it been visited (exam findings). */
  visited: Record<string, boolean>;
  /** interview topic knot -> already asked (the hub lists every topic and ticks these). */
  asked: Record<string, boolean>;
  /** The player has asked about at least one topic (ends the "how to start" hint in the room). */
  interviewStarted: boolean;
  /** Every interview topic has been asked about (nudges the Physical exam tag). */
  interviewDone: boolean;
  /** Every exam finding has been examined (nudges the Finish exam tag). */
  examDone: boolean;
  /** The story reached END. */
  ended: boolean;
  /** Has the player completed the consent question in the exam? */
  examStarted: boolean;
  /** The nurse is asking "are you sure?" before a one-way step. */
  confirm: Confirm | null;
  /** The end-of-case quiz; only set once the exam is over. */
  quiz: QuizState | null;
  /** The player has pressed Start on the quiz notice (the countdown is running or done). */
  quizStarted: boolean;
}
