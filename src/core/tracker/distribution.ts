// Parser for one playlist's population distribution: the tiers and divisions in order, each with
// its player count. The request names the playlist, so the response's own playlist name is not
// read. Built against `fixtures/tracker/distribution.shape.json`. Null-safe like `parse.ts`.

import { TIER_NAMES, DIVISION_NAMES } from './constants.ts';
import { asNumber, asRecord, unwrap } from './parse.ts';
import type { DistributionRow, ParsedDistribution } from './types.ts';

function listOf(value: unknown): unknown[] {
  return Array.isArray(value) ? value : [];
}

/** A whole number from `low` to `high`, or null. */
function wholeIn(value: unknown, low: number, high: number): number | null {
  const n = asNumber(value);
  return n !== null && Number.isInteger(n) && n >= low && n <= high ? n : null;
}

export function parseDistribution(json: unknown): ParsedDistribution {
  const rows: DistributionRow[] = [];
  const seen = new Set<string>();
  let skipped = 0;

  for (const tierEntry of listOf(asRecord(unwrap(json))?.tiers)) {
    const tier = asRecord(tierEntry);
    const tierId = wholeIn(tier?.tierId, 0, TIER_NAMES.length - 1);
    for (const divisionEntry of listOf(tier?.divisions)) {
      const entry = asRecord(divisionEntry);
      const division = wholeIn(entry?.division, 0, DIVISION_NAMES.length - 1);
      const players = wholeIn(entry?.players, 0, Number.MAX_SAFE_INTEGER);
      const key = `${tierId}:${division}`;
      if (tierId === null || division === null || players === null || seen.has(key)) {
        skipped += 1;
        continue;
      }
      seen.add(key);
      rows.push({ tierId, division, players });
    }
  }
  rows.sort((a, b) => a.tierId - b.tierId || a.division - b.division);
  return { rows, skipped };
}
