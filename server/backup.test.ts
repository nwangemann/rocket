import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  rmSync,
  statSync,
  truncateSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { gunzipSync } from 'node:zlib';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createBackup, runTar, type BackupOptions } from './backup.ts';
import { readConfig, type Config } from './config.ts';
import { openDb, type Db } from './db.ts';
import { ingest, type IngestPayload } from './ingest.ts';
import { readRaw, writeRaw } from './raw.ts';
import { buildApp } from './routes.ts';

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
      seasons: { '38': fixture('season-38.json') },
    },
  };
}

const NOW = new Date(2026, 11, 16, 1, 5, 9);
const NAME = 'rocket-2026-12-16-010509.tar.gz';

let root: string;
let config: Config;
let db: Db;

const sync = (iso: string) =>
  ingest(db, payload(), 'bookmarklet', config.rawRoot, {
    player: 'DemoPlayer',
    now: () => new Date(iso),
  });
const backup = (options: BackupOptions = {}) => createBackup(config, { now: NOW, ...options });
const archives = () => (existsSync(config.backupDir) ? readdirSync(config.backupDir) : []);
const checksum = (path: string) => createHash('sha256').update(readFileSync(path)).digest('hex');

const packing = (args: string[]) => args.includes('-czf');

/** The restore steps of the README: a new data folder, and the archive unpacked into it. */
function restore(path: string): Config {
  const dataDir = mkdtempSync(join(root, 'restored-'));
  execFileSync('tar', ['-xzf', path, '-C', dataDir]);
  return readConfig({ ROCKET_PLAYER: 'DemoPlayer', ROCKET_DATA_DIR: dataDir }, root);
}

async function dashboard(of: Config, from: Db): Promise<unknown> {
  const app = buildApp({ db: from, config: of, open: () => {} });
  try {
    const answer = await app.inject('/api/dashboard');
    expect(answer.statusCode).toBe(200);
    return answer.json();
  } finally {
    await app.close();
  }
}

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), 'rocket-backup-test-'));
  config = readConfig(
    { ROCKET_PLAYER: 'DemoPlayer', ROCKET_DATA_DIR: 'data', ROCKET_BACKUP_DIR: 'backups' },
    root,
  );
  db = openDb(config.dbPath);
});
afterEach(() => {
  if (db.isOpen) db.close();
  rmSync(root, { recursive: true, force: true });
});

