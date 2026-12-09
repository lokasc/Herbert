import { Story } from "inkjs";
import { CaseClock, QUIZ_TIME_LIMIT_MS, type ClockSave } from "./clock";
import { CHART_ROW_KNOT, EXAM_FINDINGS, HOTSPOTS, INTERVIEW_TOPICS, topicFromChoice } from "./content";
import { buildQuiz } from "./mcq";
import type {
  Choice,
  Confirm,
  InkValue,
  Line,
  Mode,
  Phase,
  Snapshot,
  Speaker,
} from "./types";

/**
 * Tag conventions used by the ink files (see header of ChartAndInterview.ink):
 *   #nursenotification  line is the nurse's feedback
 *   #system_message     in-game notification ("You can now review ..."): not shown, dropped
 *   #empathyscore       debug line ("Current empathy: N") — never shown to the player
 *   #angry / #happy     Herbert's emotion
 *   #repeat_question    Herbert is annoyed the same topic was asked again
 */
const SPEAKER_RE = /^(Player|Herbert|Nurse):\s*/i;
/** Debug line ("Current empathy: N"); older ink tagged it #empathyscore, newer ink sometimes doesn't. */
const EMPATHY_DEBUG_RE = /^Current empathy:/i;
/** Spoken lines are wrapped in straight or curly quotes in the ink; strip them for display. */
const WRAPPING_QUOTES_RE = /^["\u201C]([\s\S]*)["\u201D]$/;
/** A choice the player says out loud (vs. "Continue", "Ask about …"): it goes into the transcript. */
const SPOKEN_CHOICE_RE = /^["\u201C]/;


/**
 * Which screen the current choices belong to. The ink used to announce this
 * through EXTERNAL switchState(); the Unity version of the ink doesn't, so we
 * infer it from the choices on offer. (switchState is still honoured if present.)
 */
function inferMode(choices: Choice[], phase: Phase): Mode | null {
  const texts = choices.map((c) => c.text.trim());
  if (phase === "exam") return texts.includes("END EXAM") ? "explore" : null;
  if (texts.some((t) => t in CHART_ROW_KNOT) || texts.some((t) => /^return to chart/i.test(t)))
    return "chart";
  if (texts.includes("Look at Chart")) return "base";
  return null;
}

/** One compiled ink story plus the "run until the next choice" loop. */
class StoryRunner {
  readonly story: Story;
  constructor(
    json: string,
    onSwitchState: (state: string) => void,
  ) {
    this.story = new Story(json);
    this.story.BindExternalFunction("switchState", (state: string) => {
      onSwitchState(state);
    });
  }

  /**
   * Continue the story until it needs a choice (or ends), classifying each
   * output line. This is the web equivalent of Unity's AdvanceStoryLine loop.
   */
  pump(nextLineId: () => number) {
    const lines: Line[] = [];
    let nurse: Line | null = null;

    while (this.story.canContinue) {
      const raw = this.story.Continue() ?? "";
      const tags = this.story.currentTags ?? [];
      const text = raw.trim();
      if (!text) continue;
      if (tags.includes("empathyscore") || EMPATHY_DEBUG_RE.test(text)) continue;
      if (tags.includes("system_message")) continue;
      const line = parseLine(text, tags, nextLineId());
      if (line.speaker === "nurse") nurse = line;
      else lines.push(line);
    }

    const choices: Choice[] = this.story.currentChoices.map((c) => ({
      index: c.index,
      text: c.text,
      tags: c.tags ?? [],
    }));
    const ended = choices.length === 0 && !this.story.canContinue;
    return { lines, nurse, choices, ended };
  }

  goTo(path: string) {
    this.story.ChoosePathString(path);
  }

  getVar(name: string): InkValue {
    try {
      const v = this.story.variablesState[name];
      return (v as InkValue) ?? null;
    } catch {
      return null;
    }
  }

  setVar(name: string, value: InkValue) {
    this.story.variablesState[name] = value as never;
  }

  allVars(): Record<string, InkValue> {
    const out: Record<string, InkValue> = {};
    // inkjs has no public way to enumerate globals; the Map is stable API-wise.
    const globals = (
      this.story.variablesState as unknown as {
        _globalVariables?: Map<string, unknown>;
      }
    )._globalVariables;
    for (const name of globals?.keys() ?? []) out[name] = this.getVar(name);
    return out;
  }

  visited(knot: string): boolean {
    try {
      return (this.story.state?.VisitCountAtPathString(knot) ?? 0) > 0;
    } catch {
      return false;
    }
  }
}

function parseLine(text: string, tags: string[], id: number): Line {
  let speaker: Speaker = "narrator";
  let body = text;
  const m = SPEAKER_RE.exec(text);
  if (m) {
    speaker = m[1].toLowerCase() as Speaker;
    body = text.slice(m[0].length);
  }
  if (tags.includes("nursenotification")) speaker = "nurse";
  if (speaker !== "narrator") body = body.replace(WRAPPING_QUOTES_RE, "$1");
  return {
    id,
    speaker,
    text: body,
    tags,
    emotion: tags.includes("angry")
      ? "angry"
      : tags.includes("happy")
        ? "happy"
        : undefined,
    repeat: tags.includes("repeat_question"),
  };
}

export interface StoryJson {
  main: string;
  exam: string;
}

/** Knots whose visit count we expose to the UI (chart + exam findings). */
const TRACKED_KNOTS = [
  "Full_Name",
  "Prescribed_Medications",
  "Age_Node",
  "Blood_Pressure",
  "Oxygen_Levels",
  "Visit_History",
  "ScalyPlaques_Question",
  "Abdomen_Question",
  "S3Gallop_Question",
  "JVD_Question",
  "Clubbing_Question",
  "BibasilarCrackles_Question",
  "Feet_Question",
];

/**
 * Interview topics (knots) the player can ask about. Once every one has been
 * discussed the interview is "done" and the Physical exam tag nudges the player.
 */
const INTERVIEW_TOPIC_KNOTS = INTERVIEW_TOPICS.map((t) => t.knot);

/** localStorage key + format version for the saved game. Bump SAVE_VERSION when the shape below changes. */
const SAVE_KEY = "herbert-save";
const SAVE_VERSION = 9;

/**
 * Everything needed to put the player back exactly where they were: the two
 * ink states (variables, visit counts, story position — this is where
 * empathy and every "inspected" flag live) plus what is on screen.
 * `sig` fingerprints the compiled ink so a save from an older story is dropped
 * instead of loaded into a story it no longer matches.
 */
interface SaveData {
  v: number;
  sig: string;
  main: string;
  exam: string | null;
  mode: Mode;
  phase: Phase;
  intro: boolean;
  lines: Line[];
  cursor: number;
  transcript: Line[];
  topic: string | null;
  choices: Choice[];
  nurse: Line | null;
  ended: boolean;
  examStarted: boolean;
  confirming: Confirm | null;
  answers: Record<string, number>;
  quizClock: ClockSave;
  quizExpired: boolean;
  /** notification text -> times shown */
  clock: ClockSave;
  lineCounter: number;
  beatCounter: number;
}

/** Small non-crypto hash (djb2) — only used to notice that the ink changed. */
function fingerprint(text: string): string {
  let h = 5381;
  for (let i = 0; i < text.length; i++) h = ((h << 5) + h + text.charCodeAt(i)) | 0;
  return (h >>> 0).toString(36);
}

export class GameEngine {
  private main!: StoryRunner;
  private exam: StoryRunner | null = null;
  private examJson: string;
  private mainJson: string;

  private lineCounter = 0;
  private beatCounter = 0;
  private pendingMode: Mode | null = null;
  private listeners = new Set<() => void>();
  private snap!: Snapshot;

  // mutable display state
  private mode: Mode = "interview";
  private phase: Phase = "main";
  /** The opening conversation, played on the full-screen chart before the room appears. */
  private intro = true;
  private lines: Line[] = [];
  private cursor = 0;
  private transcript: Line[] = [];
  private topic: string | null = null;
  private choices: Choice[] = [];
  private nurse: Line | null = null;
  private ended = false;
  private examStarted = false;
  private confirming: Confirm | null = null;
  /** Quiz answers: question id -> chosen option index. */
  private answers: Record<string, number> = {};
  /** Whole-case timer. Not part of the snapshot: it changes without any beat. */
  clock = new CaseClock();
  /** The quiz countdown: "waiting" until the player presses Start on the notice. */
  quizClock = new CaseClock();
  private quizExpired = false;

  constructor(json: StoryJson) {
    this.mainJson = json.main;
    this.examJson = json.exam;
    if (!this.restore()) this.reset();
  }

  // ---------- persistence ----------
  private get signature() {
    return fingerprint(this.mainJson + this.examJson);
  }

  /** Write the current game to localStorage. Never throws (private mode / quota). */
  private save() {
    try {
      const data: SaveData = {
        v: SAVE_VERSION,
        sig: this.signature,
        main: this.main.story.state.toJson(),
        exam: this.exam ? this.exam.story.state.toJson() : null,
        mode: this.mode,
        phase: this.phase,
        intro: this.intro,
        lines: this.lines,
        cursor: this.cursor,
        transcript: this.transcript,
        topic: this.topic,
        choices: this.choices,
        nurse: this.nurse,
        ended: this.ended,
        examStarted: this.examStarted,
        confirming: this.confirming,
        answers: this.answers,
        quizClock: this.quizClock.toSave(),
        quizExpired: this.quizExpired,
        clock: this.clock.toSave(),
        lineCounter: this.lineCounter,
        beatCounter: this.beatCounter,
      };
      localStorage.setItem(SAVE_KEY, JSON.stringify(data));
    } catch {
      // Saving is best-effort; the game keeps working without it.
    }
  }

  /** Load a saved game. Returns false (and discards the save) if there is none or it is unusable. */
  private restore(): boolean {
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      if (!raw) return false;
      const data = JSON.parse(raw) as SaveData;
      if (data.v !== SAVE_VERSION || data.sig !== this.signature) {
        localStorage.removeItem(SAVE_KEY);
        return false;
      }

      // Build everything locally first so a bad save can't leave us half-restored.
      const main = new StoryRunner(this.mainJson, (s) => this.onSwitch(s));
      main.story.state.LoadJson(data.main);
      let exam: StoryRunner | null = null;
      if (data.exam) {
        exam = new StoryRunner(this.examJson, (s) => this.onSwitch(s));
        exam.story.state.LoadJson(data.exam);
      }

      this.main = main;
      this.exam = exam;
      this.mode = data.mode;
      this.phase = data.phase;
      this.intro = data.intro;
      this.lines = data.lines;
      this.cursor = data.cursor;
      this.transcript = data.transcript;
      this.topic = data.topic;
      this.choices = data.choices;
      this.nurse = data.nurse;
      this.ended = data.ended;
      this.examStarted = data.examStarted;
      this.confirming = data.confirming;
      this.answers = data.answers;
      this.quizClock = new CaseClock(data.quizClock);
      this.quizExpired = data.quizExpired;
      this.clock = new CaseClock(data.clock);
      this.lineCounter = data.lineCounter;
      this.beatCounter = data.beatCounter;
      this.pendingMode = null;
      this.emit();
      return true;
    } catch {
      try {
        localStorage.removeItem(SAVE_KEY);
      } catch {}
      return false;
    }
  }

  /** Save outside a beat (tab hidden or closing), so the timer isn't lost. */
  persist = () => this.save();

  // ---------- external store plumbing ----------
  subscribe = (fn: () => void) => {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  };
  getSnapshot = () => this.snap;

  private emit() {
    this.snap = this.buildSnapshot();
    this.save();
    this.listeners.forEach((l) => l());
  }

  private get active(): StoryRunner {
    return this.phase === "exam" && this.exam ? this.exam : this.main;
  }

  private buildSnapshot(): Snapshot {
    const vars = this.active.allVars();
    const visited: Record<string, boolean> = {};
    for (const k of TRACKED_KNOTS) {
      const runner = this.exam && k.match(/Question$/) ? this.exam : this.main;
      visited[k] = runner.visited(k);
    }
    const empathy = Number(this.active.getVar("empathy") ?? 0);
    return {
      ready: true,
      mode: this.mode,
      phase: this.phase,
      intro: this.intro,
      beatId: this.beatCounter,
      lines: this.lines,
      cursor: this.cursor,
      transcript: this.transcript,
      topic: this.topic,
      choices: this.choices,
      nurse: this.nurse,
      empathy,
      vars,
      visited,
      asked: Object.fromEntries(INTERVIEW_TOPICS.map((t) => [t.knot, this.main.visited(t.knot)])),
      interviewStarted: this.phase !== "main" || INTERVIEW_TOPIC_KNOTS.some((k) => this.main.visited(k)),
      interviewDone: this.phase === "main" && INTERVIEW_TOPIC_KNOTS.every((k) => this.main.visited(k)),
      examDone: this.phase === "exam" && !!this.exam && EXAM_FINDINGS.every((h) => this.exam!.visited(h.knot)),
      ended: this.ended,
      examStarted: this.examStarted,
      confirm: this.confirming,
      quiz: this.mode === "debrief" ? this.quiz() : null,
      quizStarted: this.quizClock.status !== "waiting",
    };
  }

  quiz() {
    // Exam findings (JVD_examined …) only exist in the exam story; everything else is the interview's.
    return buildQuiz(
      this.answers,
      (name) => this.exam?.getVar(name) ?? this.main.getVar(name),
      this.quizExpired,
    );
  }

  // ---------- lifecycle ----------
  reset() {
    this.lineCounter = 0;
    this.beatCounter = 0;
    this.pendingMode = null;
    this.mode = "interview";
    this.phase = "main";
    this.intro = true;
    this.lines = [];
    this.cursor = 0;
    this.clearConversation();
    this.choices = [];
    this.nurse = null;
    this.ended = false;
    this.examStarted = false;
    this.confirming = null;
    this.answers = {};
    this.clock = new CaseClock();
    this.quizClock = new CaseClock();
    this.quizExpired = false;
    this.exam = null;
    this.main = new StoryRunner(this.mainJson, (s) => this.onSwitch(s));
    this.runBeat();
    this.emit();
  }

  private onSwitch(state: string) {
    if (state === "chart" || state === "interview" || state === "base")
      this.pendingMode = state;
    else if (state === "explore") this.pendingMode = "explore";
  }

  private nextLineId = () => ++this.lineCounter;

  /** Start the interview card's message log afresh (new topic, or the card closed). */
  private clearConversation(topic: string | null = null) {
    this.transcript = [];
    this.topic = topic;
  }

  /** Run the active story to its next choice point and fold it into display state. */
  private runBeat() {
    const runner = this.active;
    this.pendingMode = null;
    const beat = runner.pump(this.nextLineId);
    const inferred = inferMode(beat.choices, this.phase);
    // Every beat re-decides the screen: an explicit switchState wins, else infer
    // from the choices, else fall back to the plain dialogue card.
    this.mode = this.pendingMode ?? inferred ?? "interview";
    this.beatCounter++;

    if (beat.nurse) {
      // Nurse feedback overlays whatever card was already on screen.
      this.nurse = beat.nurse;
      if (beat.lines.length) {
        this.lines = beat.lines;
        this.cursor = Math.max(0, beat.lines.length - 1);
      }
    } else if (!beat.lines.length && beat.choices.length && this.lines.length) {
      // A knot that is nothing but choices (e.g. Diet_Question_2): keep the
      // previous line on screen so the options have context.
      this.nurse = null;
      this.cursor = Math.max(0, this.lines.length - 1);
    } else {
      this.nurse = null;
      this.lines = beat.lines;
      this.cursor = 0;
    }
    this.choices = beat.choices;
    this.ended = beat.ended;

    // The log belongs to one topic on the interview card: back at the question
    // hub, or off the card altogether, it starts over.
    const atHub = beat.choices.some((c) => topicFromChoice(c.text));
    if (this.mode !== "interview" || atHub) this.clearConversation();

    if (beat.ended && this.phase === "exam") {
      this.syncEmpathyBack();
      this.mode = "debrief";
    }

    // The intro ends when the room opens (the bedside menu).
    if (this.mode === "base" || this.mode === "chart") this.intro = false;

    // The timer runs from the first time the chart is reachable until the quiz.
    if (this.mode === "debrief") this.clock.stop();
    else if (this.mode === "base" || this.mode === "chart") this.clock.start();
  }

  // ---------- player actions ----------
  /** Click on the dialogue card while more lines are queued. */
  advanceLine() {
    if (this.cursor < this.lines.length - 1) {
      this.cursor++;
      this.emit();
    }
  }

  choose(index: number) {
    const choice = this.choices.find((c) => c.index === index);
    if (!choice) return;
    const topic = topicFromChoice(choice.text);
    if (topic) this.clearConversation(topic);
    else if (this.mode === "interview") this.logChoice(choice);
    this.active.story.ChooseChoiceIndex(index);
    this.runBeat();
    this.emit();
  }

  /** Move what the player has read, and the reply they picked, into the transcript. */
  private logChoice(choice: Choice) {
    // A choices-only beat keeps the previous lines on screen; don't log them twice.
    const logged = new Set(this.transcript.map((l) => l.id));
    const read = this.lines.slice(0, this.cursor + 1).filter((l) => !logged.has(l.id));
    this.transcript = [...this.transcript, ...read];
    const text = choice.text.trim();
    if (SPOKEN_CHOICE_RE.test(text))
      this.transcript.push({
        id: this.nextLineId(),
        speaker: "player",
        text: text.replace(WRAPPING_QUOTES_RE, "$1"),
        tags: [],
        reply: true,
      });
  }

  dismissNurse() {
    if (!this.nurse) return;
    this.nurse = null;
    const only = this.choices.length === 1 ? this.choices[0] : null;
    if (only && only.text.trim().toLowerCase() === "continue") {
      this.active.story.ChooseChoiceIndex(only.index);
      this.runBeat();
    }
    this.emit();
  }

  /** Bottom bar: "Patient chart" (same jump Unity's StartChart does). */
  openChart() {
    this.jump("Look_at_Chart");
  }

  /** Bottom bar: "Patient interview". */
  openInterview() {
    this.jump("Ask_Patient_Questions");
  }

  private jump(path: string) {
    if (this.phase !== "main") return;
    this.main.goTo(path);
    this.runBeat();
    this.emit();
  }

  /**
   * "Physical exam" tag. The trip is one-way (it ends the interview), so the
   * nurse asks first; see confirmPhysical()/cancelConfirm().
   */
  requestPhysical() {
    if (this.phase !== "main" || this.mode !== "base") return;
    this.confirming = "physical";
    this.emit();
  }

  /** "Not yet": close whichever question the nurse is asking. */
  cancelConfirm() {
    this.confirming = null;
    this.emit();
  }

  /** The player said yes: start the exam story. There is no way back. */
  confirmPhysical() {
    if (this.confirming !== "physical" || this.phase !== "main") return;
    this.confirming = null;
    this.phase = "exam";
    this.exam = new StoryRunner(this.examJson, (s) => this.onSwitch(s));
    // The two inks are separate stories: hand over what the exam ink reads.
    for (const name of ["empathy", "medications_question_asked", "oxygen_question_asked"])
      this.exam.setVar(name, this.main.getVar(name));
    this.mode = "interview"; // consent question is a normal dialogue card
    this.clearConversation("Physical exam");
    this.runBeat();
    this.examStarted = true;
    this.emit();
  }

  /** Click on a body hotspot: jump straight to its knot (like StartChart does). */
  examine(knot: string) {
    if (this.phase !== "exam" || !this.exam || this.mode !== "explore" || this.confirming) return;
    // Each finding is discussed once; its hotspot stays marked but does nothing.
    if (this.exam.visited(knot)) return;
    this.mode = "interview";
    this.clearConversation(HOTSPOTS.find((h) => h.knot === knot)?.label ?? null);
    this.exam.goTo(knot);
    // Examination dialogue never calls switchState, so it stays in dialogue
    // mode until the hub knot (Physical_Exam) switches back to "explore".
    this.runBeat();
    this.emit();
  }

  /** "End exam" tag. There is no way back from the quiz, so the nurse asks first. */
  requestEndExam() {
    if (this.phase !== "exam" || this.mode !== "explore") return;
    this.confirming = "endExam";
    this.emit();
  }

  /** The player said yes: finish the exam story, which opens the quiz. */
  endExam() {
    if (this.confirming !== "endExam" || !this.exam) return;
    this.confirming = null;
    this.mode = "interview";
    this.exam.goTo("End_Exam");
    this.runBeat();
    this.emit();
  }

  /** Quiz notice: "Start" begins the countdown. */
  startQuiz() {
    if (this.mode !== "debrief" || this.quizClock.status !== "waiting") return;
    this.quizClock.start();
    this.emit();
  }

  /** The countdown reached zero: whatever is unanswered counts as missed. */
  expireQuiz() {
    if (this.quizClock.status !== "running" || this.quizClock.elapsedMs() < QUIZ_TIME_LIMIT_MS) return;
    this.quizExpired = true;
    this.quizClock.stop();
    this.emit();
  }

  /** Quiz: lock in an answer. One shot per question, no going back. */
  answerQuestion(id: string, option: number) {
    if (this.mode !== "debrief" || this.quizClock.status !== "running" || this.quiz().current?.id !== id) return;
    this.answers = { ...this.answers, [id]: option };
    if (!this.quiz().current) this.quizClock.stop(); // all answered: stop the countdown
    this.emit();
  }

  private syncEmpathyBack() {
    if (this.exam)
      this.main.setVar("empathy", Number(this.exam.getVar("empathy") ?? 0));
  }
}
