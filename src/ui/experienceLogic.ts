// What the experience panel says: the level line and each season bar.

import type { Level, SeasonProgress } from '../core/analytics/experience.ts';
import { playlistName } from '../core/tracker/constants.ts';

const grouped = new Intl.NumberFormat('en-US');

/** A bar's length in percent, with a sliver at zero so the track never looks broken. */
export const barPercent = (progress: number) => Math.max(1, Math.round(progress * 100));

/** `2,345 lifetime wins · 55 of 220 to level 23`. */
export function levelLine(wins: number, level: Level): string {
  return `${grouped.format(wins)} lifetime wins · ${level.into} of ${level.needed} to level ${level.level + 1}`;
}

export type SeasonBar = {
  playlistId: number;
  name: string;
  /** `127 matches · 23 to 150`. */
  text: string;
  percent: number;
};

export function seasonBars(rows: readonly SeasonProgress[]): SeasonBar[] {
  return rows.map((row) => ({
    playlistId: row.playlistId,
    name: playlistName(row.playlistId),
    text: `${grouped.format(row.matches)} match${row.matches === 1 ? '' : 'es'} · ${row.target - row.matches} to ${grouped.format(row.target)}`,
    percent: barPercent(row.progress),
  }));
}
