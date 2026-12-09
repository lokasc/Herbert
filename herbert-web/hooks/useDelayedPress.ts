"use client";

import { useEffect, useRef, useState } from "react";

/**
 * Shows a button as pressed for `delay` ms before firing `onClick`, so the
 * player sees their selection land. Repeat clicks while pressed are ignored.
 */
export function useDelayedPress(onClick: () => void, delay = 240) {
  const [pressed, setPressed] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
    },
    [],
  );

  const press = () => {
    if (pressed) return;
    setPressed(true);
    timer.current = setTimeout(() => {
      setPressed(false);
      onClick();
    }, delay);
  };

  return { pressed, press };
}
