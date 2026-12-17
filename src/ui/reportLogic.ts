// The session report card as text: one line per playlist that moved and one per lifetime count.

import type { LifetimeStat } from '../core/analytics/perMatch.ts';
import type { ReportLifetime, SessionReport } from '../core/analytics/sessionReport.ts';
import { playlistName } from '../core/tracker/constants.ts';
import { resultSourceText } from './dayLogic.ts';
import { timeText } from './syncLogic.ts';
import { signed, streakOf, toneOf, type Streak, type Tone } from './tilesLogic.ts';

/** The `localStorage` key that holds the sync id of the dismissed report. */
export const DISMISSED_KEY = 'rocket.report.dismissed';

export const NOTHING_MOVED = 'No matches since the last sync.';

export type ReportPlaylistView = {
  id: number;
  name: string;
  /** `+18`; null when either rating is unknown. */
  change: string | null;
  tone: Tone;
  /** `6 matches`; null when not known. */
  matches: string | null;
  /** `4–2`; null without a result. */
  result: string | null;
  /** `estimated`, `from match results`, `from lifetime wins`. */
  source: string | null;
  /** `Diamond II div 3 → Diamond III div 1`; null when the rank did not change. */
  rank: string | null;
  streak: Streak | null;
};

export type ReportView = {
  /** `2026-12-16 19:05, against 2026-12-15 18:40`. */
  when: string;
  /** Set when nothing moved. */
  empty: string | null;
  playlists: ReportPlaylistView[];
  lifetime: string[];
};

const NOUNS: Record<LifetimeStat, [one: string, many: string]> = {
  wins: ['win', 'wins'],
  goals: ['goal', 'goals'],
  assists: ['assist', 'assists'],
  saves: ['save', 'saves'],
  shots: ['shot', 'shots'],
  mvps: ['MVP', 'MVPs'],
};

const plural = (count: number, [one, many]: readonly [string, string]) =>
  `${count} ${Math.abs(count) === 1 ? one : many}`;

const rateText = (rate: number) => rate.toFixed(1);

/** "9 goals in 6 matches, 1.5 a match, above your 1.1". */
export function lifetimeLine(line: ReportLifetime): string {
  const count = plural(line.change, NOUNS[line.stat]);
  if (line.matches === null || line.matches <= 0 || line.rate === null) return count;
  const base = `${count} in ${plural(line.matches, ['match', 'matches'])}, ${rateText(line.rate)} a match`;
  if (line.rate30 === null || line.comparison === null) return base;
  const word = line.comparison === 'same' ? 'same as' : line.comparison;
  return `${base}, ${word} your ${rateText(line.rate30)}`;
}

export function reportView(report: SessionReport, timeZone?: string): ReportView {
  const playlists = report.playlists.map((p): ReportPlaylistView => ({
    id: p.playlistId,
    name: playlistName(p.playlistId),
    change: p.change === null ? null : signed(p.change),
    tone: p.change === null ? 'neutral' : toneOf(p.change),
    matches: p.matches === null ? null : plural(p.matches, ['match', 'matches']),
    result: p.result && p.result.source !== 'none' ? `${p.result.wins}–${p.result.losses}` : null,
    source: p.result ? resultSourceText({ date: '', ...p.result }) : null,
    rank: p.rank ? `${p.rank.from.label} → ${p.rank.to.label}` : null,
    streak: streakOf(p.streak),
  }));
  return {
    when: `${timeText(report.receivedAt, timeZone)}, against ${timeText(report.previousReceivedAt, timeZone)}`,
    empty: playlists.length === 0 ? NOTHING_MOVED : null,
    playlists,
    lifetime: report.lifetime.map(lifetimeLine),
  };
}

/** Whether the latest report shows: its sync is not the one stored as dismissed. */
export function showLatest(report: SessionReport | null, dismissed: string | null): boolean {
  return report !== null && dismissed !== String(report.syncId);
}
