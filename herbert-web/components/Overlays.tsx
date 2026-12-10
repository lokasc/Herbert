"use client";

import { useEffect, useRef, useState } from "react";
import { useGame } from "./GameContext";
import { Option, TopicButton } from "./Buttons";
import { ScrollArea } from "./ScrollArea";
import { Coach, TapCue } from "./DialogueCard";
import { QUIZ_TIME_LIMIT_MS } from "@/lib/game/clock";
import { empathyLine } from "@/lib/game/empathy";
import { nurseMood } from "@/lib/game/content";

/** A direct message from the nurse: round avatar, name, chat bubble. */
function NurseMessage({
  face,
  mood = "default",
  children,
  after,
}: {
  face: string;
  mood?: string;
  children: React.ReactNode;
  after: React.ReactNode;
}) {
  return (
    <span className={`dm dm--${mood}`}>
      <img className="dm__avatar" src={face} alt="" draggable={false} />
      <span className="dm__body">
        <span className="dm__name">Nurse</span>
        <span className="dm__bubble">{children}</span>
        {after}
      </span>
    </span>
  );
}

/**
 * Nurse feedback. It covers the conversation, and is left the same way as
 * Herbert's messages: tap anywhere (or Space / Enter).
 */
export function NurseCard() {
  const { snap } = useGame();
  return snap.nurse ? <NurseFeedback key={snap.nurse.id} text={snap.nurse.text} /> : null;
}

