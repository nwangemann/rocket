import { renameSync, rmSync } from 'node:fs';
import { openDb, type Db } from './db.ts';
import { ingest } from './ingest.ts';
import { folderToReceivedAt, rawFolders, readRaw } from './raw.ts';

/** Replays every raw folder under `rawRoot`, oldest first, into `db`. Returns how many were read. */
export function replayRaw(db: Db, rawRoot: string, player: string, timeZone?: string): number {
  const folders = rawFolders(rawRoot);
  for (const folder of folders)
    ingest(db, readRaw(rawRoot, folder), 'rebuild', rawRoot, {
      player,
      receivedAt: folderToReceivedAt(folder),
      rawDir: folder,
      ...(timeZone ? { timeZone } : {}),
    });
  return folders.length;
}

/** Removes a database file and its write-ahead files. */
function remove(path: string): void {
  for (const suffix of ['', '-wal', '-shm']) rmSync(`${path}${suffix}`, { force: true });
}

/**
 * Rebuilds the database from the raw folders. The replay goes into a file beside the database,
 * which takes its place only when every folder was read: a replay that fails leaves the old
 * database as it was.
 */
export function rebuildDatabase(
  dbPath: string,
  rawRoot: string,
  player: string,
  timeZone?: string,
): number {
  const fresh = `${dbPath}.rebuild`;
  remove(fresh);
  const db = openDb(fresh);
  let count: number;
  try {
    count = replayRaw(db, rawRoot, player, timeZone);
    db.exec('PRAGMA wal_checkpoint(TRUNCATE)');
  } catch (error) {
    db.close();
    remove(fresh);
    throw error;
  }
  db.close();
  remove(dbPath);
  renameSync(fresh, dbPath);
  remove(fresh);
  return count;
}
