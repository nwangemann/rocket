// What the "Where the time goes" panel shows for one season.

import type { Allocation } from '../core/analytics/allocation.ts';
import { playlistName, seasonLabel } from '../core/tracker/constants.ts';
import { signed, toneOf, type Tone } from './tilesLogic.ts';

const MINUS = '−';

export type AllocationBar = {
  playlistId: number;
  name: string;
  /** Width of the share bar, 0 to 100. */
  share: number;
  shareText: string;
  /** Length of the change bar from the middle, -100 to 100 of half the track; 0 when not known. */
  reach: number;
  changeText: string;
  perMatchText: string;
  tone: Tone;
};

/** Per match with one decimal and its sign: `+0.8`, `−0.4`, `0.0`. */
export function signedTenths(value: number): string {
  const text = Math.abs(value).toFixed(1);
  if (value > 0) return `+${text}`;
  if (value < 0) return `${MINUS}${text}`;
  return text;
}

function matchesText(n: number): string {
  return `${n} ${n === 1 ? 'match' : 'matches'}`;
}

/** One bar pair per playlist; the change bars share one scale, the largest change filling half the track. */
export function allocationBars(result: Allocation): AllocationBar[] {
  const largest = Math.max(0, ...result.rows.map((row) => Math.abs(row.change ?? 0)));
  return result.rows.map((row) => ({
    playlistId: row.playlistId,
    name: playlistName(row.playlistId),
    share: row.share,
    shareText: `${row.share}% · ${matchesText(row.matches)}`,
    reach: row.change === null || largest === 0 ? 0 : (row.change / largest) * 100,
    changeText: row.change === null ? '—' : signed(row.change),
    perMatchText: row.perMatch === null ? '—' : `${signedTenths(row.perMatch)} / match`,
    tone: row.change === null ? 'neutral' : toneOf(row.change),
  }));
}

/** The line shown instead of the bars with fewer than two playlists; null with two or more. */
export function allocationLine(result: Allocation): string | null {
  if (result.rows.length >= 2) return null;
  const row = result.rows[0];
  if (!row) return `No ranked matches in ${seasonLabel(result.season)}.`;
  const all = `All ${matchesText(row.matches)} in ${seasonLabel(result.season)} were ${playlistName(row.playlistId)}`;
  if (row.change === null || row.perMatch === null) return `${all}.`;
  return `${all}: ${signed(row.change)}, ${signedTenths(row.perMatch)} per match.`;
}
