"use client";

import { useCallback, useLayoutEffect, useRef, useState } from "react";

/** How close to the end still counts as "reading the newest message". */
const BOTTOM_SLACK = 12;

/**
 * A scrolling section with the painted scrollbar (15_Scrollbar art) and the
 * up/down arrows (18_Arrow art). The native scrollbar is hidden; wheel, touch
 * and keyboard scrolling still work on the view itself.
 *
 * `stick`: keep the view pinned to the bottom while content grows (the message
 * log), unless the player has scrolled up to reread.
 */
export function ScrollArea({
  className = "",
  viewClassName = "",
  stick = false,
  children,
}: {
  className?: string;
  viewClassName?: string;
  stick?: boolean;
  children: React.ReactNode;
}) {
  const view = useRef<HTMLDivElement>(null);
  const content = useRef<HTMLDivElement>(null);
  const track = useRef<HTMLDivElement>(null);
  const atBottom = useRef(true);
  const [m, setM] = useState({ top: 0, height: 1, client: 1 });

  const measure = useCallback(() => {
    const v = view.current;
    if (!v) return;
    atBottom.current = v.scrollTop + v.clientHeight >= v.scrollHeight - BOTTOM_SLACK;
    setM((o) =>
      o.top === v.scrollTop && o.height === v.scrollHeight && o.client === v.clientHeight
        ? o
        : { top: v.scrollTop, height: v.scrollHeight, client: v.clientHeight },
    );
  }, []);

  useLayoutEffect(() => {
    const v = view.current;
    const c = content.current;
    if (!v || !c) return;
    const ro = new ResizeObserver(() => {
      if (stick && atBottom.current) v.scrollTop = v.scrollHeight;
      measure();
    });
    ro.observe(v);
    ro.observe(c);
    if (stick) v.scrollTop = v.scrollHeight;
    measure();
    return () => ro.disconnect();
  }, [stick, measure]);

  const overflow = m.height > m.client + 1;
  const thumbH = overflow ? Math.max(12, (m.client / m.height) * 100) : 100;
  const thumbTop = overflow ? (m.top / (m.height - m.client)) * (100 - thumbH) : 0;

  const scrollByPage = (dir: 1 | -1) =>
    view.current?.scrollBy({ top: dir * m.client * 0.6, behavior: "smooth" });

  /** Drag the thumb, or press the track to jump there. */
  const onTrackDown = (e: React.PointerEvent) => {
    const t = track.current;
    const v = view.current;
    if (!t || !v) return;
    e.preventDefault();
    const rect = t.getBoundingClientRect();
    const range = v.scrollHeight - v.clientHeight;
    const thumbPx = (thumbH / 100) * rect.height;
    const onThumb = (e.target as HTMLElement).classList.contains("scrollbar__thumb");
    if (!onThumb) {
      // Centre the thumb on the pointer, then keep dragging from there.
      const frac = (e.clientY - rect.top - thumbPx / 2) / (rect.height - thumbPx);
      v.scrollTop = Math.min(1, Math.max(0, frac)) * range;
    }
    const startY = e.clientY;
    const startTop = v.scrollTop;
    const move = (ev: PointerEvent) => {
      v.scrollTop = startTop + ((ev.clientY - startY) / (rect.height - thumbPx)) * range;
    };
    const up = () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
  };

  return (
    <div className={`scrollarea ${overflow ? "has-overflow" : ""} ${className}`}>
      <div ref={view} className={`card__scroll ${viewClassName}`} onScroll={measure}>
        {/* entry animations slide content, which counts as overflow until they end */}
        <div ref={content} onAnimationEnd={measure}>
          {children}
        </div>
      </div>
      {overflow && (
        <div className="scrollbar" onClick={(e) => e.stopPropagation()}>
          <button
            type="button"
            className="scrollbar__arrow"
            aria-label="Scroll up"
            disabled={m.top <= 0}
            onClick={() => scrollByPage(-1)}
          >
            <img src="/assets/ui/arrow-up.webp" alt="" draggable={false} />
          </button>
          <div ref={track} className="scrollbar__track" onPointerDown={onTrackDown}>
            <div className="scrollbar__thumb" style={{ top: `${thumbTop}%`, height: `${thumbH}%` }} />
          </div>
          <button
            type="button"
            className="scrollbar__arrow"
            aria-label="Scroll down"
            disabled={m.top + m.client >= m.height - 1}
            onClick={() => scrollByPage(1)}
          >
            <img src="/assets/ui/arrow-down.webp" alt="" draggable={false} />
          </button>
        </div>
      )}
    </div>
  );
}
