import { describe, expect, it } from 'vitest';
import {
  clampWindow,
  dayToX,
  keyStep,
  moveWindow,
  resizeWindow,
  toWindow,
  windowDates,
  windowForKey,
  xToDay,
} from './navigatorLogic.ts';

const TOTAL = 100;

describe('toWindow and windowDates', () => {
  it('turns dates into day offsets and back', () => {
    const win = toWindow('2026-01-01', '2026-01-11', '2026-02-10', 100);
    expect(win).toEqual({ start: 10, end: 40 });
    expect(windowDates('2026-01-01', win!)).toEqual({ from: '2026-01-11', to: '2026-02-10' });
  });

  it('clamps to the series and is null with no span', () => {
    expect(toWindow('2026-01-01', '2025-12-01', '2026-06-01', 100)).toEqual({ start: 0, end: 100 });
    expect(toWindow('2026-01-01', '2026-01-01', '2026-01-01', 0)).toBeNull();
  });
});

describe('clampWindow', () => {
  it('keeps a window inside the series and at least seven days long', () => {
    expect(clampWindow({ start: 95, end: 120 }, TOTAL)).toEqual({ start: 75, end: 100 });
    expect(clampWindow({ start: -10, end: 20 }, TOTAL)).toEqual({ start: 0, end: 30 });
    expect(clampWindow({ start: 50, end: 51 }, TOTAL)).toEqual({ start: 50, end: 57 });
  });
});

describe('moveWindow and resizeWindow', () => {
  it('slides without changing the length, and stops at the ends', () => {
    expect(moveWindow({ start: 10, end: 40 }, 5, TOTAL)).toEqual({ start: 15, end: 45 });
    expect(moveWindow({ start: 10, end: 40 }, -50, TOTAL)).toEqual({ start: 0, end: 30 });
    expect(moveWindow({ start: 60, end: 90 }, 50, TOTAL)).toEqual({ start: 70, end: 100 });
  });

  it('moves one edge and never passes the other or the ends', () => {
    expect(resizeWindow({ start: 10, end: 40 }, 'start', -4, TOTAL)).toEqual({ start: 6, end: 40 });
    expect(resizeWindow({ start: 10, end: 40 }, 'start', 100, TOTAL)).toEqual({
      start: 33,
      end: 40,
    });
    expect(resizeWindow({ start: 10, end: 40 }, 'end', 100, TOTAL)).toEqual({
      start: 10,
      end: 100,
    });
    expect(resizeWindow({ start: 10, end: 40 }, 'end', -100, TOTAL)).toEqual({
      start: 10,
      end: 17,
    });
  });
});

describe('windowForKey', () => {
  const win = { start: 20, end: 60 };

  it('steps by a tenth of the window', () => {
    expect(keyStep(win)).toBe(4);
    expect(keyStep({ start: 0, end: 7 })).toBe(1);
  });

  it('slides with the arrows and resizes with shift', () => {
    expect(windowForKey(win, { key: 'ArrowRight', shiftKey: false }, TOTAL)).toEqual({
      start: 24,
      end: 64,
    });
    expect(windowForKey(win, { key: 'ArrowLeft', shiftKey: false }, TOTAL)).toEqual({
      start: 16,
      end: 56,
    });
    expect(windowForKey(win, { key: 'ArrowRight', shiftKey: true }, TOTAL)).toEqual({
      start: 20,
      end: 64,
    });
    expect(windowForKey(win, { key: 'ArrowLeft', shiftKey: true }, TOTAL)).toEqual({
      start: 20,
      end: 56,
    });
  });

  it('jumps with Home and End and ignores other keys', () => {
    expect(windowForKey(win, { key: 'Home', shiftKey: false }, TOTAL)).toEqual({
      start: 0,
      end: 40,
    });
    expect(windowForKey(win, { key: 'End', shiftKey: false }, TOTAL)).toEqual({
      start: 60,
      end: 100,
    });
    expect(windowForKey(win, { key: 'a', shiftKey: false }, TOTAL)).toBeNull();
  });
});

describe('dayToX and xToDay', () => {
  it('map days to pixels and back, clamped', () => {
    expect(dayToX(25, 100, 400)).toBe(100);
    expect(xToDay(100, 100, 400)).toBe(25);
    expect(xToDay(-10, 100, 400)).toBe(0);
    expect(xToDay(900, 100, 400)).toBe(100);
    expect(dayToX(5, 0, 400)).toBe(0);
  });
});
