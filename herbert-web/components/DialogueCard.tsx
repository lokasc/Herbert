"use client";

import { useEffect, useState } from "react";
import { useGame } from "./GameContext";
import { NavButton, ReplyButton, TopicButton } from "./Buttons";
import { ScrollArea } from "./ScrollArea";
import { useTypewriter } from "@/hooks/useTypewriter";
import { INTERVIEW_TOPICS, topicFromChoice } from "@/lib/game/content";
import type { Choice, Line } from "@/lib/game/types";

/**
 * What a choice is, which decides how it is drawn: a topic (tag), something the
 * player says (reply), or a way to go on / back / do something (arrow).
 */
export function choiceKind(c: Choice) {
  const t = c.text.trim().toLowerCase();
  if (c.tags.includes("checkchartagain")) return "chart";
  if (t === "continue") return "continue";
  if (t.startsWith("return")) return "back";
  if (topicFromChoice(c.text)) return "topic";
  return SPOKEN_RE.test(c.text.trim()) ? "reply" : "action";
}

const WRAPPING_QUOTES_RE = /^["“]([\s\S]*)["”]$/;
/** Choices the player says out loud are quoted in the ink; actions ("Begin examination") are not. */
const SPOKEN_RE = /^["“]/;

/**
 * The ink choices, one look per role: hub topics are tan tags (one per line,
 * above the rest), spoken lines are green reply buttons, and everything else
 * (Continue, Return, "Review the chart", "Begin examination") is handwriting
 * with a painted arrow.
 */
export function ChoiceList({ className = "" }: { className?: string }) {
  const { engine, snap } = useGame();
  const onHub = snap.choices.some((c) => choiceKind(c) === "topic");
  const rest = snap.choices.filter((c) => choiceKind(c) !== "topic");
  // The four symptom topics are always on the hub (to pick, or ticked once
  // asked). The chart-linked ones join when their chart row is read, and a note
  // says more are coming. Any topic the ink offers that this list doesn't know
  // still shows up.
  const known = new Set(INTERVIEW_TOPICS.map((t) => t.choice));
  const extra = snap.choices.filter((c) => choiceKind(c) === "topic" && !known.has(c.text.trim()));
  const isShown = (t: (typeof INTERVIEW_TOPICS)[number]) =>
    !t.fromChart || snap.asked[t.knot] || snap.choices.some((c) => c.text.trim() === t.choice);
  const waiting = INTERVIEW_TOPICS.some((t) => !isShown(t));
  return (
    <ul className={`choices ${className}`}>
      {onHub && (
        <li className="choices__topics" key={`${snap.beatId}-topics`}>
          {INTERVIEW_TOPICS.filter(isShown).map((t) => {
            const open = snap.choices.find((c) => c.text.trim() === t.choice);
            return open ? (
              <TopicButton key={t.knot} onClick={() => engine.choose(open.index)}>
                {t.label}
              </TopicButton>
            ) : (
              <TopicButton key={t.knot} disabled seen={snap.asked[t.knot]}>
                {t.label}
              </TopicButton>
            );
          })}
          {extra.map((c) => (
            <TopicButton key={c.index} onClick={() => engine.choose(c.index)}>
              {topicFromChoice(c.text)}
            </TopicButton>
          ))}
          {waiting && <p className="choices__hint">More topics open up as you read the chart.</p>}
        </li>
      )}
      {rest.map((c, i) => {
        const kind = choiceKind(c);
        const pick = () => engine.choose(c.index);
        return (
          <li
            key={`${snap.beatId}-${c.index}`}
            className={`choices__item choices__item--${kind}`}
            style={{ animationDelay: `${120 + i * 55}ms` }}
          >
            {kind === "reply" ? (
              <ReplyButton onClick={pick}>{c.text.trim().replace(WRAPPING_QUOTES_RE, "$1")}</ReplyButton>
            ) : (
              <NavButton onClick={pick} dir={kind === "back" ? "back" : "forward"}>
                {c.text.trim()}
              </NavButton>
            )}
          </li>
        );
      })}
    </ul>
  );
}

/** The red tag naming the topic being discussed (16_Selected_Topic_Header). */
export function TopicHeader({ text }: { text: string }) {
  return (
    <p className="topic" key={text}>
      <span className="topic__text">{text}</span>
    </p>
  );
}

/**
 * Brings its content in gently: the space opens first (so what is already in
 * the folder eases up instead of jumping), then the choices fade in on top.
 */
function Reveal({ children }: { children: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  const [settled, setSettled] = useState(false);
  useEffect(() => {
    const id = setTimeout(() => setOpen(true), 30);
    return () => clearTimeout(id);
  }, []);
  return (
    <div
      className={`reveal ${open ? "is-open" : ""} ${settled ? "is-settled" : ""}`}
      onTransitionEnd={(ev) => ev.target === ev.currentTarget && setSettled(true)}
    >
      <div className="reveal__inner">{children}</div>
    </div>
  );
}

/** A short how-to note in the info panel (10_Notification). */
export function Coach({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return (
    <p className={`coach ${className}`} role="note">
      {children}
    </p>
  );
}

/** What the intro tells the player to do next, as they go through the first conversation. */
function introHint(done: boolean, isLast: boolean, choices: Choice[], speaker?: string) {
  if (!done) return "Tap the message to show all of it.";
  if (!isLast) return speaker === "herbert" ? "Tap Herbert's message to go on." : "Tap your message to go on.";
  if (choices.some((c) => choiceKind(c) === "reply")) return "Tap a reply to say it.";
  if (choices.some((c) => choiceKind(c) === "topic")) return "Tap a topic to ask about it.";
  if (choices.length) return "Tap the arrow to go on.";
  return "";
}

type Typing = { shown: string; rest: string; done: boolean; isLast: boolean; onTap: () => void };

const NAME: Record<string, string> = { herbert: "Herbert", player: "You" };

/**
 * One spoken line under its speaker's name (the narrator has none). When it is
 * the line currently being typed it is a button (tap to finish it, or to go
 * on); otherwise it is plain, finished text.
 */
function Said({ line, typing }: { line: Line; typing?: Typing }) {
  const who = line.speaker;
  const cls = `say say--${who}`;
  return (
    <div className={`turn turn--${who}`}>
      {NAME[who] && <span className={`name name--${who}`}>{NAME[who]}</span>}
      {typing ? (
        <button
          type="button"
          className={`${cls} ${line.repeat ? "say--annoyed" : ""}`}
          onClick={typing.onTap}
          disabled={typing.done && typing.isLast}
          aria-live="polite"
        >
          {typing.shown}
          <span className="say__ghost">{typing.rest}</span>
          {typing.done && !typing.isLast && (
            <img className="say__more" src="/assets/ui/arrow-down.webp" alt="More" draggable={false} />
          )}
        </button>
      ) : (
        <p className={cls}>{line.text}</p>
      )}
    </div>
  );
}

/**
 * The conversation, split by who is talking (the same everywhere in the game):
 *
 *   top of the screen   Herbert, in the speech bubble (the nurse is a modal on top)
 *   the paper folder    YOU: the narrator's prompt, what you just said, and
 *                       what you can say or do next
 *
 * You ask at the bottom and he answers at the top; when he answers, his
 * bubble is new and your line stays in the folder. The folder holds the topics
 * (all of them, always) and the replies. The opening conversation (intro) is
 * the same, with a how-to note that follows the player's first taps.
 */
export function DialogueCard() {
  const { engine, snap, setSpeaking } = useGame();
  const cur = snap.lines[snap.cursor];
  const { shown, rest, done, skip } = useTypewriter(cur?.text ?? "", cur?.id ?? 0);
  const isLast = snap.cursor >= snap.lines.length - 1;
  const showChoices = isLast && done && snap.choices.length > 0 && !snap.nurse;

  useEffect(() => {
    setSpeaking(cur?.speaker === "herbert" && !done && !snap.nurse);
    return () => setSpeaking(false);
  }, [cur?.speaker, done, snap.nurse, setSpeaking]);

  // Tap the line being typed to finish it / show the next one. Choices,
  // Continue included, only fire from their own buttons.
  const onTap = () => {
    if (!done) skip();
    else if (!isLast) engine.advanceLine();
  };
  const typing: Typing = { shown, rest, done, isLast, onTap };

  // What has been said in this conversation, up to the line on screen.
  const seen = new Set<number>();
  const thread = [...snap.transcript, ...snap.lines.slice(0, snap.cursor + 1)].filter((l) => !seen.has(l.id) && seen.add(l.id));
  const lastOf = (who: Line["speaker"]) => thread.map((l) => l.speaker).lastIndexOf(who);
  const iYou = lastOf("player");
  const iHerbert = lastOf("herbert");
  // His bubble clears when you speak, and fills again when he answers.
  const herbert = iHerbert > iYou ? thread[iHerbert] : undefined;
  const yours = iYou >= 0 ? thread[iYou] : undefined;
  const note = cur?.speaker === "narrator" ? cur : undefined;
  const live = (l?: Line) => (l && cur && l.id === cur.id ? typing : undefined);

  const hint = snap.intro ? introHint(done, isLast, snap.choices, cur?.speaker) : "";
  const hasFolder = !!(note || yours || showChoices);
  const onHub = snap.choices.some((c) => choiceKind(c) === "topic");
  const advancing = !done || !isLast;

  // Space / Enter go on too, for clicking through quickly.
  useEffect(() => {
    const onKey = (ev: KeyboardEvent) => {
      if ((ev.key !== " " && ev.key !== "Enter") || ev.repeat || snap.nurse) return;
      if ((ev.target as HTMLElement | null)?.closest("button, a, input")) return;
      if (advancing) {
        ev.preventDefault();
        onTap();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  return (
    <>
      {/* Tap anywhere to finish a line or go on; the choices only fire from their own buttons. */}
      {advancing && !snap.nurse && <button type="button" className="tapzone" aria-label="Go on" tabIndex={-1} onClick={onTap} />}
      {herbert && <Said key={herbert.id} line={herbert} typing={live(herbert)} />}
      {hasFolder && (
        <section
          className={`card card--folder card--choices ${snap.topic ? "card--topic" : ""}`}
          onClick={(ev) => {
            if (advancing && !(ev.target as HTMLElement).closest("button")) onTap();
          }}
        >
          {snap.topic && <TopicHeader text={snap.topic} />}
          <ScrollArea stick={!onHub}>
            <div className={`folder ${onHub ? "folder--hub" : ""}`}>
              {note && <Said key={note.id} line={note} typing={live(note)} />}
              {yours && <Said key={yours.id} line={yours} typing={live(yours)} />}
              {hint && (
                <Coach className="coach--step" key={hint}>
                  {hint}
                </Coach>
              )}
              {showChoices && (
                <Reveal key={snap.beatId}>
                  <ChoiceList />
                </Reveal>
              )}
            </div>
          </ScrollArea>
        </section>
      )}
    </>
  );
}
