import { describe, expect, it } from 'vitest';
import { addDays } from '../analytics/dates.ts';
import { shareBelow } from '../analytics/population.ts';
import { DEMO_DAYS, DEMO_END_DATE, DEMO_PLAYER, generateDemo, ladder } from './generate.ts';

describe('ladder', () => {
  it('follows the published ladder of the playlist', () => {
    expect(ladder(-101)).toEqual({ tierId: 0, divisionId: 0 });
    expect(ladder(1074)).toEqual({ tierId: 15, divisionId: 3 });
    expect(ladder(1075)).toEqual({ tierId: 16, divisionId: 0 });
    expect(ladder(1094)).toEqual({ tierId: 16, divisionId: 1 });
    expect(ladder(1900)).toEqual({ tierId: 22, divisionId: 0 });
    expect(ladder(1000, 10)).toEqual({ tierId: 16, divisionId: 1 });
    expect(ladder(1000, 11)).toEqual({ tierId: 15, divisionId: 0 });
  });
});

describe('generateDemo', () => {
  const data = generateDemo(7);

  it('gives the same rows for the same seed, and different rows for another', () => {
    expect(generateDemo(7)).toEqual(data);
    expect(generateDemo(8).historyPoints).not.toEqual(data.historyPoints);
  });

  it('fills every table', () => {
    expect(data.player).toBe(DEMO_PLAYER);
    expect(data.syncs.length).toBeGreaterThan(30);
    expect(data.snapshots.length).toBeGreaterThan(0);
    expect(data.lifetimes.length).toBe(data.syncs.length);
    expect(data.historyPoints.length).toBeGreaterThan(0);
    expect(data.seasonResults.length).toBe(13 * 3);
    expect(new Set(data.seasonResults.map((r) => r.season)).size).toBe(13);
    expect(data.allTimePeaks.map((p) => p.playlistId)).toEqual([10, 11, 13]);
  });

  it('covers 400 days with each playlist active on a sixth to two thirds of them', () => {
    for (const playlistId of [10, 11, 13, 0]) {
      const dates = data.historyPoints
        .filter((p) => p.playlistId === playlistId)
        .map((p) => p.date);
      expect(new Set(dates).size).toBe(dates.length);
      expect(dates.length).toBeGreaterThan(DEMO_DAYS / 6);
      expect(dates.length).toBeLessThan(DEMO_DAYS * 0.66);
      expect(dates.toSorted()).toEqual(dates);
      expect(dates.at(-1)! <= DEMO_END_DATE).toBe(true);
    }
  });

  it('keeps ratings in a sane range with a tier that matches the ladder', () => {
    for (const p of data.historyPoints) {
      expect(p.rating).toBeGreaterThanOrEqual(120);
      expect(p.rating).toBeLessThanOrEqual(1450);
      expect({ tierId: p.tierId, divisionId: p.divisionId }).toEqual(
        ladder(p.rating, p.playlistId),
      );
    }
    const three = data.historyPoints.filter((p) => p.playlistId === 13);
    for (let i = 1; i < three.length; i += 1) {
      const step = Math.abs(three[i]!.rating - three[i - 1]!.rating);
      expect(step).toBeLessThanOrEqual(9 * 6);
    }
    // A clear climb over the 400 days.
    expect(three.at(-1)!.rating).toBeGreaterThan(three[0]!.rating + 150);
  });

  it('has snapshots only on active days, lifetime totals that never shrink, two seasons', () => {
    const active = new Set(data.historyPoints.map((p) => `${p.playlistId}|${p.date}`));
    const dateOf = new Map(data.syncs.map((s) => [s.id, s.localDate]));
    for (const s of data.snapshots)
      expect(active.has(`${s.playlistId}|${dateOf.get(s.syncId)}`)).toBe(true);
    for (let i = 1; i < data.lifetimes.length; i += 1)
      expect(data.lifetimes[i]!.goals!).toBeGreaterThanOrEqual(data.lifetimes[i - 1]!.goals!);
    expect(new Set(data.syncs.map((s) => s.season)).size).toBe(2);
    expect(data.syncs.every((s) => s.via === 'demo' && s.rawDir === null)).toBe(true);
  });

  it('has season results that climb into the daily series and end at the latest snapshot', () => {
    for (const playlistId of [10, 11, 13]) {
      const results = data.seasonResults
        .filter((r) => r.playlistId === playlistId)
        .toSorted((a, b) => a.season - b.season);
      const first = data.historyPoints.find((p) => p.playlistId === playlistId)!.rating;
      const past = results.filter((r) => r.season < 35);
      // Gradual: no jump above 40 between seasons, and the last season before the series
      // starts within 25 of its first rating.
      for (let i = 1; i < past.length; i += 1)
        expect(Math.abs(past[i]!.rating! - past[i - 1]!.rating!)).toBeLessThanOrEqual(40);
      expect(past.at(-1)!.rating! - first).toBeLessThanOrEqual(10);
      expect(first - past.at(-1)!.rating!).toBeLessThanOrEqual(25);
      expect(past[0]!.rating!).toBeLessThan(past.at(-1)!.rating!);
      const latest = data.snapshots.findLast((s) => s.playlistId === playlistId)!;
      const current = results.at(-1)!;
      expect(current.season).toBe(39);
      expect(current.rating).toBe(latest.rating);
      expect(current.seasonPeak).toBe(latest.seasonPeak);
      for (const r of results) expect(r.seasonPeak!).toBeGreaterThanOrEqual(r.rating!);
    }
  });

  it('has seasons of about 90 days that follow the daily series', () => {
    const seasonDays = 90;
    for (const playlistId of [10, 11, 13]) {
      const points = data.historyPoints.filter((p) => p.playlistId === playlistId);
      const results = data.seasonResults
        .filter((r) => r.playlistId === playlistId && r.season >= 35 && r.season < 39)
        .toSorted((a, b) => a.season - b.season);
      expect(results.map((r) => r.season)).toEqual([35, 36, 37, 38]);
      results.forEach((result, i) => {
        // Season 38 ends 90 days before the end, season 37 ends 180 days before, and so on.
        const end = addDays(DEMO_END_DATE, -(3 - i + 1) * seasonDays + 0);
        const start = addDays(end, -seasonDays);
        const inSeason = points.filter((p) => p.date <= end && (i === 0 || p.date > start));
        expect(result.rating).toBe(inSeason.at(-1)!.rating);
        expect(result.seasonPeak).toBe(Math.max(...inSeason.map((p) => p.rating)));
      });
      // The table climbs without big jumps.
      for (let i = 1; i < results.length; i += 1)
        expect(Math.abs(results[i]!.rating! - results[i - 1]!.rating!)).toBeLessThan(150);
    }
  });

  it('ends on a surge: every ranked playlist peaks in the last 30 days', () => {
    for (const playlistId of [10, 11, 13]) {
      const points = data.historyPoints.filter((p) => p.playlistId === playlistId);
      const peak = Math.max(...points.map((p) => p.rating));
      const peakDate = points.findLast((p) => p.rating === peak)!.date;
      expect(peakDate > addDays(DEMO_END_DATE, -30)).toBe(true);
    }
  });

  it('carries a percentile that agrees with the seeded distribution', () => {
    const lastSync = data.syncs.at(-1)!;
    for (const snapshot of data.snapshots.filter((s) => s.syncId === lastSync.id)) {
      if (snapshot.playlistId === 0) continue;
      const rows = data.distributions.filter(
        (d) => d.syncId === lastSync.id && d.playlistId === snapshot.playlistId,
      );
      const share = shareBelow(rows, snapshot.tierId!, snapshot.divisionId!)!;
      expect(Math.abs(share - snapshot.percentile!)).toBeLessThan(1);
    }
  });

  it('has enough days with one ranked playlist alone for the playstyle profile', () => {
    const alone = data.syncs.filter((sync) => {
      const rows = data.snapshots.filter((s) => s.syncId === sync.id);
      return rows.length === 1 && rows[0]!.playlistId !== 0;
    });
    expect(alone.length).toBeGreaterThanOrEqual(30);
  });

  it('puts nothing real in the data', () => {
    expect(JSON.stringify(data)).not.toMatch(/tracker\.(gg|network)/);
  });

  it('has match results for the last days and the last match of the day before them', () => {
    const days = [...new Set(data.matchResults.map((m) => m.playedAt?.slice(0, 10)))];
    expect(days.length).toBeGreaterThanOrEqual(5);
    expect(days.length).toBeLessThanOrEqual(11);
    expect(days.every((d) => d !== undefined && d >= '2026-12-05')).toBe(true);
    const syncDates = new Map(data.syncs.map((s) => [s.id, s.localDate]));
    for (const m of data.matchResults) {
      expect(syncDates.get(m.syncId)).toBe(m.playedAt?.slice(0, 10));
      const snapshot = data.snapshots.find(
        (s) => s.syncId === m.syncId && s.playlistId === m.playlistId,
      );
      expect(m.seasonCount).toBeLessThanOrEqual(snapshot?.matchesPlayed ?? -1);
    }
    // Each playlist's counts on a fully covered day run without a hole up to the snapshot's count.
    const lastSync = data.syncs.at(-1);
    for (const s of data.snapshots.filter((row) => row.syncId === lastSync?.id))
      expect(
        data.matchResults.some((m) => m.syncId === s.syncId && m.seasonCount === s.matchesPlayed),
      ).toBe(true);
    const keys = data.matchResults.map((m) => `${m.playlistId}:${m.seasonCount}`);
    expect(new Set(keys).size).toBe(keys.length);
  });

  it('gives each ranked playlist a full distribution for the last 30 syncs', () => {
    const last = data.syncs.slice(-30);
    expect(data.syncs.slice(0, -30).every((s) => s.collectorVersion === 1)).toBe(true);
    expect(last.every((s) => s.collectorVersion === 2)).toBe(true);
    expect(new Set(data.distributions.map((d) => d.syncId))).toEqual(
      new Set(last.map((s) => s.id)),
    );
    const latest = last.at(-1)?.id;
    for (const playlistId of [10, 11, 13]) {
      const rows = data.distributions.filter(
        (d) => d.playlistId === playlistId && d.syncId === latest,
      );
      // Tiers 1 to 22 of the synthetic ladder, four divisions each, in ladder order.
      expect(rows).toHaveLength(88);
      expect(rows.map((r) => r.tierId * 4 + r.division)).toEqual(
        Array.from({ length: 88 }, (_, i) => i + 4),
      );
      expect(rows.every((r) => Number.isInteger(r.players) && r.players > 0)).toBe(true);
      // The player's own bucket has players in it.
      const snap = data.snapshots.findLast((s) => s.playlistId === playlistId);
      const own = rows.find((r) => r.tierId === snap?.tierId && r.division === snap?.divisionId);
      expect(own?.players).toBeGreaterThan(100);
    }
  });
});
