import { useEffect, useState } from 'react';
import { countText, parseCount } from './countUp.ts';

export const COUNT_UP_MS = 600;

export function prefersReducedMotion(): boolean {
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/**
 * The text to show while a number counts up to `text` over 600 ms, from zero, each time the text
 * changes. Text that is not a whole number, and users who prefer reduced motion, get it at once.
 */
export function useCountUp(text: string): string {
  const [state, setState] = useState({ text, progress: 0 });
  const animated = parseCount(text) !== null && !prefersReducedMotion();

  useEffect(() => {
    if (!animated) return;
    let frame = 0;
    let start: number | null = null;
    const step = (now: number) => {
      start ??= now;
      const progress = Math.min(1, (now - start) / COUNT_UP_MS);
      setState({ text, progress });
      if (progress < 1) frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [text, animated]);

  if (!animated) return text;
  return countText(text, state.text === text ? state.progress : 0);
}
