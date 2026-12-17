// What the player card shows, as plain data: the painter only draws it.

import type { CharacterSheet } from '../core/analytics/character.ts';
import type { DailyPoint } from '../core/analytics/types.ts';
import type { SeasonMarker } from '../core/api/types.ts';
import { playlistName, seasonLabel } from '../core/tracker/constants.ts';
import { ATTRIBUTE_NAMES, characterView } from './characterLogic.ts';
import { dayText } from './crosshair.ts';
import { rankText } from './tilesLogic.ts';

export type CardInput = {
  /** The player's name; null when the app has none. */
  player: string | null;
  playlistId: number;
  points: readonly Pick<DailyPoint, 'date' | 'rating' | 'tierId' | 'divisionId'>[];
  /** The selected playlist's results by date. */
  results: readonly { date: string; wins: number; losses: number }[];
  seasonMarkers: readonly SeasonMarker[];
  /** The latest snapshot of the playlist; null without one. */
  snapshot: {
    season: number | null;
    matchesPlayed: number | null;
    seasonPeak: number | null;
  } | null;
  /** The character sheet; null while it has too little to go on. */
  sheet: CharacterSheet | null;
};

export type CardData = {
  player: string;
  playlist: string;
  rating: string;
  rank: string;
  tierId: number;
  divisionId: number | null;
  /** `Keeper-Striker`; null without a sheet. */
  className: string | null;
  /** Six attributes; the score is `—` without a sheet. */
  attributes: { name: string; score: string }[];
  /** `Season 25`; null when the playlist has no season. */
  season: string | null;
  /** `123 matches`, `68 W – 55 L`, `Peak 1061`: those that are known. */
  record: string[];
  /** `15 Dec 2026`. */
  asOf: string;
  /** Everything on the card in one sentence, for the text alternative. */
  description: string;
};

/** Wins and losses on or after the day the season began; null without that day or any result. */
export function seasonRecord(
  results: CardInput['results'],
  markers: readonly SeasonMarker[],
  season: number | null,
): { wins: number; losses: number } | null {
  const start = markers.find((marker) => marker.season === season)?.date;
  if (start === undefined) return null;
  const within = results.filter((result) => result.date >= start);
  if (within.length === 0) return null;
  return {
    wins: within.reduce((sum, r) => sum + r.wins, 0),
    losses: within.reduce((sum, r) => sum + r.losses, 0),
  };
}

/** The card of a playlist; null without a point. */
export function cardData(input: CardInput): CardData | null {
  const latest = input.points.at(-1);
  if (!latest) return null;
  const view = input.sheet ? characterView(input.sheet) : null;
  const attributes = ATTRIBUTE_NAMES.map((name) => ({
    name,
    score: String(view?.rows.find((row) => row.name === name)?.score ?? '—'),
  }));
  const season = input.snapshot?.season ?? null;
  const record: string[] = [];
  const matches = input.snapshot?.matchesPlayed ?? null;
  if (matches !== null) record.push(`${matches} match${matches === 1 ? '' : 'es'}`);
  const won = seasonRecord(input.results, input.seasonMarkers, season);
  if (won) record.push(`${won.wins} W – ${won.losses} L`);
  const peak = input.snapshot?.seasonPeak ?? null;
  if (peak !== null) record.push(`Peak ${peak}`);

  const player = input.player ?? 'Player';
  const playlist = playlistName(input.playlistId);
  const rank = rankText(latest.tierId, latest.divisionId);
  const seasonText = season === null ? null : seasonLabel(season);
  const asOf = dayText(latest.date, false);
  const parts = [
    `${player}, ${playlist}: rating ${latest.rating}, ${rank}`,
    view?.className ? `class ${view.className}` : null,
    view ? attributes.map((a) => `${a.name} ${a.score}`).join(', ') : null,
    seasonText && record.length > 0 ? `${seasonText}: ${record.join(', ')}` : null,
    `as of ${asOf}`,
  ];
  return {
    player,
    playlist,
    rating: String(latest.rating),
    rank,
    tierId: latest.tierId ?? 0,
    divisionId: latest.divisionId,
    className: view?.className ?? null,
    attributes,
    season: seasonText,
    record,
    asOf,
    description: `${parts.filter(Boolean).join('. ')}.`,
  };
}

/** The file name of a saved card: the playlist only, never the player. */
export function cardFileName(playlistId: number): string {
  return `rocket-card-${playlistId}.png`;
}
