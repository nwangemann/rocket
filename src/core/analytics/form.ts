// The form guide: the latest results of one playlist in the order they were played.

import type { StoredMatch } from './results.ts';

export type FormResult = 'win' | 'loss';

/** How many results the guide shows at most. */
export const FORM_LENGTH = 10;

/**
 * The results of the latest matches of a playlist, oldest first, at most `limit`. It walks back
 * from the season's current match count and stops at the first match that is not stored or has
 * no result, so what it returns is an unbroken run up to the latest match and never skips one.
 */
export function formGuide(
  matches: readonly StoredMatch[],
  playlistId: number,
  season: number | null,
  count: number | null,
  limit = FORM_LENGTH,
): FormResult[] {
  if (season === null || count === null) return [];
  const byCount = new Map<number, StoredMatch['result']>();
  for (const match of matches)
    if (match.playlistId === playlistId && match.season === season)
      byCount.set(match.seasonCount, match.result);
  const form: FormResult[] = [];
  for (let at = count; at > 0 && form.length < limit; at -= 1) {
    const result = byCount.get(at);
    if (!result) break;
    form.push(result);
  }
  return form.toReversed();
}
