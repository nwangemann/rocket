import { spawn } from 'node:child_process';
import { createHash, randomUUID } from 'node:crypto';
import {
  chmodSync,
  closeSync,
  constants,
  copyFileSync,
  existsSync,
  fsyncSync,
  mkdirSync,
  mkdtempSync,
  openSync,
  readFileSync,
  readdirSync,
  renameSync,
  rmSync,
  statSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { setTimeout as sleep } from 'node:timers/promises';
import type { Config } from './config.ts';

/** The database's name in the archive: what the app looks for in its data folder. */
const DB_NAME = 'rocket.db';
const FOLDERS = ['raw', 'imported'] as const;
/** How long the raw files must stay unchanged; a sync writes its files within milliseconds. */
const SETTLE_MS = 250;
const SETTLE_TRIES = 5;

export type Backup = {
  path: string;
  bytes: number;
  syncs: number;
  rawFolders: number;
  importedFiles: number;
};

export type BackupOptions = {
  now?: Date;
  /** Stops the backup and removes its temporary files. */
  signal?: AbortSignal;
  /** Runs `tar` with these arguments; tests replace it to damage an archive. */
  tar?: (args: string[], signal?: AbortSignal) => Promise<void>;
};

export function runTar(args: string[], signal?: AbortSignal): Promise<void> {
  return new Promise((done, fail) => {
    const child = spawn('tar', args, {
      // Without this macOS adds a `._` file for each file with extended attributes.
      env: { ...process.env, COPYFILE_DISABLE: '1' },
      stdio: ['ignore', 'ignore', 'pipe'],
      ...(signal ? { signal } : {}),
    });
    let words = '';
    child.stderr.setEncoding('utf8').on('data', (text: string) => {
      words += text;
    });
    child.on('error', fail);
    child.on('close', (code) =>
      code === 0 ? done() : fail(new Error(`tar failed: ${words.trim() || `exit ${code}`}`)),
    );
  });
}

function two(value: number): string {
  return String(value).padStart(2, '0');
}

/** `rocket-2026-12-16-184005`, in the computer's own date and time. */
function nameFor(at: Date): string {
  const date = `${at.getFullYear()}-${two(at.getMonth() + 1)}-${two(at.getDate())}`;
  return `rocket-${date}-${two(at.getHours())}${two(at.getMinutes())}${two(at.getSeconds())}`;
}

function isMacMetadata(name: string): boolean {
  return name.startsWith('._') || name === '.DS_Store';
}

/**
 * Describes everything in a folder by its path in it; the paths of folders end in `/`.
 * A folder comes before what it holds.
 */
function describeTree(
  root: string,
  describe: (path: string) => string,
  skip: (name: string) => boolean = () => false,
): Map<string, string> {
  const found = new Map<string, string>();
  const visit = (inside: string) => {
    for (const name of readdirSync(join(root, inside)).toSorted()) {
      if (skip(name)) continue;
      const path = `${inside}${name}`;
      if (statSync(join(root, path)).isDirectory()) {
        found.set(`${path}/`, '');
        visit(`${path}/`);
      } else found.set(path, describe(join(root, path)));
    }
  };
  visit('');
  return found;
}

/** The paths that are missing, extra or different between two descriptions. */
function differences(a: Map<string, string>, b: Map<string, string>): string[] {
  return [...new Set([...a.keys(), ...b.keys()])].filter((path) => a.get(path) !== b.get(path));
}

function sizeAndTime(path: string): string {
  const { size, mtimeMs } = statSync(path);
  return `${size} ${mtimeMs}`;
}

function checksum(path: string): string {
  return createHash('sha256').update(readFileSync(path)).digest('hex');
}

/**
 * Copies the database as of one moment, committed writes still in the WAL included. The source is
 * opened read-only, so it is never created or migrated, and the app can keep writing to it. With the app stopped,
 * SQLite may leave an empty `-wal` and a `-shm` file beside it; the next start clears them.
 */
function copyDatabase(from: string, to: string): void {
  const db = new DatabaseSync(from, { readOnly: true, timeout: 5000 });
  try {
    db.prepare('VACUUM INTO ?').run(to);
  } finally {
    db.close();
  }
  chmodSync(to, 0o600);
}

/** Copies a folder once nothing in it changes any more, so no sync is caught half written. */
async function copySettled(from: string, to: string, signal?: AbortSignal): Promise<void> {
  for (let attempt = 0; attempt < SETTLE_TRIES; attempt += 1) {
    rmSync(to, { recursive: true, force: true });
    mkdirSync(to, { mode: 0o700 });
    try {
      const before = describeTree(from, sizeAndTime, isMacMetadata);
      for (const path of before.keys()) {
        if (path.endsWith('/')) mkdirSync(join(to, path), { mode: 0o700 });
        else {
          copyFileSync(join(from, path), join(to, path), constants.COPYFILE_FICLONE);
          chmodSync(join(to, path), 0o600);
        }
      }
      await sleep(SETTLE_MS, undefined, signal ? { signal } : {});
      if (differences(before, describeTree(from, sizeAndTime, isMacMetadata)).length === 0) return;
    } catch (error) {
      // A file that was moved away since the folder was listed.
      if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error;
    }
  }
  throw new Error(`the files in ${from} kept changing while they were copied`);
}

/** Opens the database that came out of the archive, checks it and counts its syncs. */
function checkDatabase(path: string): number {
  const db = new DatabaseSync(path, { readOnly: true });
  try {
    const rows = db.prepare('PRAGMA integrity_check').all() as { integrity_check: string }[];
    if (rows.length !== 1 || rows[0]?.integrity_check !== 'ok')
      throw new Error(`the database in it is damaged: ${rows[0]?.integrity_check}`);
    return (db.prepare('SELECT count(*) AS n FROM sync').get() as { n: number }).n;
  } finally {
    db.close();
  }
}

/** Gives a finished archive the first free name. The name is claimed first, so nothing is replaced. */
function moveToFreeName(from: string, folder: string, name: string): string {
  for (let copy = 1; ; copy += 1) {
    const to = join(folder, `${name}${copy === 1 ? '' : `-${copy}`}.tar.gz`);
    try {
      closeSync(openSync(to, 'wx', 0o600));
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === 'EEXIST') continue;
      throw error;
    }
    try {
      renameSync(from, to);
      return to;
    } catch (error) {
      rmSync(to, { force: true });
      throw error;
    }
  }
}

