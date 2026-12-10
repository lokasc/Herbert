"use client";

import { useDelayedPress } from "@/hooks/useDelayedPress";

/*
 * Three buttons, all with a short "pressed" beat before firing so the pick reads:
 *   Option       something the player says or does
 *   TopicButton  tan tag (14 -> 16): an interview topic
 *   Marker       highlighter-pen text: the quiz
 */

/**
 * One option, as in a dating sim: a full-width strip. `back` and `forward` move
 * through the game (arrow before or after); on the chart sheet they are plain
 * writing, all alike.
 */
export function Option({
  children,
  onClick,
  back = false,
  forward = false,
}: {
  children: React.ReactNode;
  onClick: () => void;
  back?: boolean;
  forward?: boolean;
}) {
  const { pressed, press } = useDelayedPress(onClick);
  return (
    <button
      type="button"
      className={`option ${back ? "option--back" : ""} ${forward ? "option--forward" : ""} ${pressed ? "is-pressed" : ""}`}
      onClick={press}
    >
      {children}
    </button>
  );
}

/**
 * A tan tag (14_Topic_Button) that turns red (16) as it is pressed. `done` ticks
 * a topic already asked; `disabled` is one that can't be picked again.
 */
export function TopicButton({
  children,
  onClick,
  done = false,
  disabled = false,
}: {
  children: React.ReactNode;
  onClick?: () => void;
  done?: boolean;
  disabled?: boolean;
}) {
  const { pressed, press } = useDelayedPress(onClick ?? (() => {}), 300);
  return (
    <button type="button" disabled={disabled} className={`topicbtn ${pressed ? "is-pressed" : ""}`} onClick={press}>
      <span className="topicbtn__text">{children}</span>
      {done && (
        <span className="topicbtn__tick" aria-label="asked">
          ✓
        </span>
      )}
    </button>
  );
}

/** Plain words that a highlighter stroke sweeps behind on hover, and deepens on press. */
export function Marker({ children, onClick }: { children: React.ReactNode; onClick: () => void }) {
  const { pressed, press } = useDelayedPress(onClick);
  return (
    <button type="button" className={`marker ${pressed ? "is-pressed" : ""}`} onClick={press}>
      <span className="marker__text">{children}</span>
    </button>
  );
}
