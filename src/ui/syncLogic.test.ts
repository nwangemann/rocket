import { expect, it } from 'vitest';
import type { SyncRecord } from '../core/api/types.ts';
import { syncRows } from './syncLogic.ts';

const sync = (changes: Partial<SyncRecord>): SyncRecord => ({
  id: 1,
  receivedAt: '2026-12-16T23:05:00.000Z',
  localDate: '2026-12-16',
  via: 'bookmarklet',
  playlists: 4,
  rated: 4,
  historyPoints: 1234,
  seasons: 0,
  hasLifetime: true,
  failed: [],
  warnings: [],
  gapDays: 1,
  ...changes,
});

it('writes one sync as a row', () => {
  expect(syncRows([sync({})], 'Europe/Paris')).toEqual([
    {
      id: 1,
      received: '2026-12-17 00:05',
      via: 'Bookmark',
      gap: '1 day',
      gapMarked: false,
      playlists: '4',
      history: '1,234',
      seasons: '0',
      notes: 'Complete',
      warned: false,
    },
  ]);
});

it('marks a gap over a day, and only that', () => {
  const rows = syncRows([3, 1, 0, null].map((gapDays) => sync({ gapDays })));
  expect(rows.map((r) => [r.gap, r.gapMarked])).toEqual([
    ['3 days', true],
    ['1 day', false],
    ['same day', false],
    ['–', false],
  ]);
});

it('says what was missing', () => {
  const [row] = syncRows([
    sync({ rated: 2, historyPoints: null, seasons: null, warnings: ['A.', 'B.'] }),
  ]);
  expect(row).toMatchObject({
    playlists: '4 (2 rated)',
    history: '–',
    seasons: '–',
    notes: 'A. B.',
    warned: true,
  });
});
