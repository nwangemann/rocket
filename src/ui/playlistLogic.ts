// Which playlist the page shows, and which tabs there are (design section 10, item 3).

import { MAIN_PLAYLIST_IDS, playlistName } from '../core/tracker/constants.ts';

export const DEFAULT_PLAYLIST = 13;

export const TAB_LABELS: Readonly<Record<number, string>> = { 10: '1v1', 11: '2v2', 13: '3v3' };

/** The playlist named by `?p=`, or the default when it is missing or not a whole number. */
export function playlistFromSearch(search: string): number {
  const raw = new URLSearchParams(search).get('p');
  if (raw === null || !/^\d+$/.test(raw)) return DEFAULT_PLAYLIST;
  return Number(raw);
}

/** The query string for a playlist: the default is left out to keep the address short. */
export function searchFor(playlistId: number): string {
  return playlistId === DEFAULT_PLAYLIST ? '' : `?p=${playlistId}`;
}

/** Playlists with data that have no tab of their own, in id order, for the "More" select. */
export function morePlaylists(withData: readonly number[]): { id: number; name: string }[] {
  return [...new Set(withData)]
    .filter((id) => !MAIN_PLAYLIST_IDS.includes(id))
    .toSorted((a, b) => a - b)
    .map((id) => ({ id, name: playlistName(id) }));
}
