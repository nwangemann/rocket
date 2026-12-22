import type { SeasonStart } from './types.ts';

/** A rank as a season result or a history point carries it. */
export type RankAt = {
  playlistId: number;
  rating: number | null;
  tierId: number | null;
  divisionId: number | null;
};

const sameRank = (a: RankAt, b: RankAt) =>
  a.rating === b.rating && a.tierId === b.tierId && a.divisionId === b.divisionId;

/**
 * The day each season began. A season's last day is the latest day of the history on which the
 * most playlists stood exactly at their season result, when that is at least two and more than
 * half of them; the next season begins with the following day of the history. The first day a
 * sync reported a season (`seen`) is used when it is earlier, or when the history cannot tell.
 * Ascending by season, with dates that only move forward.
 */
export function seasonStarts(
  results: readonly (RankAt & { season: number })[],
  history: readonly (RankAt & { date: string })[],
  seen: readonly SeasonStart[],
): SeasonStart[] {
  const byDate = new Map<string, Map<number, RankAt>>();
  for (const point of history) {
    const day = byDate.get(point.date) ?? new Map<number, RankAt>();
    day.set(point.playlistId, point);
    byDate.set(point.date, day);
  }
  const dates = [...byDate.keys()].toSorted();
  const tracked = new Set(history.map((point) => point.playlistId));

  const starts = new Map<number, string>();
  for (const season of new Set(results.map((r) => r.season))) {
    const ends = results.filter(
      (r) => r.season === season && r.rating !== null && tracked.has(r.playlistId),
    );
    let best = 0;
    let lastDay = -1;
    dates.forEach((date, i) => {
      const day = byDate.get(date);
      const matching = ends.filter((end) => {
        const at = day?.get(end.playlistId);
        return at !== undefined && sameRank(at, end);
      }).length;
      if (matching >= best) {
        best = matching;
        lastDay = i;
      }
    });
    const next = dates[lastDay + 1];
    if (best >= 2 && best * 2 > ends.length && next !== undefined) starts.set(season + 1, next);
  }
  for (const { season, date } of seen) {
    const known = starts.get(season);
    if (known === undefined || date < known) starts.set(season, date);
  }

  const out: SeasonStart[] = [];
  for (const [season, date] of [...starts].toSorted((a, b) => a[0] - b[0])) {
    const before = out.at(-1);
    if (!before || date > before.date) out.push({ season, date });
  }
  return out;
}
