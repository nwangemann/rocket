import { describe, expect, it } from 'vitest';
import { syncWarnings, type SyncHealth } from './health.ts';

const good: SyncHealth = {
  playlists: 4,
  rated: 4,
  historyPoints: 100,
  hasLifetime: true,
  failed: [],
};
const sync = (changes: Partial<SyncHealth>): SyncHealth => ({ ...good, ...changes });

describe('syncWarnings', () => {
  it('says nothing about a good sync, first or later', () => {
    expect(syncWarnings(good, null)).toEqual([]);
    expect(syncWarnings(sync({ historyPoints: 101 }), good)).toEqual([]);
  });

  it('warns about no playlists, or none with a rating, but not both', () => {
    expect(syncWarnings(sync({ playlists: 0, rated: 0 }), null)).toEqual([
      'No playlists came back.',
    ]);
    expect(syncWarnings(sync({ rated: 0 }), null)).toEqual(['No playlist had a rating.']);
    expect(syncWarnings(sync({ rated: 1 }), null)).toEqual([]);
  });

  it('warns when the history falls below 80% of the sync before', () => {
    expect(syncWarnings(sync({ historyPoints: 80 }), good)).toEqual([]);
    expect(syncWarnings(sync({ historyPoints: 79 }), good)).toEqual([
      'The rating history was cut short: 79 points, where the sync before had 100.',
    ]);
    expect(syncWarnings(sync({ historyPoints: 0 }), null)).toEqual([]);
    expect(syncWarnings(good, sync({ historyPoints: null }))).toEqual([]);
    expect(syncWarnings(sync({ historyPoints: null }), good)).toEqual([]);
  });

  it('names a failed history request instead of counting its points', () => {
    expect(syncWarnings(sync({ historyPoints: 0, failed: ['history'] }), good)).toEqual([
      'The history request failed.',
    ]);
  });

  it('warns about lifetime totals only when the sync before had them', () => {
    expect(syncWarnings(sync({ hasLifetime: false }), good)).toEqual([
      'The lifetime totals are missing.',
    ]);
    expect(syncWarnings(sync({ hasLifetime: false }), null)).toEqual([]);
    expect(syncWarnings(sync({ hasLifetime: false }), sync({ hasLifetime: false }))).toEqual([]);
  });

  it('leaves out seasons that failed at an earlier sync', () => {
    const before = new Set(['season 37', 'season 38']);
    expect(syncWarnings(sync({ failed: ['season 37', 'season 38'] }), good, before)).toEqual([]);
    expect(syncWarnings(sync({ failed: ['season 36', 'season 37'] }), good, before)).toEqual([
      '1 past season could not be read.',
    ]);
    expect(syncWarnings(sync({ failed: ['sessions'] }), good, new Set(['sessions']))).toEqual([
      'The sessions request failed.',
    ]);
  });

  it('counts failed seasons together', () => {
    expect(syncWarnings(sync({ failed: ['sessions', 'season 37', 'season 38'] }), good)).toEqual([
      'The sessions request failed.',
      '2 past seasons could not be read.',
    ]);
    expect(syncWarnings(sync({ failed: ['season 38'] }), good)).toEqual([
      '1 past season could not be read.',
    ]);
  });
});
