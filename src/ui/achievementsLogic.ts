// What the achievements cabinet says about each mark.

import {
  BIG_DAY,
  CENTURY,
  CENTURY_DAYS,
  COMEBACK_DEPTH,
  REGULAR_DAYS,
  RISE_RUN,
  type Achievement,
  type FeatId,
  type LifetimeStat,
} from '../core/analytics/achievements.ts';
import { dayText } from './crosshair.ts';

const FAMILY_NAMES = [
  'Bronze',
  'Silver',
  'Gold',
  'Platinum',
  'Diamond',
  'Champion',
  'Grand Champion',
  'Supersonic Legend',
] as const;

/** The CSS token suffix of each tier family, as in `--tier-diamond`. */
const FAMILY_TOKENS = [
  'bronze',
  'silver',
  'gold',
  'platinum',
  'diamond',
  'champion',
  'grand-champion',
  'supersonic',
] as const;

const FEATS: Record<FeatId, { title: string; how: string; glyph: string }> = {
  'big-day': { title: 'Big day', how: `Gain ${BIG_DAY} or more in a day`, glyph: '▲' },
  rise: { title: 'On a roll', how: `Rise ${RISE_RUN} days running`, glyph: '≫' },
  century: { title: 'Century', how: `Gain ${CENTURY} within ${CENTURY_DAYS} days`, glyph: 'C' },
  comeback: {
    title: 'Comeback',
    how: `Win back a peak after falling ${COMEBACK_DEPTH} below it`,
    glyph: '↺',
  },
  regular: { title: 'Regular', how: `Play on ${REGULAR_DAYS} days`, glyph: '◆' },
};

const STATS: Record<LifetimeStat, { noun: string; glyph: string }> = {
  wins: { noun: 'wins', glyph: 'W' },
  goals: { noun: 'goals', glyph: 'G' },
  assists: { noun: 'assists', glyph: 'A' },
  saves: { noun: 'saves', glyph: 'S' },
  mvps: { noun: 'MVPs', glyph: '★' },
};

const grouped = new Intl.NumberFormat('en-US');

export type AchievementItem = {
  id: string;
  title: string;
  /** How it is earned. */
  how: string;
  /** `12 Mar 2026`, `Before your first sync`, `62% there` or `Not yet`. */
  status: string;
  earned: boolean;
  /** The day the chart moves to; null when the mark has no day in the series. */
  date: string | null;
  /** One or two characters drawn in the badge. */
  glyph: string;
  /** The colour token of the badge, as in `--tier-diamond`; null uses the boost colour. */
  token: string | null;
};

function statusOf(mark: Achievement): string {
  if (mark.earned) return mark.date ? dayText(mark.date, false) : 'Before your first sync';
  if (mark.progress === null || mark.progress <= 0) return 'Not yet';
  // A mark that is not earned never reads as complete.
  return `${Math.min(99, Math.round(mark.progress * 100))}% there`;
}

function wording(mark: Achievement, playlist: string) {
  if (mark.kind === 'tier') {
    const index = (mark.family ?? 1) - 1;
    const name = FAMILY_NAMES[index] ?? 'Unknown';
    return {
      title: name,
      how: `Reach ${name} in ${playlist}`,
      glyph: name.charAt(0),
      token: FAMILY_TOKENS[index] ?? null,
    };
  }
  if (mark.kind === 'lifetime' && mark.stat && mark.target !== undefined) {
    const { noun, glyph } = STATS[mark.stat];
    const count = grouped.format(mark.target);
    return { title: `${count} ${noun}`, how: `${count} lifetime ${noun}`, glyph, token: null };
  }
  const feat = FEATS[mark.id as FeatId];
  return { title: feat.title, how: `${feat.how} in ${playlist}`, glyph: feat.glyph, token: null };
}

/** The cabinet's items, in the order the marks come. Lifetime marks have no day on the chart. */
export function achievementItems(
  marks: readonly Achievement[],
  playlist: string,
): AchievementItem[] {
  return marks.map((mark) => ({
    id: mark.id,
    ...wording(mark, playlist),
    status: statusOf(mark),
    earned: mark.earned,
    date: mark.kind === 'lifetime' ? null : mark.date,
  }));
}

/** `7 of 13 earned`. */
export function achievementCount(items: readonly AchievementItem[]): string {
  return `${items.filter((item) => item.earned).length} of ${items.length} earned`;
}
