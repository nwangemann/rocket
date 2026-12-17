import { describe, expect, it } from 'vitest';
import sessions from '../../../fixtures/tracker/sessions.json';
import { parseSessions } from './sessions.ts';

function clone(value: unknown): any {
  return structuredClone(value);
}

function firstMatch(json: any): any {
  return json.data.items[0].matches[0];
}

describe('parseSessions', () => {
  it('reads each match of the fixture', () => {
    expect(parseSessions(sessions)).toEqual({
      matches: [
        {
          playlistId: 13,
          seasonCount: 40,
          result: 'win',
          ratingAfter: 1010,
          playedAt: '2026-12-16T18:36:53.992552+00:00',
        },
        {
          playlistId: 11,
          seasonCount: 12,
          result: 'loss',
          ratingAfter: 905,
          playedAt: '2026-12-16T18:36:53.992552+00:00',
        },
      ],
      skipped: 0,
    });
  });

  it('skips and counts a match of an unknown playlist', () => {
    const json = clone(sessions);
    firstMatch(json).metadata.playlist = 'Some New Mode';
    const parsed = parseSessions(json);
    expect(parsed.matches.map((m) => m.playlistId)).toEqual([11]);
    expect(parsed.skipped).toBe(1);
  });

  it('skips a match without a season count', () => {
    const json = clone(sessions);
    firstMatch(json).stats.matchesPlayed.value = null;
    expect(parseSessions(json).skipped).toBe(1);
  });

  it.each([
    [' wins', 'win'],
    ['Win', 'win'],
    ['defeat', 'loss'],
    [' LOSS ', 'loss'],
    ['draw', null],
    [null, null],
  ])('reads the result %j as %j', (text, result) => {
    const json = clone(sessions);
    firstMatch(json).metadata.result = text;
    expect(parseSessions(json).matches[0]?.result).toBe(result);
  });

  it('keeps the first of two matches with the same playlist and season count', () => {
    const json = clone(sessions);
    const again = clone(firstMatch(json));
    again.metadata.result = 'defeat';
    json.data.items.push({ matches: [again] });
    const parsed = parseSessions(json);
    expect(parsed.matches.filter((m) => m.playlistId === 13).map((m) => m.result)).toEqual(['win']);
    expect(parsed.skipped).toBe(1);
  });

  it('gives nothing for a failed request or odd input', () => {
    const none = { matches: [], skipped: 0 };
    expect(parseSessions({ error: '403' })).toEqual(none);
    expect(parseSessions(null)).toEqual(none);
    expect(parseSessions({ data: { items: 'x' } })).toEqual(none);
    expect(parseSessions({ data: { items: [{ matches: [null, 3] }] } })).toEqual(none);
  });
});
