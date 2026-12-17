// Parser for the `sessions` response: one row per recent match, with its playlist, result,
// the season match count after it and the rating after it. Goals and the other stats are
// null in this response and are not read. Null-safe like `parse.ts`.

import { PLAYLIST_NAMES } from './constants.ts';
import { asNumber, asRecord, asString, unwrap } from './parse.ts';
import type { MatchResultRow, ParsedSessions } from './types.ts';

const PLAYLIST_IDS: ReadonlyMap<string, number> = new Map(
  Object.entries(PLAYLIST_NAMES).map(([id, name]) => [name, Number(id)]),
);

/** `" wins"` and `"win"` are wins, `"defeat"` and `"loss"` losses; anything else is null. */
function resultOf(text: unknown): MatchResultRow['result'] {
  const cleaned = asString(text)?.trim().toLowerCase();
  if (cleaned === 'win' || cleaned === 'wins') return 'win';
  if (cleaned === 'defeat' || cleaned === 'loss') return 'loss';
  return null;
}

function listOf(value: unknown): unknown[] {
  return Array.isArray(value) ? value : [];
}

export function parseSessions(json: unknown): ParsedSessions {
  const matches: MatchResultRow[] = [];
  const seen = new Set<string>();
  let skipped = 0;

  for (const item of listOf(asRecord(unwrap(json))?.items)) {
    for (const entry of listOf(asRecord(item)?.matches)) {
      const match = asRecord(entry);
      if (!match) continue;
      const metadata = asRecord(match.metadata);
      const stats = asRecord(match.stats);
      const playlistId = PLAYLIST_IDS.get(asString(metadata?.playlist) ?? '');
      const seasonCount = asNumber(asRecord(stats?.matchesPlayed)?.value);
      const key = `${playlistId}:${seasonCount}`;
      if (playlistId === undefined || seasonCount === null || seen.has(key)) {
        skipped += 1;
        continue;
      }
      seen.add(key);
      matches.push({
        playlistId,
        seasonCount,
        result: resultOf(metadata?.result),
        ratingAfter: asNumber(asRecord(stats?.rating)?.value),
        playedAt: asString(metadata?.dateCollected),
      });
    }
  }
  return { matches, skipped };
}
