import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { homedir, tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { FastifyInstance } from 'fastify';
import { readConfig, type Config } from './config.ts';
import { openDb, type Db } from './db.ts';
import { rebuildDatabase } from './rebuild.ts';
import { TRACKER_ORIGIN, allowed, buildApp } from './routes.ts';
import { createWaiting } from './waiting.ts';

const FIXTURES = new URL('../fixtures/tracker/', import.meta.url);
const fixture = (name: string): any => JSON.parse(readFileSync(new URL(name, FIXTURES), 'utf8'));

function payload(extra: Record<string, unknown> = {}) {
  return {
    collectorVersion: 1,
    collectedAt: '2026-12-16T18:40:00.000Z',
    profilePath: '/rocket-league/profile/epic/DemoPlayer/overview',
    payloads: {
      profile: fixture('profile.json'),
      history: fixture('history.json'),
      sessions: fixture('sessions.json'),
      seasons: { '38': fixture('season-38.json'), '37': fixture('season-empty.json') },
    },
    ...extra,
  };
}

let db: Db;
let rawRoot: string;
let opened: string[];
let clock: Date;
let app: FastifyInstance;

function make(env: Record<string, string | undefined> = { ROCKET_PLAYER: 'DemoPlayer' }) {
  const config: Config = { ...readConfig(env, '/nowhere'), rawRoot };
  return buildApp({
    db,
    config,
    open: (url) => opened.push(url),
    now: () => clock,
    timeZone: 'UTC',
  });
}

beforeEach(() => {
  db = openDb(':memory:');
  rawRoot = mkdtempSync(join(tmpdir(), 'rocket-routes-'));
  opened = [];
  clock = new Date('2026-12-16T19:00:00.000Z');
  app = make();
});

afterEach(async () => {
  await app.close();
  db.close();
  rmSync(rawRoot, { recursive: true, force: true });
});

const post = (url: string, body: unknown) =>
  app.inject({ method: 'POST', url, payload: body as object });

describe('config', () => {
  it('reads demo, player and port', () => {
    const demo = readConfig({ ROCKET_DEMO: '1' }, '/r');
    expect(demo).toMatchObject({ demo: true, player: 'DemoPlayer', port: 3100 });
    expect(demo.dbPath).toBe('/r/data/demo.db');
    expect(readConfig({ ROCKET_PLAYER: ' Me ', ROCKET_API_PORT: '3190' }, '/r')).toMatchObject({
      demo: false,
      player: 'Me',
      platform: 'epic',
      port: 3190,
      dbPath: '/r/data/rocket.db',
    });
    expect(readConfig({}, '/r').player).toBeNull();
    expect(readConfig({ ROCKET_DATA_DIR: '/elsewhere' }, '/r')).toMatchObject({
      dataDir: '/elsewhere',
      dbPath: '/elsewhere/rocket.db',
      rawRoot: '/elsewhere/raw',
    });
    expect(readConfig({}, '/r').downloads).toBe(join(homedir(), 'Downloads'));
    expect(readConfig({ ROCKET_DOWNLOADS: 'in' }, '/r').downloads).toBe('/r/in');
    expect(readConfig({}, '/r').backupDir).toBe(join(homedir(), 'Rocket backups'));
    expect(readConfig({ ROCKET_BACKUP_DIR: '~/b' }, '/r').backupDir).toBe(join(homedir(), 'b'));
    expect(readConfig({ ROCKET_DATA_DIR: 'other' }, '/r').dataDir).toBe('/r/other');
    expect(readConfig({ ROCKET_DATA_DIR: '~/r' }, '/r').dataDir).toBe(join(homedir(), 'r'));
    expect(() => readConfig({ ROCKET_API_PORT: 'x' }, '/r')).toThrow();
    expect(readConfig({}, '/r').openPage).toBe(true);
    expect(readConfig({ ROCKET_OPEN: '0' }, '/r').openPage).toBe(false);
  });
});

describe('GET /api/syncs', () => {
  it('lists the syncs with their warnings, and the latest ones are in the status', async () => {
    expect((await app.inject('/api/syncs')).json()).toEqual([]);
    const thin = payload();
    thin.payloads.history = { error: '403' };
    await post('/api/ingest', thin);
    expect((await app.inject('/api/syncs')).json()).toEqual([
      {
        id: 1,
        receivedAt: '2026-12-16T19:00:00.000Z',
        localDate: '2026-12-16',
        via: 'bookmarklet',
        playlists: 4,
        rated: 4,
        historyPoints: 0,
        seasons: 2,
        hasLifetime: true,
        failed: ['history'],
        warnings: ['The history request failed.'],
        gapDays: null,
      },
    ]);
    expect((await app.inject('/api/status')).json().warnings).toEqual([
      'The history request failed.',
    ]);
  });
});

describe('GET /api/status', () => {
  it('picks up a saved file only while a sync is pending', async () => {
    await app.close();
    const downloads = join(rawRoot, 'downloads');
    mkdirSync(downloads);
    const config: Config = {
      ...readConfig({ ROCKET_PLAYER: 'DemoPlayer' }, '/nowhere'),
      rawRoot: join(rawRoot, 'raw'),
      dataDir: rawRoot,
      downloads,
    };
    const waiting = createWaiting({ db, config, now: () => clock, timeZone: 'UTC' });
    app = buildApp({ db, config, waiting, open: (url) => opened.push(url), now: () => clock });
    const file = join(downloads, 'rocket-sync-a.json');
    writeFileSync(file, JSON.stringify(payload({ collectedAt: '2026-12-16T19:00:30.000Z' })));

    clock = new Date('2026-12-16T19:01:00.000Z');
    expect((await app.inject('/api/status')).json()).toMatchObject({ lastSync: null });
    clock = new Date('2026-12-16T19:00:00.000Z');
    await post('/api/sync/start', {});
    clock = new Date('2026-12-16T19:01:00.000Z');
    expect((await app.inject('/api/status')).json()).toMatchObject({
      lastSync: { receivedAt: '2026-12-16T19:00:30.000Z', via: 'file' },
      pending: false,
      importProblem: null,
    });
    expect(existsSync(file)).toBe(false);
  });

  it('is stale with no sync, then fresh after one, then stale after 24 hours', async () => {
    let status = (await app.inject('/api/status')).json();
    expect(status).toEqual({
      demo: false,
      configured: true,
      player: 'DemoPlayer',
      lastSync: null,
      revision: 0,
      stale: true,
      pending: false,
      warnings: [],
      importProblem: null,
    });
    expect((await post('/api/ingest', payload())).statusCode).toBe(200);
    status = (await app.inject('/api/status')).json();
    expect(status.lastSync).toEqual({ receivedAt: '2026-12-16T19:00:00.000Z', via: 'bookmarklet' });
    expect(status.stale).toBe(false);
    clock = new Date('2026-12-17T19:00:01.000Z');
    expect((await app.inject('/api/status')).json().stale).toBe(true);
  });

  it('reports not configured without a player, and demo as configured', async () => {
    await app.close();
    app = make({});
    expect((await app.inject('/api/status')).json()).toMatchObject({
      configured: false,
      player: null,
    });
    await app.close();
    app = make({ ROCKET_DEMO: '1' });
    expect((await app.inject('/api/status')).json()).toMatchObject({
      demo: true,
      configured: true,
      player: 'DemoPlayer',
      stale: false,
    });
  });
});

describe('POST /api/sync/start', () => {
  it('opens the profile URL, marks pending, and clears it when a sync arrives', async () => {
    const res = await post('/api/sync/start', {});
    expect(res.statusCode).toBe(200);
    const url =
      'https://rocketleague.tracker.network/rocket-league/profile/epic/DemoPlayer/overview';
    expect(res.json()).toEqual({ url });
    expect(opened).toEqual([url]);
    expect((await app.inject('/api/status')).json().pending).toBe(true);

    clock = new Date('2026-12-16T19:04:59.000Z');
    expect((await app.inject('/api/status')).json().pending).toBe(true);
    clock = new Date('2026-12-16T19:05:01.000Z');
    expect((await app.inject('/api/status')).json().pending).toBe(false);

    clock = new Date('2026-12-16T19:06:00.000Z');
    await post('/api/sync/start', {});
    clock = new Date('2026-12-16T19:07:00.000Z');
    await post('/api/ingest', payload());
    expect((await app.inject('/api/status')).json().pending).toBe(false);
  });

  it('encodes the player name', async () => {
    await app.close();
    app = make({ ROCKET_PLAYER: 'A B/c', ROCKET_PLATFORM: 'steam' });
    const res = await post('/api/sync/start', {});
    expect(res.json().url).toContain('/profile/steam/A%20B%2Fc/overview');
  });

  it('answers 409 in demo mode and never opens anything', async () => {
    await app.close();
    app = make({ ROCKET_DEMO: '1' });
    expect((await post('/api/sync/start', {})).statusCode).toBe(409);
    expect(opened).toEqual([]);
  });

  it('answers 409 when no player is configured', async () => {
    await app.close();
    app = make({});
    expect((await post('/api/sync/start', {})).statusCode).toBe(409);
    expect(opened).toEqual([]);
  });
});

/** A payload whose only past-season request failed. */
function seasonFailing(season: number) {
  const body = payload();
  (body.payloads as { seasons: Record<string, unknown> }).seasons = {
    [String(season)]: { error: 'NetworkError when attempting to fetch resource.' },
  };
  return body;
}

async function planFor(currentSeason: number): Promise<number[]> {
  return (await app.inject(`/api/sync/plan?currentSeason=${currentSeason}`)).json().seasons;
}

async function statusWarnings(): Promise<string[]> {
  return (await app.inject('/api/status')).json().warnings;
}

describe('GET /api/sync/plan', () => {
  it('asks for every past season at first, none after they are stored', async () => {
    let res = await app.inject('/api/sync/plan?currentSeason=4');
    expect(res.json()).toEqual({ seasons: [1, 2, 3], minCollectorVersion: 1 });
    const body = payload();
    (body.payloads as { seasons: Record<string, unknown> }).seasons = {
      '1': fixture('season-empty.json'),
      '38': fixture('season-38.json'),
    };
    await post('/api/ingest', body);
    res = await app.inject('/api/sync/plan?currentSeason=40');
    const seasons: number[] = res.json().seasons;
    expect(seasons).toContain(2);
    expect(seasons).toContain(36);
    expect(seasons).not.toContain(1);
    expect(seasons).not.toContain(38);
    expect(seasons).not.toContain(39);
  });

  it('waits a week before asking again for a season that failed', async () => {
    const body = payload();
    (body.payloads as { seasons: Record<string, unknown> }).seasons = {
      '1': { error: 'NetworkError when attempting to fetch resource.' },
      '2': fixture('season-empty.json'),
    };
    await post('/api/ingest', body);
    expect(await planFor(4)).toEqual([3]);
    clock = new Date(clock.getTime() + 7 * 24 * 60 * 60 * 1000);
    expect(await planFor(4)).toEqual([1, 3]);
  });

  it('warns about a failed season once, not when it fails again', async () => {
    await post('/api/ingest', seasonFailing(37));
    expect(await statusWarnings()).toContain('1 past season could not be read.');
    clock = new Date(clock.getTime() + 60_000);
    await post('/api/ingest', seasonFailing(37));
    expect(await statusWarnings()).toEqual([]);
  });

  it('rejects a missing or bad currentSeason', async () => {
    for (const q of ['', '?currentSeason=x', '?currentSeason=0', '?currentSeason=1.5'])
      expect((await app.inject(`/api/sync/plan${q}`)).statusCode).toBe(400);
  });
});

describe('CORS', () => {
  it('answers the preflight and sets the origin on the two bookmarklet routes only', async () => {
    for (const url of ['/api/ingest', '/api/sync/plan']) {
      const res = await app.inject({
        method: 'OPTIONS',
        url,
        headers: { origin: TRACKER_ORIGIN, 'access-control-request-method': 'POST' },
      });
      expect(res.statusCode).toBe(204);
      expect(res.headers['access-control-allow-origin']).toBe(TRACKER_ORIGIN);
      expect(res.headers['access-control-allow-headers']).toBe('Content-Type');
    }
    const plan = await app.inject('/api/sync/plan?currentSeason=2');
    expect(plan.headers['access-control-allow-origin']).toBe(TRACKER_ORIGIN);
    const ingested = await post('/api/ingest', { nope: true });
    expect(ingested.statusCode).toBe(400);
    expect(ingested.headers['access-control-allow-origin']).toBe(TRACKER_ORIGIN);
    for (const url of ['/api/status', '/api/dashboard', '/api/syncs']) {
      const res = await app.inject({ url, headers: { origin: TRACKER_ORIGIN } });
      expect(res.headers['access-control-allow-origin']).toBeUndefined();
    }
    const imported = await post('/api/import', { nope: true });
    expect(imported.headers['access-control-allow-origin']).toBeUndefined();
    const preflight = await app.inject({ method: 'OPTIONS', url: '/api/status' });
    expect(preflight.headers['access-control-allow-origin']).toBeUndefined();
  });
});

describe('where a request comes from', () => {
  it('refuses a Host that is not this machine', async () => {
    const res = await app.inject({ url: '/api/status', headers: { host: 'evil.example:3100' } });
    expect(res.statusCode).toBe(403);
    const own = await app.inject({ url: '/api/status', headers: { host: '127.0.0.1:3100' } });
    expect(own.statusCode).toBe(200);
  });

  it('refuses a change asked for by another site, and opens nothing', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/api/sync/start',
      headers: { origin: 'https://evil.example' },
    });
    expect(res.statusCode).toBe(403);
    expect(opened).toEqual([]);
  });

  it('lets Tracker post to ingest only', () => {
    expect(allowed('POST', '/api/ingest', 'localhost:3100', TRACKER_ORIGIN)).toBe(true);
    expect(allowed('POST', '/api/import', 'localhost:3100', TRACKER_ORIGIN)).toBe(false);
    expect(allowed('POST', '/api/sync/start', 'localhost:3100', TRACKER_ORIGIN)).toBe(false);
    expect(allowed('POST', '/api/import', '127.0.0.1:3100', 'http://127.0.0.1:3100')).toBe(true);
    expect(allowed('POST', '/api/import', 'localhost:5180', 'http://localhost:5180')).toBe(true);
    expect(allowed('POST', '/api/import', '[::1]:3100', undefined)).toBe(true);
    expect(allowed('GET', '/api/status', undefined, undefined)).toBe(false);
  });
});

