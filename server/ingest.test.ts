import { mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { gunzipSync } from 'node:zlib';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { openDb, type Db } from './db.ts';
import { IngestError, ingest, localDate, type IngestPayload } from './ingest.ts';
import { lastSync, lifetimeRows, overview, recentSyncs, revision } from './overview.ts';
import { populations } from './population.ts';
import { replayRaw } from './rebuild.ts';
import { dailySeries, seasonMarkers } from './series.ts';

const FIXTURES = new URL('../fixtures/tracker/', import.meta.url);

function fixture(name: string): any {
  return JSON.parse(readFileSync(new URL(name, FIXTURES), 'utf8'));
}

function payload(): IngestPayload {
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
  };
}

function setRating(p: IngestPayload, playlistId: number, rating: number): void {
  const segment = p.payloads.profile.data.segments.find(
    (s: any) => s.type === 'playlist' && s.attributes.playlistId === playlistId,
  );
  segment.stats.rating.value = rating;
}

function count(db: Db, table: string): number {
  return (db.prepare(`SELECT count(*) AS n FROM ${table}`).get() as { n: number }).n;
}

let db: Db;
let rawRoot: string;

const options = (iso: string, extra = {}) => ({
  player: 'DemoPlayer',
  now: () => new Date(iso),
  timeZone: 'UTC',
  ...extra,
});

beforeEach(() => {
  db = openDb(':memory:');
  rawRoot = mkdtempSync(join(tmpdir(), 'rocket-raw-'));
});

afterEach(() => {
  db.close();
  rmSync(rawRoot, { recursive: true, force: true });
});

describe('openDb', () => {
  it('applies the migrations once and records their names', () => {
    const names = db.prepare('SELECT name FROM schema_migrations').all() as { name: string }[];
    expect(names.map((r) => r.name)).toEqual([
      '001_init.sql',
      '002_sync_health.sql',
      '003_match_result.sql',
      '004_distribution.sql',
      '005_next_division.sql',
      '006_previous_division.sql',
    ]);
    for (const table of [
      'sync',
      'snapshot',
      'lifetime',
      'history_point',
      'season_result',
      'all_time_peak',
      'match_result',
      'distribution',
    ])
      expect(count(db, table)).toBe(0);
  });
});

const dayIn = (timeZone: string, iso: string) => localDate(new Date(iso), timeZone);

describe('localDate', () => {
  it('counts play before 04:00 to the day before', () => {
    expect(dayIn('UTC', '2026-12-14T23:30:00.000Z')).toBe('2026-12-14');
    expect(dayIn('UTC', '2026-12-15T00:00:00.000Z')).toBe('2026-12-14');
    expect(dayIn('UTC', '2026-12-15T03:59:59.999Z')).toBe('2026-12-14');
    expect(dayIn('UTC', '2026-12-15T04:00:00.000Z')).toBe('2026-12-15');
    expect(dayIn('UTC', '2027-01-01T02:00:00.000Z')).toBe('2026-12-31');
  });

  it('keeps the boundary at 04:00 on the wall clock when the clocks change', () => {
    // Clocks go forward on 8 March 2026: 04:00 is 08:00 UTC.
    expect(dayIn('America/New_York', '2026-03-08T07:59:00.000Z')).toBe('2026-03-07');
    expect(dayIn('America/New_York', '2026-03-08T08:00:00.000Z')).toBe('2026-03-08');
    // Clocks go back on 1 November 2026: 04:00 is 09:00 UTC.
    expect(dayIn('America/New_York', '2026-11-01T08:59:00.000Z')).toBe('2026-10-31');
    expect(dayIn('America/New_York', '2026-11-01T09:00:00.000Z')).toBe('2026-11-01');
  });
});

