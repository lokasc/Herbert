"use client";

import { useDelayedPress } from "@/hooks/useDelayedPress";

/*
 * The game's buttons, one per role (art from the Drive UI folder):
 *   TopicButton  tan tag (14 -> 16)   pick something to ask about or look at
 *   ReplyButton  green paper (17)     something the player says out loud
 *   NavButton    script text + arrow  (18) go on / go back / take an action
 * Scene tags and the chart clipboard (Overlays) switch between rooms.
 * All of them show a short "pressed" beat before firing, so the pick reads.
 */

/**
 * A topic on the interview hub or a row on the chart (14_Topic_Button): a tan
 * tag, always one line, that turns into the red selected-topic tag (16) as it
 * is picked. `seen` ticks the ones already opened. `disabled` is a topic that
 * was already asked (`seen`).
 */
export function TopicButton({
  children,
  onClick,
  seen = false,
  disabled = false,
}: {
  children: React.ReactNode;
  onClick?: () => void;
  seen?: boolean;
  disabled?: boolean;
}) {
  const { pressed, press } = useDelayedPress(onClick ?? (() => {}), 300);
  return (
    <button
      type="button"
      disabled={disabled}
      className={`topicbtn ${seen ? "is-seen" : ""} ${pressed ? "is-pressed" : ""}`}
      onClick={press}
    >
      <span className="topicbtn__text">{children}</span>
      {seen && (
        <span className="topicbtn__tick" aria-label="seen">
          ✓
        </span>
      )}
    </button>
  );
}

/**
 * A reply the player can say (17_Reply art): green paper button with
 * default / hover / pressed states.
 */
export function ReplyButton({ children, onClick }: { children: React.ReactNode; onClick: () => void }) {
  const { pressed, press } = useDelayedPress(onClick);
  return (
    <button type="button" className={`reply ${pressed ? "is-pressed" : ""}`} onClick={press}>
      {children}
    </button>
  );
}

/**
 * Moving on or back, or doing something that isn't speech ("Continue", "Begin
 * examination", "Return to patient"): handwriting with the painted arrow
 * (18_Arrow) after it (forward) or before it (back).
 */
export function NavButton({
  children,
  onClick,
  dir = "forward",
}: {
  children: React.ReactNode;
  onClick: () => void;
  dir?: "forward" | "back";
}) {
  const { pressed, press } = useDelayedPress(onClick);
  return (
    <button type="button" className={`nav nav--${dir} ${pressed ? "is-pressed" : ""}`} onClick={press}>
      <span className="nav__text">{children}</span>
    </button>
  );
}