describe('backup', () => {
  it('restores into an empty folder and opens with the same data', async () => {
    sync('2026-12-15T18:41:00.000Z');
    sync('2026-12-16T18:41:00.000Z');
    const imported = join(config.dataDir, 'imported');
    mkdirSync(imported);
    writeFileSync(join(imported, 'rocket-sync-1.json'), JSON.stringify(payload()));

    const made = await backup();
    expect(made).toMatchObject({ syncs: 2, rawFolders: 2, importedFiles: 1 });
    expect(made.path).toBe(join(config.backupDir, NAME));
    expect(made.bytes).toBe(statSync(made.path).size);
    expect(archives()).toEqual([NAME]);

    const restored = restore(made.path);
    expect(readdirSync(restored.dataDir).toSorted()).toEqual(['imported', 'raw', 'rocket.db']);
    const opened = openDb(restored.dbPath);
    try {
      expect(await dashboard(restored, opened)).toEqual(await dashboard(config, db));
    } finally {
      opened.close();
    }
    for (const folder of readdirSync(config.rawRoot))
      expect(readRaw(restored.rawRoot, folder)).toEqual(readRaw(config.rawRoot, folder));
    expect(readFileSync(join(restored.dataDir, 'imported/rocket-sync-1.json'), 'utf8')).toBe(
      JSON.stringify(payload()),
    );
  });

  it('holds committed writes from the WAL, leaves out uncommitted ones and changes nothing', async () => {
    db.exec('PRAGMA wal_checkpoint(TRUNCATE); PRAGMA wal_autocheckpoint = 0');
    sync('2026-12-16T18:41:00.000Z');
    const wal = `${config.dbPath}-wal`;
    expect(statSync(wal).size).toBeGreaterThan(0);
    db.exec('BEGIN; UPDATE sync SET season = 99; DELETE FROM history_point');
    const before = [checksum(config.dbPath), checksum(wal)];
    const made = await backup();
    expect([checksum(config.dbPath), checksum(wal)]).toEqual(before);
    db.exec('ROLLBACK');

    const opened = openDb(restore(made.path).dbPath);
    try {
      for (const table of ['sync', 'history_point', 'snapshot'])
        expect(opened.prepare(`SELECT * FROM ${table}`).all()).toEqual(
          db.prepare(`SELECT * FROM ${table}`).all(),
        );
      expect(opened.prepare('SELECT count(*) AS n FROM sync').get()).toEqual({ n: 1 });
    } finally {
      opened.close();
    }
  });

  it('does not migrate the database it copies', async () => {
    db.exec("DELETE FROM schema_migrations WHERE name <> '001_init.sql'");
    const count = () => db.prepare('SELECT count(*) AS n FROM schema_migrations').get();
    const before = count();
    await backup();
    expect(count()).toEqual(before);
  });

  it('takes whole raw folders that arrive while it runs', async () => {
    sync('2026-12-15T18:41:00.000Z');
    const running = backup();
    // The first copy of the raw files is made; the backup is waiting to see whether they change.
    const late = writeRaw(config.rawRoot, '2026-12-16T18:41:00.000Z', payload());
    const made = await running;
    expect(made).toMatchObject({ syncs: 1, rawFolders: 2 });
    expect(readRaw(restore(made.path).rawRoot, late)).toEqual(payload());
  });

  it('works without raw and imported files', async () => {
    const made = await backup();
    expect(made).toMatchObject({ syncs: 0, rawFolders: 0, importedFiles: 0 });
    expect(readdirSync(restore(made.path).dataDir)).toEqual(['rocket.db']);
  });

  it('leaves macOS metadata files out and is readable by the owner only', async () => {
    sync('2026-12-16T18:41:00.000Z');
    for (const name of ['._x.json', '.DS_Store']) writeFileSync(join(config.rawRoot, name), 'x');
    const made = await backup();
    expect(gunzipSync(readFileSync(made.path)).toString('latin1')).not.toMatch(/\._|\.DS_Store/);
    expect(statSync(made.path).mode & 0o777).toBe(0o600);
    expect(statSync(config.backupDir).mode & 0o777).toBe(0o700);
    const restored = restore(made.path);
    expect(statSync(restored.dbPath).mode & 0o777).toBe(0o600);
    expect(statSync(restored.rawRoot).mode & 0o777).toBe(0o700);
  });

  it('never replaces an archive, also when the name is taken during the backup', async () => {
    mkdirSync(config.backupDir);
    const old = join(config.backupDir, 'rocket-2025-01-01-120000.tar.gz');
    writeFileSync(old, 'old');
    const taken = join(config.backupDir, NAME);
    const made = await backup({
      async tar(args, signal) {
        await runTar(args, signal);
        writeFileSync(taken, 'taken');
      },
    });
    expect(made.path).toBe(join(config.backupDir, 'rocket-2026-12-16-010509-2.tar.gz'));
    expect((await backup()).path).toBe(join(config.backupDir, 'rocket-2026-12-16-010509-3.tar.gz'));
    expect(readFileSync(taken, 'utf8')).toBe('taken');
    expect(readFileSync(old, 'utf8')).toBe('old');
    expect(archives()).toHaveLength(4);
  });

  describe('that fails its check', () => {
    it('leaves no archive when the file is cut short', async () => {
      await backup({ now: new Date(2026, 0, 1) });
      const before = archives();
      await expect(
        backup({
          async tar(args, signal) {
            await runTar(args, signal);
            const path = args[args.indexOf('-czf') + 1];
            if (packing(args) && path) truncateSync(path, Math.floor(statSync(path).size / 2));
          },
        }),
      ).rejects.toThrow(/did not pass its check/);
      expect(archives()).toEqual(before);
    });

    it('leaves no archive when a file in it differs or is missing', async () => {
      sync('2026-12-16T18:41:00.000Z');
      const [folder = ''] = readdirSync(config.rawRoot);
      const spoil = (change: (file: string) => void) =>
        backup({
          async tar(args, signal) {
            const packed = args[args.indexOf('-C') + 1];
            if (packing(args)) change(join(packed ?? '', 'raw', folder, 'profile.json.gz'));
            await runTar(args, signal);
          },
        });
      await expect(spoil((file) => writeFileSync(file, 'other'))).rejects.toThrow(
        /profile\.json\.gz is not what was put in/,
      );
      await expect(spoil((file) => rmSync(file))).rejects.toThrow(/is not what was put in/);
      expect(archives()).toEqual([]);
    });
  });

  it('leaves nothing behind when it is stopped', async () => {
    const stop = new AbortController();
    await expect(
      backup({
        signal: stop.signal,
        async tar(args, signal) {
          stop.abort();
          await runTar(args, signal);
        },
      }),
    ).rejects.toThrow(/abort/i);
    expect(archives()).toEqual([]);
  });

  it('refuses without a database and creates nothing', async () => {
    const dataDir = join(root, 'none');
    const none = { ...config, dataDir, dbPath: join(dataDir, 'rocket.db') };
    await expect(createBackup(none)).rejects.toThrow(/nothing to back up yet/);
    expect(existsSync(dataDir)).toBe(false);
    expect(existsSync(config.backupDir)).toBe(false);
  });

  it('refuses in demo mode', async () => {
    await expect(createBackup({ ...config, demo: true })).rejects.toThrow(/Demo data/);
  });
});