describe('ingest', () => {
  it('stores a sync, its snapshots, lifetime, history, peaks and seasons', () => {
    const result = ingest(
      db,
      payload(),
      'bookmarklet',
      rawRoot,
      options('2026-12-16T18:41:00.000Z'),
    );
    expect(result).toEqual({ ok: true, syncId: 1, points: 22, seasons: 2 });

    expect(db.prepare('SELECT * FROM sync').all()).toEqual([
      {
        id: 1,
        received_at: '2026-12-16T18:41:00.000Z',
        collected_at: '2026-12-16T18:40:00.000Z',
        local_date: '2026-12-16',
        collector_version: 1,
        via: 'bookmarklet',
        raw_dir: '2026-12-16T18-41-00.000Z',
        season: 39,
        playlists: 4,
        rated: 4,
        history_points: 22,
        seasons: 2,
        has_lifetime: 1,
        failed: '[]',
      },
    ]);
    expect(count(db, 'snapshot')).toBe(4);
    expect(count(db, 'lifetime')).toBe(1);
    expect(count(db, 'history_point')).toBe(22);
    expect(count(db, 'all_time_peak')).toBe(3);
    expect(db.prepare('SELECT * FROM snapshot WHERE playlist_id = 13').get()).toMatchObject({
      sync_id: 1,
      season: 39,
      rating: 1010,
      tier_id: 15,
      division_id: 1,
      matches_played: 40,
      win_streak: -1,
      percentile: 57,
      season_peak: 1033,
      to_next_division: 8,
      to_previous_division: 9,
    });
  });

  it('writes the raw payloads first, one folder per sync', () => {
    ingest(db, payload(), 'bookmarklet', rawRoot, options('2026-12-16T18:41:00.000Z'));
    const dir = join(rawRoot, '2026-12-16T18-41-00.000Z');
    expect(readdirSync(dir).toSorted()).toEqual([
      'history.json.gz',
      'meta.json.gz',
      'profile.json.gz',
      'season-37.json.gz',
      'season-38.json.gz',
      'sessions.json.gz',
    ]);
    const unzip = (name: string) =>
      JSON.parse(gunzipSync(readFileSync(join(dir, name))).toString('utf8'));
    expect(unzip('profile.json.gz')).toEqual(fixture('profile.json'));
    expect(unzip('meta.json.gz')).toEqual({
      collectorVersion: 1,
      collectedAt: '2026-12-16T18:40:00.000Z',
      profilePath: '/rocket-league/profile/epic/DemoPlayer/overview',
    });
  });

  it('keeps the season result of the current season and fills past seasons', () => {
    ingest(db, payload(), 'bookmarklet', rawRoot, options('2026-12-16T18:41:00.000Z'));
    const rows = db
      .prepare('SELECT season, count(*) AS n FROM season_result GROUP BY season ORDER BY season')
      .all();
    expect(rows).toEqual([
      { season: 37, n: 1 },
      { season: 38, n: 4 },
      { season: 39, n: 4 },
    ]);
  });

  it('marks a season that came back empty with playlist id -1', () => {
    ingest(db, payload(), 'bookmarklet', rawRoot, options('2026-12-16T18:41:00.000Z'));
    expect(db.prepare('SELECT * FROM season_result WHERE season = 37').all()).toEqual([
      {
        season: 37,
        playlist_id: -1,
        rating: null,
        tier_id: null,
        division_id: null,
        matches_played: null,
        season_peak: null,
      },
    ]);
  });

  it('does not mark a season whose request failed', () => {
    const p = payload();
    p.payloads.seasons = { '37': { error: '500' } };
    const result = ingest(db, p, 'bookmarklet', rawRoot, options('2026-12-16T18:41:00.000Z'));
    expect(result.seasons).toBe(0);
    expect(db.prepare('SELECT * FROM season_result WHERE season = 37').all()).toEqual([]);
  });

  it('continues without history or sessions when those requests failed', () => {
    const p = payload();
    p.payloads.history = { error: '403' };
    p.payloads.sessions = { error: '403' };
    const result = ingest(db, p, 'file', rawRoot, options('2026-12-16T18:41:00.000Z'));
    expect(result.points).toBe(0);
    expect(count(db, 'snapshot')).toBe(4);
    expect(count(db, 'match_result')).toBe(0);
  });

  it('works out the local date in the given time zone', () => {
    ingest(db, payload(), 'bookmarklet', rawRoot, {
      ...options('2026-12-16T23:30:00.000Z'),
      timeZone: 'Pacific/Auckland',
    });
    expect(db.prepare('SELECT local_date FROM sync').get()).toEqual({ local_date: '2026-12-17' });
  });

  it('upserts history points and replaces all-time peaks on every sync', () => {
    ingest(db, payload(), 'bookmarklet', rawRoot, options('2026-12-16T18:41:00.000Z'));
    const again = payload();
    again.payloads.history.data['13'][0].rating = 1001;
    again.payloads.profile.data.segments = again.payloads.profile.data.segments.filter(
      (s: any) => !(s.type === 'peak-rating' && s.attributes.playlistId === 10),
    );
    ingest(db, again, 'bookmarklet', rawRoot, options('2026-12-17T18:41:00.000Z'));
    expect(count(db, 'history_point')).toBe(22);
    expect(
      db
        .prepare("SELECT rating FROM history_point WHERE playlist_id = 13 AND date = '2026-01-05'")
        .get(),
    ).toEqual({ rating: 1001 });
    expect(count(db, 'all_time_peak')).toBe(2);
    expect(count(db, 'sync')).toBe(2);
  });

  it('refuses the wrong player, case-insensitively, and stores nothing', () => {
    const wrong = () =>
      ingest(db, payload(), 'bookmarklet', rawRoot, {
        ...options('2026-12-16T18:41:00.000Z'),
        player: 'SomeoneElse',
      });
    expect(wrong).toThrow(IngestError);
    try {
      wrong();
    } catch (error) {
      expect((error as IngestError).status).toBe(422);
    }
    for (const table of [
      'sync',
      'snapshot',
      'lifetime',
      'history_point',
      'season_result',
      'all_time_peak',
      'match_result',
      'distribution',
    ])
      expect(count(db, table)).toBe(0);
    expect(readdirSync(rawRoot)).toEqual([]);

    expect(() =>
      ingest(db, payload(), 'bookmarklet', rawRoot, {
        ...options('2026-12-16T18:41:00.000Z'),
        player: 'demoplayer',
      }),
    ).not.toThrow();
  });

  it('rejects a malformed body with status 400 and stores nothing', () => {
    const bad: unknown[] = [
      null,
      'x',
      {},
      { collectorVersion: 1, collectedAt: 'x', profilePath: '/', payloads: {} },
      { ...payload(), collectorVersion: 'one' },
      { ...payload(), payloads: { ...payload().payloads, profile: { error: '403' } } },
    ];
    for (const body of bad) {
      try {
        ingest(
          db,
          body as IngestPayload,
          'bookmarklet',
          rawRoot,
          options('2026-12-16T18:41:00.000Z'),
        );
        expect.unreachable();
      } catch (error) {
        expect(error).toBeInstanceOf(IngestError);
        expect((error as IngestError).status).toBe(400);
      }
    }
    expect(count(db, 'sync')).toBe(0);
    expect(readdirSync(rawRoot)).toEqual([]);
  });

  it('rolls back everything if storing fails part-way', () => {
    const p = payload();
    p.payloads.history = {
      data: { '13': [{ rating: 1000, collectDate: '2026-01-05T00:00:00+00:00' }] },
    };
    db.exec('DROP TABLE all_time_peak');
    expect(() =>
      ingest(db, p, 'bookmarklet', rawRoot, options('2026-12-16T18:41:00.000Z')),
    ).toThrow();
    expect(count(db, 'sync')).toBe(0);
    expect(count(db, 'snapshot')).toBe(0);
    expect(count(db, 'history_point')).toBe(0);
  });

  it('does not write raw files for demo data or when replaying a rebuild', () => {
    ingest(db, payload(), 'demo', rawRoot, options('2026-12-16T18:41:00.000Z'));
    expect(readdirSync(rawRoot)).toEqual([]);
    expect(db.prepare('SELECT raw_dir FROM sync').get()).toEqual({ raw_dir: null });

    ingest(db, payload(), 'rebuild', rawRoot, {
      ...options('2030-01-01T00:00:00.000Z'),
      receivedAt: '2026-12-17T10:00:00.000Z',
      rawDir: '2026-12-17T10-00-00.000Z',
    });
    expect(readdirSync(rawRoot)).toEqual([]);
    expect(db.prepare('SELECT received_at, raw_dir FROM sync WHERE id = 2').get()).toEqual({
      received_at: '2026-12-17T10:00:00.000Z',
      raw_dir: '2026-12-17T10-00-00.000Z',
    });
  });
});

