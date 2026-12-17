// Experience: lifetime wins as a level, and each playlist's season matches towards the next
// round number. Pure arithmetic on counts the app already stores.

/** Going from level N to N + 1 takes this many wins times N. */
export const LEVEL_STEP = 10;
/** A season's matches are counted towards the next multiple of this. */
export const SEASON_STEP = 50;

export type Level = {
  /** 1 with no wins. */
  level: number;
  /** Wins since this level began, and the wins the whole level takes. */
  into: number;
  needed: number;
  /** `into` over `needed`, 0 to 1. */
  progress: number;
};

/** The wins at which a level begins: 0, 10, 30, 60, 100 … (`LEVEL_STEP` times a triangle number). */
export function levelStart(level: number): number {
  return (LEVEL_STEP * level * (level - 1)) / 2;
}

/** The level a count of wins has reached, and how far into it. */
export function levelOf(wins: number): Level {
  const won = Math.max(0, Math.floor(wins));
  let level = Math.max(1, Math.floor((1 + Math.sqrt(1 + (8 * won) / LEVEL_STEP)) / 2));
  // The square root can land a hair off at a boundary.
  while (levelStart(level + 1) <= won) level += 1;
  while (level > 1 && levelStart(level) > won) level -= 1;
  const into = won - levelStart(level);
  const needed = LEVEL_STEP * level;
  return { level, into, needed, progress: into / needed };
}

export type SeasonProgress = {
  playlistId: number;
  matches: number;
  /** The next multiple of `SEASON_STEP` above the matches played. */
  target: number;
  /** How far from the multiple before to the target, 0 to 1. */
  progress: number;
};

type Snapshot = { playlistId: number; season: number | null; matchesPlayed: number | null };

/** One entry per playlist with matches in the given season, in the order given. */
export function seasonProgress(
  snapshots: readonly Snapshot[],
  season: number | null,
): SeasonProgress[] {
  return snapshots.flatMap((s) => {
    const matches = s.matchesPlayed;
    if (season === null || s.season !== season || matches === null || matches <= 0) return [];
    const target = (Math.floor(matches / SEASON_STEP) + 1) * SEASON_STEP;
    const progress = (matches % SEASON_STEP) / SEASON_STEP;
    return [{ playlistId: s.playlistId, matches, target, progress }];
  });
}
