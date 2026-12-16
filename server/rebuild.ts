import { existsSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { openDb, type Db } from './db.ts';
import { ingest, type IngestPayload } from './ingest.ts';

function readJson(path: string): any {
  return JSON.parse(readFileSync(path, 'utf8'));
}

/** `2026-12-16T18-40-00.000Z` back to `2026-12-16T18:40:00.000Z`. */
export function folderToReceivedAt(folder: string): string {
  const [date = '', time = ''] = folder.split('T');
  return `${date}T${time.replace(/-/g, ':')}`;
}

/** Replays every raw folder under `rawRoot`, oldest first, into `db`. Returns how many were read. */
export function replayRaw(db: Db, rawRoot: string, player: string): number {
  if (!existsSync(rawRoot)) return 0;
  const folders = readdirSync(rawRoot, { withFileTypes: true })
    .filter((entry) => entry.isDirectory() && existsSync(join(rawRoot, entry.name, 'profile.json')))
    .map((entry) => entry.name)
    .toSorted();
  for (const folder of folders) {
    const dir = join(rawRoot, folder);
    const file = (name: string) =>
      existsSync(join(dir, name)) ? readJson(join(dir, name)) : undefined;
    const meta = file('meta.json') ?? {};
    const seasons: Record<string, unknown> = {};
    for (const name of readdirSync(dir)) {
      const match = /^season-(\d+)\.json$/.exec(name);
      if (match?.[1]) seasons[match[1]] = readJson(join(dir, name));
    }
    const receivedAt = folderToReceivedAt(folder);
    const payload: IngestPayload = {
      collectorVersion: meta.collectorVersion ?? 1,
      collectedAt: meta.collectedAt ?? receivedAt,
      profilePath: meta.profilePath ?? '',
      payloads: {
        profile: file('profile.json'),
        history: file('history.json'),
        sessions: file('sessions.json'),
        seasons,
      },
    };
    ingest(db, payload, 'rebuild', rawRoot, { player, receivedAt, rawDir: folder });
  }
  return folders.length;
}

/** Deletes the database file and rebuilds it from the raw folders. */
export function rebuildDatabase(dbPath: string, rawRoot: string, player: string): number {
  for (const suffix of ['', '-wal', '-shm']) rmSync(`${dbPath}${suffix}`, { force: true });
  const db = openDb(dbPath);
  try {
    return replayRaw(db, rawRoot, player);
  } finally {
    db.close();
  }
}