const syncs = () => db.prepare('SELECT received_at, local_date, raw_dir FROM sync').all();

/** A file collected at `iso`, with its own 3v3 rating. */
function file(iso: string, rating = 1010): IngestPayload {
  const p = { ...payload(), collectedAt: iso };
  setRating(p, 13, rating);
  return p;
}

describe('ingest of a file', () => {
  const now = options('2026-12-20T12:00:00.000Z');

  it('counts for when it was collected', () => {
    ingest(db, file('2026-12-16T02:00:00.000Z'), 'file', rawRoot, now);
    expect(syncs()).toEqual([
      {
        received_at: '2026-12-16T02:00:00.000Z',
        local_date: '2026-12-15',
        raw_dir: '2026-12-16T02-00-00.000Z',
      },
    ]);
  });

  it('counts for now when the collected time is invalid or in the future', () => {
    ingest(db, file('yesterday'), 'file', rawRoot, now);
    ingest(db, file('2026-12-21T00:00:00.000Z'), 'file', rawRoot, now);
    expect(syncs().map((s) => s.received_at)).toEqual([
      '2026-12-20T12:00:00.000Z',
      '2026-12-20T12:00:00.000Z',
    ]);
  });

  it('answers a file stored before with that sync, writing nothing', () => {
    const at = '2026-12-16T18:40:00.000Z';
    ingest(db, file(at), 'bookmarklet', rawRoot, options('2026-12-16T18:40:01.000Z'));
    expect(ingest(db, file(at), 'file', rawRoot, now)).toEqual({
      ok: true,
      syncId: 1,
      points: 0,
      seasons: 0,
      duplicate: true,
    });
    expect(count(db, 'sync')).toBe(1);
    expect(readdirSync(rawRoot)).toHaveLength(1);
  });

  it('only fills holes when a newer sync is stored', () => {
    const newer = payload();
    newer.payloads.history.data['13'] = newer.payloads.history.data['13'].slice(1);
    newer.payloads.seasons = {};
    setRating(newer, 13, 1100);
    ingest(db, newer, 'bookmarklet', rawRoot, options('2026-12-18T18:00:00.000Z'));
    const peaks = db.prepare('SELECT * FROM all_time_peak').all();
    const current = db.prepare('SELECT * FROM season_result WHERE season = 39').all();

    const older = file('2026-12-16T18:00:00.000Z', 900);
    older.payloads.history.data['13'][1].rating = 1;
    older.payloads.profile.data.segments = older.payloads.profile.data.segments.filter(
      (s: any) => s.type !== 'peak-rating',
    );
    ingest(db, older, 'file', rawRoot, now);

    const history = db
      .prepare('SELECT date, rating FROM history_point WHERE playlist_id = 13 ORDER BY date')
      .all();
    expect(history.slice(0, 2)).toEqual([
      { date: '2026-01-05', rating: 1000 },
      { date: '2026-01-06', rating: 1009 },
    ]);
    expect(db.prepare('SELECT * FROM all_time_peak').all()).toEqual(peaks);
    expect(db.prepare('SELECT * FROM season_result WHERE season = 39').all()).toEqual(current);
    expect(count(db, 'season_result WHERE season = 38')).toBe(4);

    // The newer sync stays the latest everywhere; the older one adds its own day.
    expect(lastSync(db)?.receivedAt).toBe('2026-12-18T18:00:00.000Z');
    expect(revision(db)).toBe(2);
    const latest = overview(db);
    expect(latest.playlists.find((p) => p.playlistId === 13)).toMatchObject({
      rating: 1100,
      localDate: '2026-12-18',
    });
    expect(latest.lifetime?.localDate).toBe('2026-12-18');
    expect(lifetimeRows(db).map((r) => r.localDate)).toEqual(['2026-12-16', '2026-12-18']);
    expect(
      dailySeries(db, 13)
        .slice(-2)
        .map((x) => [x.date, x.rating]),
    ).toEqual([
      ['2026-12-16', 900],
      ['2026-12-18', 1100],
    ]);
  });

  it('does not replace a later sync of the same day', () => {
    ingest(db, file('x', 1100), 'bookmarklet', rawRoot, options('2026-12-16T20:00:00.000Z'));
    ingest(db, file('2026-12-16T10:00:00.000Z', 900), 'file', rawRoot, now);
    expect(dailySeries(db, 13).at(-1)).toMatchObject({ date: '2026-12-16', rating: 1100 });
  });
});