describe('POST /api/ingest and /api/import', () => {
  it('refuses a season or playlist key that is not a number and writes nothing', async () => {
    const base = payload();
    for (const part of ['seasons', 'distribution']) {
      const res = await post('/api/ingest', {
        ...base,
        payloads: { ...base.payloads, [part]: { '../../escape': { data: [] } } },
      });
      expect(res.statusCode).toBe(400);
    }
    expect(readdirSync(rawRoot)).toEqual([]);
    expect(db.prepare('SELECT count(*) AS n FROM sync').get()).toEqual({ n: 0 });
  });

  it('keeps the stored peaks when a later profile has none', async () => {
    await post('/api/ingest', payload());
    const before = db.prepare('SELECT count(*) AS n FROM all_time_peak').get() as { n: number };
    expect(before.n).toBeGreaterThan(0);
    clock = new Date('2026-12-17T19:00:00.000Z');
    const thin = payload();
    const profile = structuredClone(thin.payloads.profile);
    profile.data.segments = profile.data.segments.filter(
      (segment: { type: string }) => segment.type !== 'peak-rating',
    );
    await post('/api/ingest', { ...thin, payloads: { ...thin.payloads, profile } });
    expect(db.prepare('SELECT count(*) AS n FROM sync').get()).toEqual({ n: 2 });
    expect(db.prepare('SELECT count(*) AS n FROM all_time_peak').get()).toEqual(before);
  });

  it('stores a sync and reports counts', async () => {
    const res = await post('/api/ingest', payload());
    expect(res.statusCode).toBe(200);
    expect(res.json()).toMatchObject({ ok: true, syncId: 1, seasons: 2 });
    expect(res.json().points).toBeGreaterThan(0);
  });

  it('records the file import with via file', async () => {
    expect((await post('/api/import', payload())).statusCode).toBe(200);
    expect((await app.inject('/api/status')).json().lastSync.via).toBe('file');
  });

  it('keeps waiting when an imported file was collected before the sync began', async () => {
    await post('/api/sync/start', {});
    await post('/api/import', payload());
    let status = (await app.inject('/api/status')).json();
    expect(status).toMatchObject({ pending: true, revision: 1 });
    clock = new Date('2026-12-16T19:03:00.000Z');
    await post('/api/import', payload({ collectedAt: '2026-12-16T19:02:00.000Z' }));
    status = (await app.inject('/api/status')).json();
    expect(status).toMatchObject({ pending: false, revision: 2 });
  });

  it('answers 400 for a malformed body', async () => {
    expect((await post('/api/ingest', { collectorVersion: 1 })).statusCode).toBe(400);
    const bad = await app.inject({
      method: 'POST',
      url: '/api/ingest',
      headers: { 'content-type': 'application/json' },
      payload: '{not json',
    });
    expect(bad.statusCode).toBe(400);
    expect(bad.json().error).toBeTypeOf('string');
  });

  it('answers 422 for the wrong player and stores nothing', async () => {
    await app.close();
    app = make({ ROCKET_PLAYER: 'SomeoneElse' });
    const res = await post('/api/ingest', payload());
    expect(res.statusCode).toBe(422);
    expect((await app.inject('/api/status')).json().lastSync).toBeNull();
  });

  it('answers 426 for an old collector', async () => {
    const res = await post('/api/ingest', payload({ collectorVersion: 0 }));
    expect(res.statusCode).toBe(426);
    expect(res.json().error).toContain('Update the Rocket Sync bookmark');
    expect((await app.inject('/api/status')).json().lastSync).toBeNull();
  });

  it('answers 409 when no player is configured', async () => {
    await app.close();
    app = make({});
    expect((await post('/api/ingest', payload())).statusCode).toBe(409);
  });

  it('answers 413 above the 10 MB limit', async () => {
    const big = payload();
    (big.payloads as any).sessions = { pad: 'x'.repeat(10 * 1024 * 1024) };
    expect((await post('/api/ingest', big)).statusCode).toBe(413);
  });
});

