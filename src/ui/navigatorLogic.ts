// The navigator's arithmetic: a window of calendar days inside the whole series, moved and
// resized by the mouse or the keyboard. Positions are day offsets from the first point.

import { addDays, daysBetween } from '../core/analytics/dates.ts';

export type DayWindow = { start: number; end: number };

/** The shortest window the navigator allows, in days. */
export const MIN_WINDOW_DAYS = 7;

export function clampWindow(win: DayWindow, total: number): DayWindow {
  const min = Math.min(MIN_WINDOW_DAYS, total);
  let start = win.start;
  let end = win.end;
  if (end - start < min) end = start + min;
  if (end > total) {
    start -= end - total;
    end = total;
  }
  if (start < 0) {
    end = Math.min(total, end - start);
    start = 0;
  }
  return { start, end };
}

/** A window as days from `first`, or null when the dates do not make a span. */
export function toWindow(first: string, from: string, to: string, total: number): DayWindow | null {
  if (total <= 0) return null;
  const win = clampWindow({ start: daysBetween(first, from), end: daysBetween(first, to) }, total);
  return win.end > win.start ? win : null;
}

export function windowDates(first: string, win: DayWindow): { from: string; to: string } {
  return { from: addDays(first, Math.round(win.start)), to: addDays(first, Math.round(win.end)) };
}

/** Slides the whole window, keeping its length. */
export function moveWindow(win: DayWindow, days: number, total: number): DayWindow {
  const length = win.end - win.start;
  const start = Math.min(Math.max(0, win.start + days), total - length);
  return { start, end: start + length };
}

/** Moves one edge, keeping the window inside the series and at least the minimum long. */
export function resizeWindow(
  win: DayWindow,
  edge: 'start' | 'end',
  days: number,
  total: number,
): DayWindow {
  const min = Math.min(MIN_WINDOW_DAYS, total);
  if (edge === 'start')
    return { start: Math.min(Math.max(0, win.start + days), win.end - min), end: win.end };
  return { start: win.start, end: Math.max(Math.min(total, win.end + days), win.start + min) };
}

export type NavKey = {
  key: string;
  shiftKey: boolean;
};

/** The step of one arrow key press: a tenth of the window, at least a day. */
export function keyStep(win: DayWindow): number {
  return Math.max(1, Math.round((win.end - win.start) / 10));
}

/**
 * What a key does: the arrow keys slide the window, shift and an arrow resize it (right widens
 * and left narrows, from the right edge), Home and End jump to the start and the end of the
 * series. Returns null for any other key.
 */
export function windowForKey(
  win: DayWindow,
  { key, shiftKey }: NavKey,
  total: number,
): DayWindow | null {
  const step = keyStep(win);
  if (key === 'Home') return moveWindow(win, -total, total);
  if (key === 'End') return moveWindow(win, total, total);
  if (key !== 'ArrowLeft' && key !== 'ArrowRight') return null;
  const sign = key === 'ArrowRight' ? 1 : -1;
  return shiftKey
    ? resizeWindow(win, 'end', sign * step, total)
    : moveWindow(win, sign * step, total);
}

/** Pixels for a day offset, on a track `width` wide holding `total` days. */
export function dayToX(day: number, total: number, width: number): number {
  return total <= 0 ? 0 : (day / total) * width;
}

export function xToDay(x: number, total: number, width: number): number {
  return width <= 0 ? 0 : Math.min(total, Math.max(0, (x / width) * total));
}