describe('dailySeries', () => {
  it('turns Tracker history into tracker-sourced points', () => {
    const p = payload();
    p.payloads.profile.data.segments = p.payloads.profile.data.segments.filter(
      (s: any) => s.type !== 'playlist',
    );
    ingest(db, p, 'bookmarklet', rawRoot, options('2026-12-16T18:41:00.000Z'));
    const points = dailySeries(db, 13);
    expect(points.map((x) => [x.date, x.rating, x.source, x.matches])).toEqual([
      ['2026-01-05', 1000, 'tracker', null],
      ['2026-01-06', 1009, 'tracker', null],
      ['2026-01-08', 991, 'tracker', null],
      ['2026-01-12', 1000, 'tracker', null],
      ['2026-01-14', 1018, 'tracker', null],
      ['2026-01-20', 1010, 'tracker', null],
    ]);
    expect(points[2]).toMatchObject({ tierId: 14, divisionId: 3 });
  });

  it('lets the sync point beat the tracker point on the same date', () => {
    ingest(db, payload(), 'bookmarklet', rawRoot, options('2026-01-14T12:00:00.000Z'));
    const points = dailySeries(db, 13);
    const day = points.filter((x) => x.date === '2026-01-14');
    expect(day).toEqual([
      {
        date: '2026-01-14',
        rating: 1010,
        tierId: 15,
        divisionId: 1,
        matches: 40,
        percentile: 57,
        source: 'sync',
      },
    ]);
    expect(points.map((x) => x.date)).toEqual(points.map((x) => x.date).toSorted());
    expect(points).toHaveLength(6);
  });

  it('adds a sync point on a date Tracker has no point for, in date order', () => {
    ingest(db, payload(), 'bookmarklet', rawRoot, options('2026-12-16T18:41:00.000Z'));
    const points = dailySeries(db, 13);
    expect(points.at(-1)).toMatchObject({ date: '2026-12-16', rating: 1010, source: 'sync' });
    expect(points).toHaveLength(7);
  });

  it('keeps one point for two syncs on the same day, the later one', () => {
    ingest(db, payload(), 'bookmarklet', rawRoot, options('2026-12-16T08:00:00.000Z'));
    const later = payload();
    setRating(later, 13, 1025);
    ingest(db, later, 'bookmarklet', rawRoot, options('2026-12-16T20:00:00.000Z'));
    const day = dailySeries(db, 13).filter((x) => x.date === '2026-12-16');
    expect(day).toHaveLength(1);
    expect(day[0]).toMatchObject({ rating: 1025, source: 'sync' });
  });

  it('leaves out a null rating, so the tracker point stands', () => {
    const p = payload();
    p.payloads.profile.data.segments.find(
      (s: any) => s.attributes?.playlistId === 13,
    ).stats.rating.value = null;
    ingest(db, p, 'bookmarklet', rawRoot, options('2026-01-14T12:00:00.000Z'));
    const day = dailySeries(db, 13).filter((x) => x.date === '2026-01-14');
    expect(day).toEqual([
      {
        date: '2026-01-14',
        rating: 1018,
        tierId: 15,
        divisionId: 1,
        matches: null,
        percentile: null,
        source: 'tracker',
      },
    ]);
  });

  it('is empty for a playlist with no data', () => {
    ingest(db, payload(), 'bookmarklet', rawRoot, options('2026-12-16T18:41:00.000Z'));
    expect(dailySeries(db, 99)).toEqual([]);
  });
});