const playlistIds = async () =>
  (await app.inject('/api/dashboard')).json().series.map((s: any) => s.playlistId);

describe('GET /api/dashboard, series', () => {
  it('holds the main playlists first, then every other one with data', async () => {
    expect(await playlistIds()).toEqual([10, 11, 13]);
    await post('/api/ingest', payload());
    expect(await playlistIds()).toEqual([10, 11, 13, 0]);
  });

  it('has the points and season markers of each', async () => {
    await post('/api/ingest', payload());
    const res = await app.inject('/api/dashboard');
    expect(res.statusCode).toBe(200);
    const three = res.json().series.find((s: any) => s.playlistId === 13);
    expect(three.points.at(-1)).toMatchObject({ date: '2026-12-16', source: 'sync' });
    expect(three.seasonMarkers).toEqual([{ season: expect.any(Number), date: '2026-12-16' }]);
  });
});

/** A second sync a day later with new counts, ratings and lifetime wins. */
async function secondSync(change: {
  counts: Record<number, [matches: number, rating: number]>;
  wins: number;
  sessionCount?: number;
  lifetime?: Record<string, number>;
}) {
  clock = new Date('2026-12-17T10:00:00.000Z');
  const next = payload({ collectedAt: '2026-12-17T09:50:00.000Z' });
  for (const seg of next.payloads.profile.data.segments as any[]) {
    if (seg.type === 'overview') {
      seg.stats.wins.value = change.wins;
      for (const [stat, add] of Object.entries(change.lifetime ?? {})) seg.stats[stat].value += add;
    }
    const set = seg.type === 'playlist' ? change.counts[seg.attributes.playlistId] : undefined;
    if (set) {
      seg.stats.matchesPlayed.value = set[0];
      seg.stats.rating.value = set[1];
    }
  }
  if (change.sessionCount !== undefined)
    for (const item of next.payloads.sessions.data.items as any[])
      for (const match of item.matches)
        if (match.metadata.playlist.startsWith('Ranked Standard'))
          match.stats.matchesPlayed.value = change.sessionCount;
  expect((await post('/api/ingest', next)).statusCode).toBe(200);
  const series = (await app.inject('/api/dashboard')).json().series;
  return (id: number) => series.find((s: any) => s.playlistId === id);
}

