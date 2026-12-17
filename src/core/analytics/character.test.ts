import { describe, expect, it } from 'vitest';
import { attributeScore, characterSheet } from './character.ts';
import { playstyle, type CleanInterval } from './playstyle.ts';

const day = (n: number) => {
  const date = new Date(Date.UTC(2026, 0, 1 + n));
  return date.toISOString().slice(0, 10);
};

/** One match a day; `recent` days at the end have their own counts. */
function intervals(days: number, recent: number, late: Partial<CleanInterval['counts']>) {
  return Array.from({ length: days }, (_, i): CleanInterval => {
    const base = { goals: 2, assists: 2, saves: 2, shots: 4, mvps: 1 };
    return {
      date: day(i),
      playlistId: 11,
      matches: 1,
      change: 0,
      counts: i >= days - recent ? { ...base, ...late } : base,
    };
  });
}

describe('attributeScore', () => {
  it('puts the long run at 10 and double at 20, never below 1', () => {
    expect(attributeScore(1)).toBe(10);
    expect(attributeScore(2)).toBe(20);
    expect(attributeScore(1.24)).toBe(12);
    expect(attributeScore(0)).toBe(1);
  });
});

describe('characterSheet', () => {
  it('is null below the minimum days, or with too few recent days', () => {
    expect(characterSheet(playstyle(intervals(10, 10, {}), day(9)))).toBeNull();
    // 30 days, but the profile is read 60 days after the last one.
    expect(characterSheet(playstyle(intervals(30, 0, {}), day(90)))).toBeNull();
  });

  it('scores each attribute against the long run and names the top two', () => {
    // 100 days at 2 goals and 2 saves a match; the last 30 at 4 saves and 3 goals.
    const sheet = characterSheet(playstyle(intervals(100, 30, { saves: 4, goals: 3 }), day(99)));
    // Long run: saves (70·2 + 30·4) / 100 = 2.6, recent 4: ratio 1.54. Goals 2.3 and 3: 1.30.
    const scores = Object.fromEntries(sheet?.attributes.map((a) => [a.axis, a.score]) ?? []);
    expect(scores).toEqual({
      goals: 13,
      assists: 10,
      saves: 15,
      shots: 10,
      mvps: 10,
      shooting: 13,
    });
    expect(sheet?.top).toEqual(['saves', 'goals']);
  });

  it('keeps the radar order between equal attributes', () => {
    const sheet = characterSheet(playstyle(intervals(40, 30, {}), day(39)));
    expect(sheet?.top).toEqual(['goals', 'assists']);
  });
});