describe('seasonMarkers', () => {
  it('is the first local date each season was seen in a sync', () => {
    ingest(db, payload(), 'bookmarklet', rawRoot, options('2026-12-16T08:00:00.000Z'));
    ingest(db, payload(), 'bookmarklet', rawRoot, options('2026-12-17T08:00:00.000Z'));
    const next = payload();
    next.payloads.profile.data.metadata.currentSeason = 40;
    ingest(db, next, 'bookmarklet', rawRoot, options('2026-12-20T08:00:00.000Z'));
    expect(seasonMarkers(db)).toEqual([
      { season: 39, date: '2026-12-16' },
      { season: 40, date: '2026-12-20' },
    ]);
  });

  it('is empty before any sync', () => {
    expect(seasonMarkers(db)).toEqual([]);
  });

  it('finds an earlier season start in the history, from the season results', () => {
    ingest(db, payload(), 'bookmarklet', rawRoot, options('2026-12-16T08:00:00.000Z'));
    db.exec('DELETE FROM history_point; DELETE FROM season_result');
    const point = db.prepare(
      'INSERT INTO history_point (playlist_id, date, rating, tier_id, division_id) VALUES (?, ?, ?, 15, 0)',
    );
    const result = db.prepare(
      'INSERT INTO season_result (season, playlist_id, rating, tier_id, division_id) VALUES (?, ?, ?, 15, 0)',
    );
    for (const [date, duel, standard] of [
      ['2026-09-20', 650, 1000],
      ['2026-09-23', 656, 1008],
      ['2026-10-02', 640, 984],
      ['2026-12-16', 660, 1021],
    ] as const) {
      point.run(10, date, duel);
      point.run(13, date, standard);
    }
    result.run(38, 10, 656);
    result.run(38, 13, 1008);
    // The current season's own result is not read as an end.
    result.run(39, 10, 660);
    result.run(39, 13, 1021);
    expect(seasonMarkers(db)).toEqual([{ season: 39, date: '2026-10-02' }]);
  });
});