describe('GET /api/dashboard, results', () => {
  it('has none and no step before a second sync', async () => {
    await post('/api/ingest', payload());
    const three = (await app.inject('/api/dashboard'))
      .json()
      .series.find((s: any) => s.playlistId === 13);
    expect(three.results).toEqual([]);
    expect(three.step).toBeNull();
  });

  it('reads the lifetime wins of a clean interval', async () => {
    await post('/api/ingest', payload());
    const of = await secondSync({ counts: { 13: [43, 1028] }, wins: 1502 });
    expect(of(13).results).toEqual([
      { date: '2026-12-17', wins: 2, losses: 1, source: 'lifetime', known: 3 },
    ]);
    expect(of(11).results).toEqual([
      { date: '2026-12-17', wins: 0, losses: 0, source: 'none', known: 0 },
    ]);
  });

  it('counts stored match results that cover the interval', async () => {
    await post('/api/ingest', payload());
    const of = await secondSync({ counts: { 13: [41, 1019] }, wins: 1500, sessionCount: 41 });
    expect(of(13).results).toEqual([
      { date: '2026-12-17', wins: 1, losses: 0, source: 'matches', known: 1 },
    ]);
  });

  it('estimates when two playlists moved', async () => {
    await post('/api/ingest', payload());
    const of = await secondSync({ counts: { 13: [46, 1028], 11: [13, 896] }, wins: 1504 });
    expect(of(13).results).toEqual([
      { date: '2026-12-17', wins: 4, losses: 2, source: 'estimated', known: 0 },
    ]);
    expect(of(11).results[0]).toMatchObject({ wins: 0, losses: 1, source: 'estimated' });
  });
});

