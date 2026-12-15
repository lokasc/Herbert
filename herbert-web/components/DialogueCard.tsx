"use client";

import { useEffect } from "react";
import { useGame } from "./GameContext";
import { Option, TopicButton } from "./Buttons";
import { ScrollArea } from "./ScrollArea";
import { useTypewriter } from "@/hooks/useTypewriter";
import { INTERVIEW_TOPICS, topicFromChoice } from "@/lib/game/content";
import type { Choice } from "@/lib/game/types";

/** What a choice is: a hub topic, a bare "Continue", a way back, or anything else. */
export function choiceKind(c: Choice) {
  const t = c.text.trim().toLowerCase();
  if (t === "continue") return "continue";
  if (t.startsWith("return")) return "back";
  if (topicFromChoice(c.text)) return "topic";
  return "option";
}

const WRAPPING_QUOTES_RE = /^["“]([\s\S]*)["”]$/;
/** Choices the player says are written `YOU: "…"` in the ink; the prefix is not shown. */
const SPEAKER_PREFIX_RE = /^(?:you|player):\s*/i;
const NAME: Record<string, string> = { herbert: "Herbert", player: "You" };

/**
 * The one "go on" cue, the same on every message (Herbert, you, the narrator,
 * the nurse). `show` keeps its space while the line is still typing.
 */
export function TapCue({ show }: { show: boolean }) {
  return (
    <span className={`tapcue ${show ? "is-on" : ""}`} aria-hidden>
      Tap to continue <b>▸</b>
    </span>
  );
}

/** What the player can say or do, one to a line: hub topics are tan tags, the rest paper strips. */
export function ChoiceList({ className = "" }: { className?: string }) {
  const { engine, snap } = useGame();
  const onHub = snap.choices.some((c) => choiceKind(c) === "topic");
  const rest = snap.choices.filter((c) => choiceKind(c) !== "topic");
  // The four symptom topics are always on the hub (to pick, or ticked once
  // asked). The chart-linked ones join when their chart row is read, and a note
  // says more are coming. A topic the ink offers that this list doesn't know
  // still shows up.
  const known = new Set(INTERVIEW_TOPICS.map((t) => t.choice));
  const extra = snap.choices.filter((c) => choiceKind(c) === "topic" && !known.has(c.text.trim()));
  const topics = INTERVIEW_TOPICS.filter(
    (t) => !t.unlockVar || snap.asked[t.knot] || snap.choices.some((c) => c.text.trim() === t.choice),
  );
  return (
    <ul className={`choices ${className}`}>
      {onHub && (
        <li className="choices__topics">
          {topics.map((t) => {
            const open = snap.choices.find((c) => c.text.trim() === t.choice);
            return (
              <TopicButton
                key={t.knot}
                done={snap.asked[t.knot]}
                disabled={!open}
                onClick={open ? () => engine.choose(open.index) : undefined}
              >
                {t.label}
              </TopicButton>
            );
          })}
          {extra.map((c) => (
            <TopicButton key={c.index} onClick={() => engine.choose(c.index)}>
              {topicFromChoice(c.text)}
            </TopicButton>
          ))}
        </li>
      )}
      {rest.map((c, i) => (
        <li
          key={`${snap.beatId}-${c.index}`}
          className="choices__item"
          style={{ animationDelay: `${i * 70}ms` }}
        >
          <Option back={choiceKind(c) === "back"} onClick={() => engine.choose(c.index)}>
            {c.text.trim().replace(SPEAKER_PREFIX_RE, "").replace(WRAPPING_QUOTES_RE, "$1")}
          </Option>
        </li>
      ))}
      {onHub && topics.length < INTERVIEW_TOPICS.length && (
        <li className="choices__hint">More topics open up as you read the chart.</li>
      )}
    </ul>
  );
}

/** A short how-to note (10_Notification). */
export function Coach({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return (
    <p className={`coach ${className}`} role="note">
      {children}
    </p>
  );
}

/**
 * The conversation, laid out like a dating sim: one message at a time, always
 * starting at the same height, with the options under it.
 *
 *   Herbert         a box with his name on it
 *   you, thoughts   no box, straight over the scene (thoughts in italics)
 *
 * Tap anywhere (or Space / Enter) to finish the line or go on. A lone
 * "Continue" in the ink is never drawn as a button: it is the same tap.
 */
export function DialogueCard() {
  const { engine, snap, setSpeaking } = useGame();
  const line = snap.lines[snap.cursor];
  const { shown, rest, done, skip } = useTypewriter(line?.text ?? "", line?.id ?? 0);
  const isLast = snap.cursor >= snap.lines.length - 1;
  const onlyContinue = snap.choices.length === 1 && choiceKind(snap.choices[0]) === "continue";
  const hasOptions = snap.choices.length > 0 && !onlyContinue;
  const showChoices = isLast && done && hasOptions && !snap.nurse;
  const canGo = !done || !isLast || onlyContinue;
  const onHub = snap.choices.some((c) => choiceKind(c) === "topic");

  useEffect(() => {
    setSpeaking(line?.speaker === "herbert" && !done && !snap.nurse);
    return () => setSpeaking(false);
  }, [line?.speaker, done, snap.nurse, setSpeaking]);

  const onTap = () => {
    if (snap.nurse) return;
    if (!done) skip();
    else if (!isLast) engine.advanceLine();
    else if (onlyContinue) engine.choose(snap.choices[0].index);
  };

  useEffect(() => {
    const onKey = (ev: KeyboardEvent) => {
      if ((ev.key !== " " && ev.key !== "Enter") || ev.repeat || snap.nurse || !canGo) return;
      if ((ev.target as HTMLElement | null)?.closest("button, a, input")) return;
      ev.preventDefault();
      onTap();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  return (
    <>
      <div className={`dialogue__scrim ${onHub ? "dialogue__scrim--hub" : ""}`} />
      {canGo && !snap.nurse && (
        <button type="button" className="tapzone" aria-label="Go on" tabIndex={-1} onClick={onTap} />
      )}
      <section
        className={`dialogue ${canGo ? "dialogue--tappable" : ""} ${onHub ? "dialogue--hub" : ""}`}
        onClick={(ev) => {
          if (canGo && !(ev.target as HTMLElement).closest("button")) onTap();
        }}
      >
        {line && (
          <div
            key={line.id}
            className={`msg msg--${line.speaker} ${line.repeat ? "msg--annoyed" : ""}`}
            aria-live="polite"
          >
            {NAME[line.speaker] && <p className="msg__name">{NAME[line.speaker]}</p>}
            <p className="msg__text">
              {shown}
              <span className="msg__ghost">{rest}</span>
            </p>
            {!(isLast && hasOptions) && <TapCue show={done && canGo} />}
          </div>
        )}
        {onHub ? (
          // remounted when it appears, so the options still pop in
          <div key={`${snap.beatId}-${showChoices}`} className={`dialogue__hub ${showChoices ? "" : "is-waiting"}`}>
            <ChoiceList />
          </div>
        ) : (
          showChoices && (
            <ScrollArea key={snap.beatId}>
              <ChoiceList />
            </ScrollArea>
          )
        )}
      </section>
    </>
  );
}