function NurseFeedback({ text }: { text: string }) {
  const { engine } = useGame();
  // A beat before it can be dismissed, so quick tapping doesn't skip past it.
  const [ready, setReady] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => setReady(true), 450);
    return () => clearTimeout(t);
  }, []);
  useEffect(() => {
    const onKey = (ev: KeyboardEvent) => {
      if ((ev.key !== " " && ev.key !== "Enter") || ev.repeat || !ready) return;
      ev.preventDefault();
      engine.dismissNurse();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [engine, ready]);
  const mood = nurseMood(text);
  return (
    <button type="button" className="dm-layer" onClick={() => ready && engine.dismissNurse()}>
      <NurseMessage face={`/assets/nurse/${mood}.webp`} mood={mood} after={<TapCue show={ready} />}>
        {text}
      </NurseMessage>
    </button>
  );
}

/** Top-left notifications (an icon and a line, no box), gone by themselves. */
export function Notices() {
  const { snap } = useGame();
  return (
    <ul className="notices" aria-live="polite">
      {snap.notices.map((n) => (
        <NoticeItem key={n.id} id={n.id} text={n.text} />
      ))}
    </ul>
  );
}

function NoticeItem({ id, text }: { id: number; text: string }) {
  const { engine } = useGame();
  useEffect(() => {
    const t = setTimeout(() => engine.dismissNotice(id), 4500);
    return () => clearTimeout(t);
  }, [id, engine]);
  return (
    <li className="notice">
      {/* placeholder icon: swap public/assets/ui/notice-icon.svg for the team's art */}
      <img className="notice__icon" src="/assets/ui/notice-icon.svg" alt="" draggable={false} />
      {text}
    </li>
  );
}

const CONFIRM_COPY = {
  physical: {
    label: "Go to the physical examination?",
    text: "Going to the physical examination will end the patient interview and you won\u2019t be able to go back. Are you sure?",
    yes: "Yes, start the physical exam",
  },
  endExam: {
    label: "Finish the physical examination?",
    text: "Are you sure? After this, I will be asking you a few questions about the patient.",
    yes: "Yes, finish the exam",
  },
} as const;

/**
 * "Are you sure?" before a one-way step, asked by the nurse (same portrait +
 * bubble as her feedback) with a reply and a way back.
 */
export function NurseConfirm() {
  const { engine, snap } = useGame();
  const kind = snap.confirm;
  if (!kind) return null;
  const copy = CONFIRM_COPY[kind];
  return (
    <div className="dm-layer dm-layer--confirm" role="alertdialog" aria-label={copy.label}>
      <NurseMessage
        face="/assets/nurse/default.webp"
        after={
          <ul className="choices">
            <li className="choices__item">
              <Option onClick={() => (kind === "physical" ? engine.confirmPhysical() : engine.endExam())}>
                {copy.yes}
              </Option>
            </li>
            <li className="choices__item">
              <Option back onClick={() => engine.cancelConfirm()}>
                Not yet
              </Option>
            </li>
          </ul>
        }
      >
        {copy.text}
      </NurseMessage>
    </div>
  );
}

/** Bedside menu: Patient interview (tag) + Patient chart (paper), and "Go to physical". */
export function BottomBar() {
  const { engine, snap } = useGame();
  return (
    <>
      {/* First time in the room: say what the three things at the edges are for. */}
      {!snap.interviewStarted && (
        <Coach className="coach--room">
          Tap <b>Patient interview</b> to talk with Herbert, or <b>Chart</b> to read about him.
        </Coach>
      )}
      {/* Every topic asked: the tag gently nudges, without saying anything. */}
      <button
        type="button"
        className={`tag tag--physical ${snap.interviewDone ? "tag--nudge" : ""}`}
        onClick={() => engine.requestPhysical()}
      >
        <span className="tag__face">
          <img src="/assets/ui/tag.webp" alt="" draggable={false} />
          <span className="tag__label">Physical exam ›</span>
        </span>
      </button>
      <div className="bottombar">
        <button type="button" className="tag tag--interview" onClick={() => engine.openInterview()}>
          <span className="tag__face">
            <img src="/assets/ui/tag.webp" alt="" draggable={false} />
            <span className="tag__label">Patient interview</span>
          </span>
        </button>
        <button type="button" className="chartbtn" onClick={() => engine.openChart()} aria-label="Patient chart">
          <span className="chartbtn__face">
            <img className="chartbtn__a" src="/assets/ui/chart-btn.png" alt="" draggable={false} />
            <img className="chartbtn__b" src="/assets/ui/chart-btn-hover.png" alt="" draggable={false} />
            <span className="chartbtn__label">Chart</span>
          </span>
        </button>
      </div>
    </>
  );
}

/** HUD while examining: back / end, progress, zoom. */
export function ExamHud({
  zoom,
  onZoom,
  onReset,
}: {
  zoom: number;
  onZoom: (f: number) => void;
  onReset: () => void;
}) {
  const { engine, snap } = useGame();
  return (
    <>
      {/* Every finding examined: the tag nudges, but the count is never shown. */}
      <button
        type="button"
        className={`tag tag--end ${snap.examDone ? "tag--nudge" : ""}`}
        onClick={() => engine.requestEndExam()}
      >
        <span className="tag__face">
          <img src="/assets/ui/tag.webp" alt="" draggable={false} />
          <span className="tag__label">Finish exam</span>
        </span>
      </button>
      <div className="examhud">
        <p className="examhud__hint">
          Look Herbert over and tap what you notice.
          <small>Pinch or scroll to zoom, drag to move around</small>
        </p>
        <div className="examhud__row">
          <span className="examhud__zoom" role="group" aria-label="Zoom">
            <span title="Zoom out">
              <TopicButton onClick={() => onZoom(0.8)}>−</TopicButton>
            </span>
            <span title="Reset zoom">
              <TopicButton onClick={onReset}>{Math.round(zoom * 100)}%</TopicButton>
            </span>
            <span title="Zoom in">
              <TopicButton onClick={() => onZoom(1.25)}>+</TopicButton>
            </span>
          </span>
        </div>
      </div>
    </>
  );
}

const OUTCOME_MARK = { correct: "✓", wrong: "✗", locked: "–", open: "·", timeout: "⏱" } as const;

const OUTCOME_LABEL = {
  correct: "Correct",
  wrong: "Wrong",
  locked: "Never unlocked",
  open: "Unanswered",
  timeout: "Out of time",
} as const;

/**
 * Shown when the exam ink reaches END: the quiz, one question at a time, then
 * the results, on the chart paper with the same options as the conversation.
 * From the results, any question opens a review that marks the right answer
 * (and the player's own pick). Questions and scoring live in lib/game/mcq.ts.
 */
export function Debrief() {
  const { engine, snap } = useGame();
  const [reviewId, setReviewId] = useState<string | null>(null);
  const quiz = snap.quiz;
  if (!quiz) return null;
  const q = quiz.current;
  const review = reviewId ? quiz.rows.find((r) => r.question.id === reviewId) : undefined;

  // Before the first question: say what is coming. The countdown starts on "Start".
  if (!snap.quizStarted) {
    return (
      <section className="card card--chart card--debrief">
        <ScrollArea key="notice">
          <h2 className="debrief__title">Quiz time</h2>
          <p className="quiz__notice">
            Now a few questions about what you found. You have <strong>{QUIZ_TIME_LIMIT_MS / 60000} minutes</strong> to
            answer them. A countdown will run in the corner, and any question you haven’t answered when it ends
            counts as missed.
          </p>
          <ul className="choices">
            <li className="choices__item">
              <Option onClick={() => engine.startQuiz()}>Start the quiz</Option>
            </li>
          </ul>
        </ScrollArea>
      </section>
    );
  }

  return (
    <>
      {q && <QuizClock />}
      <section className="card card--chart card--debrief">
        <ScrollArea key={q?.id ?? (review ? `review-${review.question.id}` : "results")}>
        {q ? (
          <>
            <p className="quiz__progress">
              Question {quiz.position} of {quiz.unlockedCount}
              <small>
                You unlocked {quiz.unlockedCount} of {quiz.total} questions
              </small>
            </p>
            <h2 className="quiz__prompt">{q.prompt}</h2>
            <ul className="choices">
              {q.options.map((text, i) => (
                <li key={text} className="choices__item">
                  <Option onClick={() => engine.answerQuestion(q.id, i)}>{text}</Option>
                </li>
              ))}
            </ul>
          </>
        ) : review ? (
          <>
            <p className={`quiz__progress quiz__progress--${review.outcome}`}>
              {OUTCOME_LABEL[review.outcome]}
              {review.outcome === "locked" && <small>You never asked about this, so it wasn’t part of the quiz.</small>}
            </p>
            <h2 className="quiz__prompt">{review.question.prompt}</h2>
            <ul className="choices">
              {review.question.options.map((text, i) => {
                const right = i === review.question.answer;
                const picked = i === review.given;
                return (
                  <li key={text} className="choices__item">
                    <span className={`option option--static ${right ? "is-right" : ""} ${picked && !right ? "is-picked" : ""}`}>
                      {text}
                      {(right || picked) && (
                        <small>
                          {right && picked ? "Your answer · correct" : right ? "Correct answer" : "Your answer"}
                        </small>
                      )}
                    </span>
                  </li>
                );
              })}
              <li className="choices__item">
                <Option back onClick={() => setReviewId(null)}>
                  Back to results
                </Option>
              </li>
            </ul>
          </>
        ) : (
          <>
            <h2 className="debrief__title">Results</h2>
            <p className="debrief__score">
              Score <strong>{quiz.score}</strong> / 100
            </p>
            <p className="debrief__empathy">
              <span>Empathy</span> {empathyLine(snap.empathy)}
            </p>
            <p className="quiz__progress">
              {quiz.earned} of {quiz.total} correct · {quiz.unlockedCount} of {quiz.total} unlocked
              <small>Tap a question to see the answer</small>
            </p>
            {quiz.sections.map((sec) => (
              <div key={sec.section} className="quiz__section">
                <h3 className="quiz__sectionname">
                  {sec.label}
                  <span>
                    {sec.unlocked} of {sec.total} unlocked
                  </span>
                </h3>
                <ul className="quiz__results">
                  {quiz.rows
                    .filter((r) => r.question.section === sec.section)
                    .map(({ question, outcome }) => (
                      <li key={question.id} className={`is-${outcome}`}>
                        <button type="button" onClick={() => setReviewId(question.id)}>
                          <span className="quiz__mark" aria-hidden>
                            {OUTCOME_MARK[outcome]}
                          </span>
                          <span className="quiz__rowtext">
                            {question.prompt}
                            <small>{OUTCOME_LABEL[outcome]}</small>
                          </span>
                          <span className="quiz__chev" aria-hidden>
                            ›
                          </span>
                        </button>
                      </li>
                    ))}
                </ul>
              </div>
            ))}
            <ul className="choices">
              <li className="choices__item">
                <Option onClick={() => engine.reset()}>Start over</Option>
              </li>
            </ul>
          </>
        )}
        </ScrollArea>
      </section>
    </>
  );
}

/**
 * The quiz countdown (7_timer_base again, in a different colour): from the
 * moment the player presses Start. At zero, whatever is unanswered is missed.
 */
function QuizClock() {
  const { engine } = useGame();
  const [, setTick] = useState(0);
  useEffect(() => {
    const t = setInterval(() => {
      setTick((n) => n + 1);
      engine.expireQuiz();
    }, 250);
    return () => clearInterval(t);
  }, [engine]);
  const left = Math.max(0, QUIZ_TIME_LIMIT_MS - engine.quizClock.elapsedMs());
  const low = left <= 60_000;
  return (
    <div className={`clock clock--quiz ${low ? "is-low" : ""}`} role="timer" aria-label="Quiz time left">
      <span className="clock__time">{minutes(left + 999)}</span>
    </div>
  );
}

/** Looping music; browsers need a first gesture before audio can start. */
export function SoundToggle() {
  const ref = useRef<HTMLAudioElement | null>(null);
  const [muted, setMuted] = useState(true);

  useEffect(() => {
    const saved = localStorage.getItem("herbert-muted");
    const want = saved === "0"; // music is opt-in; remember the choice
    const start = () => {
      if (!want || !ref.current) return;
      ref.current.volume = 0.3;
      ref.current.play().then(() => setMuted(false)).catch(() => {});
    };
    if (!want) return;
    window.addEventListener("pointerdown", start, { once: true });
    return () => window.removeEventListener("pointerdown", start);
  }, []);

  const toggle = () => {
    const a = ref.current;
    if (!a) return;
    if (muted) {
      a.volume = 0.3;
      a.play().then(() => {
        setMuted(false);
        localStorage.setItem("herbert-muted", "0");
      });
    } else {
      a.pause();
      setMuted(true);
      localStorage.setItem("herbert-muted", "1");
    }
  };

  return (
    <>
      <audio ref={ref} src="/assets/audio/heart-song.mp3" loop preload="none" />
      <button type="button" className="soundbtn" onClick={toggle} aria-label={muted ? "Play music" : "Mute music"}>
        <svg viewBox="0 0 24 24" aria-hidden>
          <path className="soundbtn__note" d="M9.5 17.6V5.4l8.4-1.9v11.4" />
          <ellipse className="soundbtn__head" cx="7.3" cy="17.8" rx="2.9" ry="2.3" />
          <ellipse className="soundbtn__head" cx="15.7" cy="15.4" rx="2.9" ry="2.3" />
          {muted && <path className="soundbtn__slash" d="M4.2 4.6 C9 9.5 15.5 16 19.8 20.2" />}
        </svg>
      </button>
    </>
  );
}

function minutes(ms: number) {
  const s = Math.floor(ms / 1000);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

/** The two timers, in detail (the wall clock shows the player the case timer). */
function DebugTimer() {
  const { engine } = useGame();
  const [elapsed, setElapsed] = useState(() => engine.clock.elapsedMs());
  useEffect(() => {
    const t = setInterval(() => setElapsed(engine.clock.elapsedMs()), 250);
    return () => clearInterval(t);
  }, [engine]);
  return (
    <p className="debug__timer">
      case timer {minutes(elapsed)} (counts up, no limit) · {engine.clock.status} · quiz {engine.quizClock.status}{" "}
      {minutes(Math.max(0, QUIZ_TIME_LIMIT_MS - engine.quizClock.elapsedMs()))} left
    </p>
  );
}

/** Every quiz question with its proposed tier points, next to the flat score. */
function DebugQuiz() {
  const { engine } = useGame();
  const quiz = engine.quiz();
  return (
    <>
      <h3>quiz (* gated) · tier pts not scored</h3>
      <dl>
        {quiz.rows.map(({ question, outcome }, i) => (
          <div key={question.id} className={outcome === "locked" ? "" : "is-true"}>
            <dt>
              Q{i + 1} {question.id}
              {question.unlockedBy ? " *" : ""}
            </dt>
            <dd>
              tier {question.tierPoints} · {outcome === "open" ? "unlocked" : outcome}
            </dd>
          </div>
        ))}
      </dl>
      <p>
        score {quiz.earned}/{quiz.total} = {quiz.score} · by tier {quiz.tier.earned}/
        {quiz.tier.total} = {quiz.tier.score}
      </p>
    </>
  );
}

/** Backtick toggles: timer, quiz points and every ink variable (the team's debug window). */
export function DebugPanel() {
  const { engine, snap } = useGame();
  return (
    <aside className="debug">
      <header>
        <b>ink debug</b> · {snap.phase}/{snap.mode}
        <button type="button" onClick={() => engine.reset()}>restart</button>
      </header>
      <DebugTimer />
      <p>empathy {snap.empathy} · hidden from the player</p>
      <DebugQuiz />
      <h3>ink variables</h3>
      <dl>
        {Object.entries(snap.vars).map(([k, v]) => (
          <div key={k} className={v === true ? "is-true" : ""}>
            <dt>{k}</dt>
            <dd>{String(v)}</dd>
          </div>
        ))}
      </dl>
    </aside>
  );
}