/**
 * Writes one archive of the database, `raw/` and `imported/` into the backup folder. The archive
 * gets its name only after it was unpacked again and everything in it equals what was put in.
 */
export async function createBackup(
  config: Pick<Config, 'demo' | 'dataDir' | 'dbPath' | 'backupDir'>,
  options: BackupOptions = {},
): Promise<Backup> {
  const { now = new Date(), signal, tar = runTar } = options;
  if (config.demo) throw new Error('Demo data is not backed up. Turn demo mode off first.');
  if (!existsSync(config.dbPath))
    throw new Error(`There is nothing to back up yet: ${config.dbPath} does not exist.`);

  const work = mkdtempSync(join(tmpdir(), 'rocket-backup-'));
  const partial = join(config.backupDir, `.rocket-${randomUUID()}.partial`);
  try {
    const packed = join(work, 'packed');
    mkdirSync(packed);
    // The database first: a sync stores its raw files before its rows, so the raw files of every
    // sync in the copy are there to be copied after it.
    copyDatabase(config.dbPath, join(packed, DB_NAME));
    const folders = FOLDERS.filter((name) => existsSync(join(config.dataDir, name)));
    for (const name of folders)
      await copySettled(join(config.dataDir, name), join(packed, name), signal);
    const contents = describeTree(packed, checksum);

    mkdirSync(config.backupDir, { recursive: true, mode: 0o700 });
    closeSync(openSync(partial, 'wx', 0o600));
    await tar(['--no-xattrs', '-czf', partial, '-C', packed, DB_NAME, ...folders], signal);
    const file = openSync(partial, 'r');
    try {
      fsyncSync(file);
    } finally {
      closeSync(file);
    }

    let syncs: number;
    try {
      const unpacked = join(work, 'unpacked');
      mkdirSync(unpacked);
      await tar(['-xzf', partial, '-C', unpacked], signal);
      const wrong = differences(contents, describeTree(unpacked, checksum));
      if (wrong.length > 0) throw new Error(`${wrong[0]} is not what was put in`);
      syncs = checkDatabase(join(unpacked, DB_NAME));
    } catch (error) {
      signal?.throwIfAborted();
      const reason = error instanceof Error ? error.message : String(error);
      throw new Error(`The archive did not pass its check: ${reason}`, { cause: error });
    }

    const bytes = statSync(partial).size;
    const paths = [...contents.keys()];
    return {
      path: moveToFreeName(partial, config.backupDir, nameFor(now)),
      bytes,
      syncs,
      rawFolders: paths.filter((path) => /^raw\/[^/]+\/$/.test(path)).length,
      importedFiles: paths.filter((path) => /^imported\/.*[^/]$/.test(path)).length,
    };
  } finally {
    rmSync(partial, { force: true });
    rmSync(work, { recursive: true, force: true });
  }
}
