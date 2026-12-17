import { describe, expect, it } from 'vitest';
import type { ReportLifetime, SessionReport } from '../core/analytics/sessionReport.ts';
import { NOTHING_MOVED, lifetimeLine, reportView, showLatest } from './reportLogic.ts';

const line = (extra: Partial<ReportLifetime>): ReportLifetime => ({
  stat: 'goals',
  change: 9,
  matches: 6,
  rate: 1.5,
  rate30: 1.1,
  comparison: 'above',
  ...extra,
});

const report = (extra: Partial<SessionReport> = {}): SessionReport => ({
  syncId: 2,
  previousSyncId: 1,
  receivedAt: '2026-12-16T19:05:00.000Z',
  previousReceivedAt: '2026-12-15T18:40:00.000Z',
  matches: 6,
  playlists: [],
  lifetime: [],
  ...extra,
});

describe('lifetimeLine', () => {
  it('reads the worked numbers', () => {
    expect(lifetimeLine(line({}))).toBe('9 goals in 6 matches, 1.5 a match, above your 1.1');
  });

  it('says below and same as, and keeps one decimal', () => {
    expect(lifetimeLine(line({ rate: 1, comparison: 'below' }))).toBe(
      '9 goals in 6 matches, 1.0 a match, below your 1.1',
    );
    expect(lifetimeLine(line({ rate: 1.1, comparison: 'same' }))).toBe(
      '9 goals in 6 matches, 1.1 a match, same as your 1.1',
    );
  });

  it('leaves out the comparison without a 30-day rate, and the rate without matches', () => {
    expect(lifetimeLine(line({ rate30: null, comparison: null }))).toBe(
      '9 goals in 6 matches, 1.5 a match',
    );
    expect(lifetimeLine(line({ matches: null, rate: null, comparison: null }))).toBe('9 goals');
  });

  it('uses the singular for one', () => {
    expect(lifetimeLine(line({ stat: 'mvps', change: 1, matches: 1, rate: 1, rate30: null }))).toBe(
      '1 MVP in 1 match, 1.0 a match',
    );
  });
});

describe('reportView', () => {
  it('says nothing moved', () => {
    const view = reportView(report(), 'UTC');
    expect(view.empty).toBe(NOTHING_MOVED);
    expect(view.when).toBe('2026-12-16 19:05, against 2026-12-15 18:40');
  });

  it('gives each playlist its change, matches, result, rank and streak', () => {
    const view = reportView(
      report({
        playlists: [
          {
            playlistId: 13,
            ratingFrom: 1000,
            ratingTo: 1030,
            change: 30,
            matches: 6,
            result: { wins: 4, losses: 2, source: 'estimated', known: 0 },
            rank: {
              from: { tierId: 14, divisionId: 2, label: 'Diamond II div 3' },
              to: { tierId: 15, divisionId: 0, label: 'Diamond III div 1' },
            },
            streak: 3,
          },
        ],
      }),
      'UTC',
    );
    expect(view.empty).toBeNull();
    expect(view.playlists[0]).toMatchObject({
      name: 'Ranked Standard 3v3',
      change: '+30',
      tone: 'up',
      matches: '6 matches',
      result: '4–2',
      source: 'estimated',
      rank: 'Diamond II div 3 → Diamond III div 1',
      streak: { text: 'W3' },
    });
  });
});

describe('showLatest', () => {
  it('shows until its sync id is stored as dismissed', () => {
    expect(showLatest(report(), null)).toBe(true);
    expect(showLatest(report(), '1')).toBe(true);
    expect(showLatest(report(), '2')).toBe(false);
    expect(showLatest(null, null)).toBe(false);
  });
});