const at = (day: number) => options(`2026-12-${day}T18:41:00.000Z`);

const expectCutShort = (rows: ReturnType<typeof recentSyncs>) => {
  expect(rows.map((r) => r.gapDays)).toEqual([3, null]);
  expect(rows[0]?.warnings).toEqual([
    expect.stringMatching(/^The rating history was cut short: \d+ points.* had 22\.$/),
    '1 past season could not be read.',
  ]);
  expect(rows[1]?.warnings).toEqual([]);
};

describe('recentSyncs', () => {
  it('warns about a sync whose history was cut short, also when replayed from the raw files', () => {
    ingest(db, payload(), 'bookmarklet', rawRoot, at(16));
    const cut = payload();
    for (const [id, points] of Object.entries<any[]>(cut.payloads.history.data))
      cut.payloads.history.data[id] = points.slice(0, 2);
    cut.payloads.seasons = { '37': { error: '500' } };
    ingest(db, cut, 'bookmarklet', rawRoot, at(19));

    expectCutShort(recentSyncs(db, 60));
    const rebuilt = openDb(':memory:');
    replayRaw(rebuilt, rawRoot, 'DemoPlayer', 'UTC');
    expectCutShort(recentSyncs(rebuilt, 60));
    rebuilt.close();
  });

  it('judges the oldest one listed against the sync before it', () => {
    ingest(db, payload(), 'bookmarklet', rawRoot, at(14));
    ingest(db, payload(), 'bookmarklet', rawRoot, at(16));
    expect(recentSyncs(db, 1)).toMatchObject([{ localDate: '2026-12-16', gapDays: 2 }]);
  });

  it('compares by receive time, not by the order of import', () => {
    ingest(db, payload(), 'bookmarklet', rawRoot, at(16));
    ingest(db, file('2026-12-10T18:00:00.000Z'), 'file', rawRoot, at(17));
    expect(recentSyncs(db, 60).map((r) => [r.id, r.gapDays])).toEqual([
      [1, 6],
      [2, null],
    ]);
  });
});

function matchRows(target: Db = db): unknown[] {
  return target
    .prepare(
      `SELECT playlist_id, season, season_count, result, rating_after, played_at, sync_id
       FROM match_result ORDER BY playlist_id`,
    )
    .all()
    .map((row) => ({ ...(row as object) }));
}

function firstMatch(p: IngestPayload): any {
  return p.payloads.sessions.data.items[0].matches[0];
}

