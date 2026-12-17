// Splits of one playlist's day-to-day changes: by weekday, and on the day after a big day.

import { daysBetween } from './dates.ts';
import type { DailyChange } from './types.ts';

/** Days needed in a split before it is stated. */
export const SPLIT_DAYS_MIN = 3;
/** A change of this size or more is a big day. */
export const BIG_CHANGE = 20;

export type Split = { days: number; average: number };
export type WeekdaySplit = Split & {
  /** 0 is Monday. */
  weekday: number;
};

/** 1970-01-05 was a Monday. */
export const weekdayOf = (date: string): number => ((daysBetween('1970-01-05', date) % 7) + 7) % 7;

const split = (changes: readonly number[]): Split | null =>
  changes.length < SPLIT_DAYS_MIN
    ? null
    : { days: changes.length, average: changes.reduce((a, b) => a + b, 0) / changes.length };

/** The average change of the points on each weekday that has enough of them, Monday first. */
export function weekdaySplits(changes: readonly DailyChange[]): WeekdaySplit[] {
  return [0, 1, 2, 3, 4, 5, 6].flatMap((weekday) => {
    const found = split(changes.filter((c) => weekdayOf(c.date) === weekday).map((c) => c.change));
    return found ? [{ weekday, ...found }] : [];
  });
}

/** The average change of the point after a big rise, and after a big fall. */
export function afterBigDays(changes: readonly DailyChange[]): {
  afterRise: Split | null;
  afterFall: Split | null;
} {
  const next = (test: (change: number) => boolean) =>
    split(
      changes.flatMap((c, i) => {
        const following = changes[i + 1];
        return test(c.change) && following ? [following.change] : [];
      }),
    );
  return {
    afterRise: next((change) => change >= BIG_CHANGE),
    afterFall: next((change) => change <= -BIG_CHANGE),
  };
}