const dashboardReport = async () => (await app.inject('/api/dashboard')).json().report;

describe('session report', () => {
  it('is null before a second sync', async () => {
    expect(await dashboardReport()).toBeNull();
    await post('/api/ingest', payload());
    expect(await dashboardReport()).toBeNull();
  });

  it('reports the latest sync against the one before it', async () => {
    await post('/api/ingest', payload());
    await secondSync({ counts: { 13: [43, 1028] }, wins: 1502 });
    const report = await dashboardReport();
    expect(report).toMatchObject({ syncId: 2, previousSyncId: 1, matches: 3 });
    expect(report.playlists).toHaveLength(1);
    expect(report.playlists[0]).toMatchObject({
      playlistId: 13,
      ratingTo: 1028,
      matches: 3,
      result: { wins: 2, losses: 1, source: 'lifetime' },
    });
    expect(report.lifetime).toEqual([
      { stat: 'wins', change: 2, matches: 3, rate: 0.7, rate30: null, comparison: null },
    ]);
  });

  it('answers for a past sync, null for the first and 404 for an unknown id', async () => {
    await post('/api/ingest', payload());
    await secondSync({ counts: { 13: [43, 1028] }, wins: 1502 });
    const second = await app.inject('/api/report?sync=2');
    expect(second.statusCode).toBe(200);
    expect(second.json()).toEqual(await dashboardReport());
    const first = await app.inject('/api/report?sync=1');
    expect(first.statusCode).toBe(200);
    expect(first.body).toBe('null');
    expect((await app.inject('/api/report?sync=9')).statusCode).toBe(404);
    expect((await app.inject('/api/report?sync=x')).statusCode).toBe(400);
    expect((await app.inject('/api/report')).statusCode).toBe(400);
  });

  it('leaves a failed sync out', async () => {
    await post('/api/ingest', payload());
    await secondSync({ counts: { 13: [43, 1028] }, wins: 1502 });
    db.prepare(
      `INSERT INTO sync (id, received_at, collected_at, local_date, collector_version, via,
         playlists, rated, has_lifetime, failed)
       VALUES (3, '2026-12-17T12:00:00.000Z', '2026-12-17T11:59:00.000Z', '2026-12-17', 1,
         'file', 0, 0, 0, '[]')`,
    ).run();
    expect(await dashboardReport()).toMatchObject({ syncId: 2, previousSyncId: 1 });
    expect((await app.inject('/api/report?sync=3')).body).toBe('null');
  });
});