describe('match results', () => {
  it('stores each match of the sessions under the sync season', () => {
    ingest(db, payload(), 'bookmarklet', rawRoot, at(16));
    const playedAt = '2026-12-16T18:36:53.992552+00:00';
    expect(matchRows()).toEqual([
      {
        playlist_id: 11,
        season: 39,
        season_count: 12,
        result: 'loss',
        rating_after: 905,
        played_at: playedAt,
        sync_id: 1,
      },
      {
        playlist_id: 13,
        season: 39,
        season_count: 40,
        result: 'win',
        rating_after: 1010,
        played_at: playedAt,
        sync_id: 1,
      },
    ]);
  });

  it('keeps the first row when a later sync sees the same match', () => {
    ingest(db, payload(), 'bookmarklet', rawRoot, at(16));
    const again = payload();
    firstMatch(again).metadata.result = 'defeat';
    ingest(db, again, 'bookmarklet', rawRoot, at(17));
    expect(matchRows()).toMatchObject([
      { playlist_id: 11, sync_id: 1 },
      { playlist_id: 13, result: 'win', sync_id: 1 },
    ]);
  });

  it('leaves out a match with a higher count than the playlist has this season', () => {
    const p = payload();
    firstMatch(p).stats.matchesPlayed.value = 41;
    ingest(db, p, 'bookmarklet', rawRoot, at(16));
    expect(matchRows()).toMatchObject([{ playlist_id: 11 }]);
  });

  it('stores no match when the profile has no current season', () => {
    const p = payload();
    delete p.payloads.profile.data.metadata.currentSeason;
    ingest(db, p, 'bookmarklet', rawRoot, at(16));
    expect(count(db, 'match_result')).toBe(0);
  });

  it('gives the same rows when replayed from the raw files', () => {
    ingest(db, payload(), 'bookmarklet', rawRoot, at(16));
    ingest(db, payload(), 'bookmarklet', rawRoot, at(17));
    const rebuilt = openDb(':memory:');
    replayRaw(rebuilt, rawRoot, 'DemoPlayer', 'UTC');
    expect(matchRows(rebuilt)).toEqual(matchRows());
    rebuilt.close();
  });
});

/** A collector version 2 payload: the fixture distribution for 2v2, and 1v1 and 3v3 as given. */
function withDistribution(others: Record<string, unknown> = {}): IngestPayload {
  const p = payload();
  p.collectorVersion = 2;
  p.payloads.distribution = { '11': fixture('distribution.shape.json'), ...others };
  return p;
}

function distributionRows(on: Db = db): unknown[] {
  return on
    .prepare(
      `SELECT sync_id, playlist_id, tier_id, division, players FROM distribution
       ORDER BY sync_id, playlist_id, tier_id, division`,
    )
    .all()
    .map((row) => ({ ...(row as object) }));
}

