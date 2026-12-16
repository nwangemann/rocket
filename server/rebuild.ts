import { rmSync } from 'node:fs';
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

/** Deletes the database file and rebuilds it from the raw folders. */
export function rebuildDatabase(
  dbPath: string,
  rawRoot: string,
  player: string,
  timeZone?: string,
): number {
  for (const suffix of ['', '-wal', '-shm']) rmSync(`${dbPath}${suffix}`, { force: true });
  const db = openDb(dbPath);
  try {
    return replayRaw(db, rawRoot, player, timeZone);
  } finally {
    db.close();
  }
}
