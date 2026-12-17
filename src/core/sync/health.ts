/** What one sync brought. `historyPoints` is null when the count was never recorded. */
export type SyncHealth = {
  playlists: number;
  rated: number;
  historyPoints: number | null;
  hasLifetime: boolean;
  /** Requests that came back as an error: `history`, `sessions`, `season 38`. */
  failed: string[];
};

/** Tracker's history only grows, so a sync with less than this share of the last one is cut short. */
const HISTORY_SHARE = 0.8;

/**
 * What looks wrong with a sync, next to the sync before it (null for the first).
 * `failedBefore` names requests that failed at any earlier sync: a past season among them is
 * one Tracker does not serve, so it is not warned about again.
 */
export function syncWarnings(
  sync: SyncHealth,
  previous: SyncHealth | null,
  failedBefore: ReadonlySet<string> = new Set(),
): string[] {
  const warnings: string[] = [];
  if (sync.playlists === 0) warnings.push('No playlists came back.');
  else if (sync.rated === 0) warnings.push('No playlist had a rating.');

  const points = sync.historyPoints;
  const before = previous?.historyPoints ?? null;
  if (
    points !== null &&
    before !== null &&
    !sync.failed.includes('history') &&
    points < before * HISTORY_SHARE
  )
    warnings.push(
      `The rating history was cut short: ${points} points, where the sync before had ${before}.`,
    );

  if (!sync.hasLifetime && previous?.hasLifetime) warnings.push('The lifetime totals are missing.');

  for (const name of sync.failed)
    if (!name.startsWith('season ')) warnings.push(`The ${name} request failed.`);
  const seasons = sync.failed.filter(
    (name) => name.startsWith('season ') && !failedBefore.has(name),
  ).length;
  if (seasons > 0)
    warnings.push(`${seasons} past ${seasons === 1 ? 'season' : 'seasons'} could not be read.`);
  return warnings;
}