describe('distributions', () => {
  it('stores one row per tier and division of each playlist, under the sync', () => {
    ingest(db, withDistribution(), 'bookmarklet', rawRoot, at(16));
    const rows = distributionRows();
    expect(rows).toHaveLength(85);
    expect(rows[0]).toEqual({
      sync_id: 1,
      playlist_id: 11,
      tier_id: 1,
      division: 0,
      players: 3718,
    });
    expect(rows.at(-1)).toMatchObject({ playlist_id: 11, tier_id: 22, division: 0 });
  });

  it("keeps each sync's distribution, also from an older file", () => {
    ingest(db, withDistribution(), 'bookmarklet', rawRoot, at(17));
    ingest(db, withDistribution(), 'bookmarklet', rawRoot, at(16));
    const bySync = db
      .prepare('SELECT sync_id, count(*) AS n FROM distribution GROUP BY sync_id ORDER BY sync_id')
      .all()
      .map((row) => ({ ...(row as object) }));
    expect(bySync).toEqual([
      { sync_id: 1, n: 85 },
      { sync_id: 2, n: 85 },
    ]);
  });

  it('records a failed request by playlist and goes on with the others', () => {
    const p = withDistribution({ '10': { error: '403' }, '13': { error: '500' } });
    ingest(db, p, 'bookmarklet', rawRoot, at(16));
    expect(count(db, 'distribution')).toBe(85);
    expect(db.prepare('SELECT failed FROM sync').get()).toEqual({
      failed: JSON.stringify(['1v1 distribution', '3v3 distribution']),
    });
  });

  it('ignores a key that is not a ranked playlist', () => {
    const shape = fixture('distribution.shape.json');
    ingest(
      db,
      withDistribution({ '0': shape, '27': { error: '403' } }),
      'bookmarklet',
      rawRoot,
      at(16),
    );
    expect(db.prepare('SELECT DISTINCT playlist_id FROM distribution').all()).toEqual([
      { playlist_id: 11 },
    ]);
    expect(db.prepare('SELECT failed FROM sync').get()).toEqual({ failed: '[]' });
  });

  it('stores none for a version 1 sync and refuses an unreadable one', () => {
    ingest(db, payload(), 'bookmarklet', rawRoot, at(16));
    expect(count(db, 'distribution')).toBe(0);
    const p = payload();
    (p.payloads as Record<string, unknown>).distribution = [1, 2];
    expect(() => ingest(db, p, 'bookmarklet', rawRoot, at(17))).toThrow(
      'The distributions are not readable',
    );
  });

  it('keeps the raw responses and gives the same rows when replayed', () => {
    ingest(db, withDistribution({ '10': { error: '403' } }), 'bookmarklet', rawRoot, at(16));
    ingest(db, payload(), 'bookmarklet', rawRoot, at(17));
    const [first] = readdirSync(rawRoot).toSorted();
    expect(readdirSync(join(rawRoot, first ?? ''))).toEqual(
      expect.arrayContaining(['distribution-10.json.gz', 'distribution-11.json.gz']),
    );
    const rebuilt = openDb(':memory:');
    replayRaw(rebuilt, rawRoot, 'DemoPlayer', 'UTC');
    expect(distributionRows(rebuilt)).toEqual(distributionRows());
    expect(rebuilt.prepare('SELECT failed FROM sync ORDER BY id').all()).toEqual([
      { failed: JSON.stringify(['1v1 distribution']) },
      { failed: '[]' },
    ]);
    rebuilt.close();
  });

  it('gives the population of each playlist with a distribution, with the trail from earlier syncs', () => {
    ingest(db, withDistribution(), 'bookmarklet', rawRoot, at(16));
    ingest(db, payload(), 'bookmarklet', rawRoot, at(17));
    ingest(db, withDistribution(), 'bookmarklet', rawRoot, at(18));
    const snap = db
      .prepare(
        'SELECT tier_id, division_id, percentile FROM snapshot WHERE playlist_id = 11 AND sync_id = 3',
      )
      .get() as { tier_id: number; division_id: number; percentile: number };
    const [view, ...others] = populations(db);
    expect(others).toEqual([]);
    expect(view).toMatchObject({
      playlistId: 11,
      localDate: '2026-12-18',
      total: (
        fixture('distribution.shape.json').data.tiers as { divisions: { players: number }[] }[]
      )
        .flatMap((t) => t.divisions)
        .reduce((sum, d) => sum + d.players, 0),
      marker: { tierId: snap.tier_id, division: snap.division_id, localDate: '2026-12-18' },
      percentile: snap.percentile,
      trail: [{ localDate: '2026-12-16', tierId: snap.tier_id, division: snap.division_id }],
    });
    expect(view?.rows).toHaveLength(85);
    expect(view?.marker?.shareBelow).toBeGreaterThan(0);
  });

  it('gives no population without a distribution', () => {
    ingest(db, payload(), 'bookmarklet', rawRoot, at(16));
    expect(populations(db)).toEqual([]);
  });

  it('places the marker by the last rank known when the sync does not list the playlist', () => {
    ingest(db, payload(), 'bookmarklet', rawRoot, at(16));
    const p = withDistribution();
    p.payloads.profile.data.segments = p.payloads.profile.data.segments.filter(
      (s: { attributes?: { playlistId?: number } }) => s.attributes?.playlistId !== 11,
    );
    ingest(db, p, 'bookmarklet', rawRoot, at(17));
    expect(count(db, 'snapshot')).toBe(4 + 3);
    const known = db
      .prepare('SELECT tier_id, division_id FROM snapshot WHERE playlist_id = 11 AND sync_id = 1')
      .get() as { tier_id: number; division_id: number };
    expect(populations(db)[0]?.marker).toMatchObject({
      localDate: '2026-12-17',
      tierId: known.tier_id,
      division: known.division_id,
    });
  });
});
