"use client";

import { useDelayedPress } from "@/hooks/useDelayedPress";

/*
 * Two buttons, both with a short "pressed" beat before firing so the pick reads:
 *   Option       something the player says or does (every choice in the game)
 *   TopicButton  tan tag (14 -> 16), for the exam's zoom controls
 */

/**
 * One option, as in a dating sim: a full-width paper strip, text on the right.
 * `back` leads out of where you are; `done` ticks a topic already asked.
 */
export function Option({
  children,
  onClick,
  back = false,
  done = false,
  disabled = false,
}: {
  children: React.ReactNode;
  onClick?: () => void;
  back?: boolean;
  done?: boolean;
  disabled?: boolean;
}) {
  const { pressed, press } = useDelayedPress(onClick ?? (() => {}));
  return (
    <button
      type="button"
      disabled={disabled}
      className={`option ${back ? "option--back" : ""} ${done ? "is-done" : ""} ${pressed ? "is-pressed" : ""}`}
      onClick={press}
    >
      {done && (
        <span className="option__tick" aria-label="asked">
          ✓
        </span>
      )}
      {children}
    </button>
  );
}

/** A tan tag (14_Topic_Button) that turns red (16) as it is pressed. */
export function TopicButton({ children, onClick }: { children: React.ReactNode; onClick: () => void }) {
  const { pressed, press } = useDelayedPress(onClick, 300);
  return (
    <button type="button" className={`topicbtn ${pressed ? "is-pressed" : ""}`} onClick={press}>
      <span className="topicbtn__text">{children}</span>
    </button>
  );
}