const clean = async () => (await app.inject('/api/dashboard')).json().clean;

describe('GET /api/dashboard, clean intervals', () => {
  it('has none before a second sync', async () => {
    await post('/api/ingest', payload());
    expect(await clean()).toEqual([]);
  });

  it('gives the lifetime differences of a clean interval', async () => {
    await post('/api/ingest', payload());
    await secondSync({
      counts: { 13: [43, 1028] },
      wins: 1502,
      lifetime: { goals: 4, assists: 2, saves: 5, shots: 9, mVPs: 1 },
    });
    expect(await clean()).toEqual([
      {
        date: '2026-12-17',
        playlistId: 13,
        matches: 3,
        change: 18,
        counts: { goals: 4, assists: 2, saves: 5, shots: 9, mvps: 1 },
      },
    ]);
  });

  it('leaves out an interval where two playlists moved', async () => {
    await post('/api/ingest', payload());
    await secondSync({ counts: { 13: [46, 1028], 11: [13, 896] }, wins: 1504 });
    expect(await clean()).toEqual([]);
  });
});

describe('GET /api/dashboard, overview', () => {
  it('is empty before any sync', async () => {
    expect((await app.inject('/api/dashboard')).json().overview).toEqual({
      playlists: [],
      lifetime: null,
      allTimePeaks: [],
      seasonResults: [],
    });
  });

  it('returns the latest snapshots, lifetime, peaks and season results without markers', async () => {
    await post('/api/ingest', payload());
    clock = new Date('2026-12-17T10:00:00.000Z');
    const second = payload();
    const seg = second.payloads.profile.data.segments.find(
      (s: any) => s.type === 'playlist' && s.attributes.playlistId === 13,
    );
    seg.stats.rating.value = 1234;
    await post('/api/ingest', second);

    const body = (await app.inject('/api/dashboard')).json().overview;
    const three = body.playlists.find((p: any) => p.playlistId === 13);
    expect(three).toMatchObject({ rating: 1234, localDate: '2026-12-17' });
    expect(new Set(body.playlists.map((p: any) => p.playlistId)).size).toBe(body.playlists.length);
    expect(body.lifetime).toMatchObject({ localDate: '2026-12-17' });
    expect(body.lifetime.goals).toBeTypeOf('number');
    expect(body.allTimePeaks.length).toBeGreaterThan(0);
    expect(body.seasonResults.length).toBeGreaterThan(0);
    expect(body.seasonResults.every((r: any) => r.playlistId >= 0)).toBe(true);
    const seasons = body.seasonResults.map((r: any) => r.season);
    expect(seasons).toEqual(seasons.toSorted((a: number, b: number) => b - a));
  });
});

