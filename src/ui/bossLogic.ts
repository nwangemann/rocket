// What the boss fights panel says about each boss.

import type { Boss } from '../core/analytics/bossFights.ts';
import { tierName } from '../core/tracker/constants.ts';
import { dayText } from './crosshair.ts';

export type BossItem = {
  tierId: number;
  /** The tier's name: `Champion I`. */
  title: string;
  beaten: boolean;
  /** `Fell on 12 Mar 2026`, `At the gate now` or `Still standing`. */
  status: string;
  /** `First try`, `After 2 failed attempts`, `2 failed attempts, the last on 4 Mar 2026`. */
  attempts: string;
  /** The day the chart moves to: the fall, or the latest failed attempt; null with neither. */
  date: string | null;
};

const count = (n: number) => `${n} failed attempt${n === 1 ? '' : 's'}`;

function attemptsText(boss: Boss): string {
  if (boss.fellOn !== null)
    return boss.attempts === 0 ? 'First try' : `After ${count(boss.attempts)}`;
  if (boss.attempts === 0) return 'No failed attempt yet';
  const last = boss.lastAttempt ? `, the last on ${dayText(boss.lastAttempt, false)}` : '';
  return `${count(boss.attempts)}${last}`;
}

function statusOf(boss: Boss): string {
  if (boss.fellOn !== null) return `Fell on ${dayText(boss.fellOn, false)}`;
  return boss.atGate ? 'At the gate now' : 'Still standing';
}

/** The panel's items, highest tier first: the boss that stands, then the fallen ones. */
export function bossItems(bosses: readonly Boss[]): BossItem[] {
  return bosses.toReversed().map((boss) => ({
    tierId: boss.tierId,
    title: tierName(boss.tierId),
    beaten: boss.fellOn !== null,
    status: statusOf(boss),
    attempts: attemptsText(boss),
    date: boss.fellOn ?? boss.lastAttempt,
  }));
}

/** `7 of 8 beaten`. */
export function bossCount(items: readonly BossItem[]): string {
  return `${items.filter((item) => item.beaten).length} of ${items.length} beaten`;
}
