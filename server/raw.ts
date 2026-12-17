import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { gunzipSync, gzipSync } from 'node:zlib';
import type { IngestPayload } from './ingest.ts';

/** A season or playlist number as it may appear in a raw file name. */
export const RAW_KEY = /^\d{1,5}$/;

/** `meta.json` of a raw folder. `historyFrom` names the folder that holds an unchanged history. */
type RawMeta = {
  collectorVersion?: number;
  collectedAt?: string;
  profilePath?: string;
  historyFrom?: string;
};

/** Splits `2026-12-16T18-40-00.000Z_2` into its time part and its number (1 without a suffix). */
function splitFolder(folder: string): { time: string; copy: number } {
  const [time = '', copy = '1'] = folder.split('_');
  return { time, copy: Number(copy) };
}

/** `2026-12-16T18-40-00.000Z` (with or without a `_2` suffix) back to `2026-12-16T18:40:00.000Z`. */
export function folderToReceivedAt(folder: string): string {
  const [date = '', time = ''] = splitFolder(folder).time.split('T');
  return `${date}T${time.replace(/-/g, ':')}`;
}

function compareFolders(a: string, b: string): number {
  const x = splitFolder(a);
  const y = splitFolder(b);
  if (x.time !== y.time) return x.time < y.time ? -1 : 1;
  return x.copy - y.copy;
}

/** Reads `<name>.json.gz`, or a plain `<name>.json`; undefined when neither exists. */
function readRawFile(dir: string, name: string): any {
  const zipped = join(dir, `${name}.json.gz`);
  if (existsSync(zipped)) return JSON.parse(gunzipSync(readFileSync(zipped)).toString('utf8'));
  const plain = join(dir, `${name}.json`);
  return existsSync(plain) ? JSON.parse(readFileSync(plain, 'utf8')) : undefined;
}

function hasRawFile(dir: string, name: string): boolean {
  return existsSync(join(dir, `${name}.json.gz`)) || existsSync(join(dir, `${name}.json`));
}

/** The raw folders that hold a profile, oldest first. */
export function rawFolders(rawRoot: string): string[] {
  if (!existsSync(rawRoot)) return [];
  return readdirSync(rawRoot, { withFileTypes: true })
    .filter((entry) => entry.isDirectory() && hasRawFile(join(rawRoot, entry.name), 'profile'))
    .map((entry) => entry.name)
    .toSorted(compareFolders);
}

/** The folder whose history file equals `history`, looked for through the folder before `folder`. */
function sameHistoryBefore(rawRoot: string, folder: string, history: unknown): string | null {
  const before = rawFolders(rawRoot).findLast((name) => compareFolders(name, folder) < 0);
  if (before === undefined) return null;
  try {
    const meta = readRawFile(join(rawRoot, before), 'meta') as RawMeta | undefined;
    const holder = meta?.historyFrom ?? before;
    const stored = readRawFile(join(rawRoot, holder), 'history');
    return JSON.stringify(stored) === JSON.stringify(history) ? holder : null;
  } catch {
    // An unreadable earlier file is no reason to refuse this sync: the history is written in full.
    return null;
  }
}

function createFolder(rawRoot: string, receivedAt: string): string {
  mkdirSync(rawRoot, { recursive: true });
  const base = receivedAt.replaceAll(':', '-');
  for (let copy = 1; ; copy += 1) {
    const folder = copy === 1 ? base : `${base}_${copy}`;
    try {
      mkdirSync(join(rawRoot, folder));
      return folder;
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== 'EEXIST') throw error;
    }
  }
}

/** Writes one sync's payloads into a new folder under `rawRoot` and returns the folder's name. */
export function writeRaw(rawRoot: string, receivedAt: string, body: IngestPayload): string {
  const folder = createFolder(rawRoot, receivedAt);
  const write = (name: string, value: unknown) =>
    writeFileSync(join(rawRoot, folder, `${name}.json.gz`), gzipSync(JSON.stringify(value)));
  const { profile, history, sessions, seasons, distribution } = body.payloads;
  const historyFrom = history === undefined ? null : sameHistoryBefore(rawRoot, folder, history);
  const meta: RawMeta = {
    collectorVersion: body.collectorVersion,
    collectedAt: body.collectedAt,
    profilePath: body.profilePath,
    ...(historyFrom === null ? {} : { historyFrom }),
  };
  write('meta', meta);
  write('profile', profile);
  if (history !== undefined && historyFrom === null) write('history', history);
  if (sessions !== undefined) write('sessions', sessions);
  for (const [season, value] of Object.entries(seasons ?? {}))
    if (RAW_KEY.test(season)) write(`season-${season}`, value);
  for (const [playlist, value] of Object.entries(distribution ?? {}))
    if (RAW_KEY.test(playlist)) write(`distribution-${playlist}`, value);
  return folder;
}

/** Reads a raw folder back into the payload it was written from. */
export function readRaw(rawRoot: string, folder: string): IngestPayload {
  const dir = join(rawRoot, folder);
  const meta: RawMeta = readRawFile(dir, 'meta') ?? {};
  const seasons: Record<string, unknown> = {};
  const distribution: Record<string, unknown> = {};
  for (const name of readdirSync(dir)) {
    const season = /^season-(\d+)\.json(\.gz)?$/.exec(name)?.[1];
    if (season) seasons[season] = readRawFile(dir, `season-${season}`);
    const playlist = /^distribution-(\d+)\.json(\.gz)?$/.exec(name)?.[1];
    if (playlist) distribution[playlist] = readRawFile(dir, `distribution-${playlist}`);
  }
  const history = readRawFile(
    meta.historyFrom === undefined ? dir : join(rawRoot, meta.historyFrom),
    'history',
  );
  if (meta.historyFrom !== undefined && history === undefined)
    throw new Error(`${folder} refers to the history in ${meta.historyFrom}, which is missing`);
  return {
    collectorVersion: meta.collectorVersion ?? 1,
    collectedAt: meta.collectedAt ?? folderToReceivedAt(folder),
    profilePath: meta.profilePath ?? '',
    payloads: {
      profile: readRawFile(dir, 'profile'),
      history,
      sessions: readRawFile(dir, 'sessions'),
      seasons,
      ...(Object.keys(distribution).length > 0 ? { distribution } : {}),
    },
  };
}
