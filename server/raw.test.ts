import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { gunzipSync } from 'node:zlib';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { openDb } from './db.ts';
import { ingest, type IngestPayload } from './ingest.ts';
import { folderToReceivedAt, rawFolders, readRaw, writeRaw } from './raw.ts';
import { replayRaw } from './rebuild.ts';

const FIXTURES = new URL('../fixtures/tracker/', import.meta.url);
const fixture = (name: string): any => JSON.parse(readFileSync(new URL(name, FIXTURES), 'utf8'));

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

function changed(): IngestPayload {
  const p = payload();
  p.payloads.history.data['13'][0].rating = 1001;
  return p;
}

const meta = (folder: string) =>
  JSON.parse(gunzipSync(readFileSync(join(rawRoot, folder, 'meta.json.gz'))).toString('utf8'));
const hasHistory = (folder: string) =>
  readdirSync(join(rawRoot, folder)).includes('history.json.gz');

const at = (iso: string) => ({ player: 'DemoPlayer', now: () => new Date(iso) });

let rawRoot: string;
beforeEach(() => {
  rawRoot = mkdtempSync(join(tmpdir(), 'rocket-raw-'));
});
afterEach(() => rmSync(rawRoot, { recursive: true, force: true }));

describe('raw files', () => {
  it('reads back exactly what was written', () => {
    const folder = writeRaw(rawRoot, '2026-12-16T18:41:00.000Z', payload());
    expect(folder).toBe('2026-12-16T18-41-00.000Z');
    expect(readRaw(rawRoot, folder)).toEqual(payload());
  });

  it('keeps an unchanged history once and always names the folder that holds it', () => {
    const a = writeRaw(rawRoot, '2026-12-16T18:00:00.000Z', payload());
    const b = writeRaw(rawRoot, '2026-12-17T18:00:00.000Z', payload());
    const c = writeRaw(rawRoot, '2026-12-18T18:00:00.000Z', payload());
    const d = writeRaw(rawRoot, '2026-12-19T18:00:00.000Z', changed());
    const e = writeRaw(rawRoot, '2026-12-20T18:00:00.000Z', payload());
    expect([a, b, c, d, e].map(hasHistory)).toEqual([true, false, false, true, true]);
    expect([a, b, c, d, e].map((f) => meta(f).historyFrom)).toEqual([
      undefined,
      a,
      a,
      undefined,
      undefined,
    ]);
    expect(readRaw(rawRoot, c)).toEqual(payload());
    expect(readRaw(rawRoot, d)).toEqual(changed());
  });

  it('compares with the folder before it in time, not the one written last', () => {
    writeRaw(rawRoot, '2026-12-16T18:00:00.000Z', payload());
    writeRaw(rawRoot, '2026-12-18T18:00:00.000Z', changed());
    const between = writeRaw(rawRoot, '2026-12-17T18:00:00.000Z', payload());
    expect(meta(between).historyFrom).toBe('2026-12-16T18-00-00.000Z');
  });

  it('gives a second sync of the same millisecond its own folder', () => {
    const time = '2026-12-16T18:41:00.000Z';
    const names = Array.from({ length: 11 }, () => writeRaw(rawRoot, time, payload()));
    expect(names.slice(0, 3)).toEqual([
      '2026-12-16T18-41-00.000Z',
      '2026-12-16T18-41-00.000Z_2',
      '2026-12-16T18-41-00.000Z_3',
    ]);
    expect(rawFolders(rawRoot)).toEqual(names);
    expect(names.map(folderToReceivedAt)).toEqual(names.map(() => time));
  });

  it('reads folders of plain .json files', () => {
    const dir = join(rawRoot, '2026-12-16T18-41-00.000Z');
    mkdirSync(dir);
    const { payloads, ...rest } = payload();
    const write = (name: string, value: unknown) =>
      writeFileSync(join(dir, `${name}.json`), JSON.stringify(value, null, 2));
    write('meta', rest);
    write('profile', payloads.profile);
    write('history', payloads.history);
    write('sessions', payloads.sessions);
    write('season-38', payloads.seasons?.['38']);
    write('season-37', payloads.seasons?.['37']);
    expect(readRaw(rawRoot, '2026-12-16T18-41-00.000Z')).toEqual(payload());
    const next = writeRaw(rawRoot, '2026-12-17T18:41:00.000Z', payload());
    expect(meta(next).historyFrom).toBe('2026-12-16T18-41-00.000Z');
  });

  it('fails a read whose referenced history is gone', () => {
    const a = writeRaw(rawRoot, '2026-12-16T18:00:00.000Z', payload());
    const b = writeRaw(rawRoot, '2026-12-17T18:00:00.000Z', payload());
    rmSync(join(rawRoot, a, 'history.json.gz'));
    expect(() => readRaw(rawRoot, b)).toThrow(/missing/);
  });

  it('rebuilds the same rows from gzipped, referenced and suffixed folders', () => {
    const tables = ['snapshot', 'lifetime', 'history_point', 'season_result', 'all_time_peak'];
    const dump = (db: ReturnType<typeof openDb>) => [
      db.prepare('SELECT id, received_at, local_date, raw_dir, season FROM sync').all(),
      ...tables.map((t) => db.prepare(`SELECT * FROM ${t}`).all()),
    ];
    const first = openDb(':memory:');
    const second = openDb(':memory:');
    try {
      ingest(first, payload(), 'bookmarklet', rawRoot, at('2026-12-16T18:00:00.000Z'));
      ingest(first, payload(), 'bookmarklet', rawRoot, at('2026-12-16T18:00:00.000Z'));
      ingest(first, changed(), 'bookmarklet', rawRoot, at('2026-12-17T18:00:00.000Z'));
      expect(replayRaw(second, rawRoot, 'DemoPlayer')).toBe(3);
      expect(dump(second)).toEqual(dump(first));
    } finally {
      first.close();
      second.close();
    }
  });
});
