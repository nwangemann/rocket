import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { readConfig } from './config.ts';
import { openDb, type Db } from './db.ts';
import { buildApp } from './routes.ts';
import { DEMO_DATA_VERSION, ensureDemoData } from './seed.ts';

let db: Db;
beforeEach(() => {
  db = openDb(':memory:');
});
afterEach(() => db.close());

describe('demo seed', () => {
  it('seeds once and serves a series of about 240 points', async () => {
    expect(ensureDemoData(db)).toBe(true);
    expect(ensureDemoData(db)).toBe(false);
    const matches = db.prepare('SELECT count(*) AS n FROM match_result').get() as { n: number };
    expect(matches.n).toBeGreaterThan(10);
    const distributions = db
      .prepare(
        'SELECT count(DISTINCT sync_id) AS syncs, count(DISTINCT playlist_id) AS playlists FROM distribution',
      )
      .get();
    expect({ ...(distributions as object) }).toEqual({ syncs: 30, playlists: 3 });
    const app = buildApp({
      db,
      config: readConfig({ ROCKET_DEMO: '1' }, '/x'),
      open: () => {
        throw new Error('no browser in demo');
      },
      now: () => new Date('2026-12-16T09:00:00.000Z'),
      timeZone: 'UTC',
    });
    const dashboard = (await app.inject('/api/dashboard')).json();
    const series = dashboard.series.find((s: { playlistId: number }) => s.playlistId === 13);
    expect(series.points.length).toBeGreaterThan(200);
    expect(series.points.length).toBeLessThan(280);
    expect(series.points.some((p: { source: string }) => p.source === 'sync')).toBe(true);
    expect(series.points.some((p: { source: string }) => p.source === 'tracker')).toBe(true);
    expect(series.seasonMarkers).toHaveLength(2);
    expect(dashboard.populations.map((p: { playlistId: number }) => p.playlistId)).toEqual([
      10, 11, 13,
    ]);
    for (const p of dashboard.populations) {
      // A demo sync lists only the playlists played that day; the rank known then is used.
      expect(p.trail).toHaveLength(29);
      expect(p.marker.shareBelow).toBeGreaterThan(0);
      expect(p.marker.shareBelow).toBeLessThan(100);
    }
    const { overview } = dashboard;
    expect(overview.playlists.map((p: { playlistId: number }) => p.playlistId)).toEqual([
      0, 10, 11, 13,
    ]);
    expect(overview.lifetime.wins).toBeGreaterThan(1200);
    expect(overview.allTimePeaks).toHaveLength(3);
    expect(overview.seasonResults).toHaveLength(39);
    const syncs = (await app.inject('/api/syncs')).json();
    expect(syncs).toHaveLength(60);
    expect(syncs.flatMap((s: { warnings: string[] }) => s.warnings)).toEqual([]);
    const status = (await app.inject('/api/status')).json();
    expect(status).toMatchObject({ demo: true, player: 'DemoPlayer', stale: false });
    expect((await app.inject({ method: 'POST', url: '/api/sync/start' })).statusCode).toBe(409);
    await app.close();
  });

  it('seeds again over a demo database from an older generator', () => {
    ensureDemoData(db);
    db.exec(`PRAGMA user_version = ${DEMO_DATA_VERSION - 1}`);
    db.exec('DELETE FROM match_result');
    const syncs = db.prepare('SELECT count(*) AS n FROM sync').get() as { n: number };
    expect(ensureDemoData(db)).toBe(true);
    const after = db.prepare('SELECT count(*) AS n FROM sync').get() as { n: number };
    expect(after.n).toBe(syncs.n);
    const matches = db.prepare('SELECT count(*) AS n FROM match_result').get() as { n: number };
    expect(matches.n).toBeGreaterThan(10);
    expect(ensureDemoData(db)).toBe(false);
  });
});