describe('GET /api/dashboard, lifetime', () => {
  it('is empty before any sync', async () => {
    expect((await app.inject('/api/dashboard')).json().lifetime).toEqual([]);
  });

  it('returns one row per sync, ascending, with the lifetime counts', async () => {
    await post('/api/ingest', payload());
    clock = new Date('2026-12-17T10:00:00.000Z');
    await post('/api/ingest', payload());
    const rows = (await app.inject('/api/dashboard')).json().lifetime;
    expect(rows).toHaveLength(2);
    expect(rows.map((r: any) => r.localDate)).toEqual(['2026-12-16', '2026-12-17']);
    expect(Object.keys(rows[0]).toSorted()).toEqual(
      [
        'assists',
        'goals',
        'localDate',
        'matchesSince',
        'mvps',
        'saves',
        'shots',
        'wins',
      ].toSorted(),
    );
    expect(rows[0].goals).toBeTypeOf('number');
    // The same payload twice: nothing was played in between.
    expect(rows.map((r: any) => r.matchesSince)).toEqual([null, 0]);
  });
});

describe('rebuild', () => {
  it('replays the raw folders into a fresh database', async () => {
    await post('/api/ingest', payload());
    clock = new Date('2026-12-17T10:00:00.000Z');
    await post('/api/ingest', payload());
    const before = (await app.inject('/api/dashboard')).json();
    const dbPath = join(rawRoot, '..', `rebuilt-${Date.now()}.db`);
    try {
      expect(rebuildDatabase(dbPath, rawRoot, 'DemoPlayer', 'UTC')).toBe(2);
      const rebuilt = openDb(dbPath);
      try {
        const copy = buildApp({
          db: rebuilt,
          config: { ...readConfig({ ROCKET_PLAYER: 'DemoPlayer' }, '/x'), rawRoot },
          open: () => {},
          now: () => clock,
        });
        const after = (await copy.inject('/api/dashboard')).json();
        expect(after).toEqual(before);
        const status = (await copy.inject('/api/status')).json();
        expect(status.lastSync).toEqual({ receivedAt: '2026-12-17T10:00:00.000Z', via: 'rebuild' });
        await copy.close();
      } finally {
        rebuilt.close();
      }
    } finally {
      for (const s of ['', '-wal', '-shm']) rmSync(`${dbPath}${s}`, { force: true });
    }
  });
});

describe('a rebuild that fails', () => {
  it('leaves the database as it was', async () => {
    await post('/api/ingest', payload());
    const dbPath = join(rawRoot, '..', `kept-${Date.now()}.db`);
    try {
      expect(rebuildDatabase(dbPath, rawRoot, 'DemoPlayer', 'UTC')).toBe(1);
      const size = readFileSync(dbPath).length;
      expect(() => rebuildDatabase(dbPath, rawRoot, 'SomeoneElse', 'UTC')).toThrow();
      expect(readFileSync(dbPath).length).toBe(size);
      expect(existsSync(`${dbPath}.rebuild`)).toBe(false);
    } finally {
      for (const suffix of ['', '-wal', '-shm']) rmSync(`${dbPath}${suffix}`, { force: true });
    }
  });
});
