// Constant tables for Rocket League ranks and playlists (design section 3).

export const PLAYLIST_NAMES: Readonly<Record<number, string>> = {
  0: 'Casual',
  10: 'Ranked Duel 1v1',
  11: 'Ranked Doubles 2v2',
  13: 'Ranked Standard 3v3',
  27: 'Hoops',
  28: 'Rumble',
  29: 'Dropshot',
  30: 'Snowday',
  34: 'Tournament Matches',
  61: 'Ranked 4v4 Quads',
  63: 'Heatseeker',
};

/** The three playlists the screen shows as tabs: 1v1, 2v2, 3v3. */
export const MAIN_PLAYLIST_IDS: readonly number[] = [10, 11, 13];

export const TIER_NAMES: readonly string[] = [
  'Unranked',
  'Bronze I',
  'Bronze II',
  'Bronze III',
  'Silver I',
  'Silver II',
  'Silver III',
  'Gold I',
  'Gold II',
  'Gold III',
  'Platinum I',
  'Platinum II',
  'Platinum III',
  'Diamond I',
  'Diamond II',
  'Diamond III',
  'Champion I',
  'Champion II',
  'Champion III',
  'Grand Champion I',
  'Grand Champion II',
  'Grand Champion III',
  'Supersonic Legend',
];

export const DIVISION_NAMES: readonly string[] = [
  'Division I',
  'Division II',
  'Division III',
  'Division IV',
];

export function playlistName(id: number): string {
  return PLAYLIST_NAMES[id] ?? `Playlist ${id}`;
}

export function tierName(id: number | null): string {
  if (id === null) return 'Unknown';
  return TIER_NAMES[id] ?? `Tier ${id}`;
}

/** Seasons 1 to 14 are "legacy"; from season 15 the count starts again at 1. */
export function seasonLabel(season: number): string {
  return season <= 14 ? `Season ${season} (legacy)` : `Season ${season - 14}`;
}
