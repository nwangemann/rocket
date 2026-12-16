import { randomUUID } from 'node:crypto';
import {
  constants,
  copyFileSync,
  existsSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  renameSync,
  rmSync,
  statSync,
} from 'node:fs';
import { join } from 'node:path';
import { MIN_COLLECTOR_VERSION, type Config } from './config.ts';
import type { Db } from './db.ts';
import { ingest } from './ingest.ts';

const NAME = /^rocket-sync-.*\.json$/;
const MAX_BYTES = 10 * 1024 * 1024;

export type Waiting = {
  /** Imports what is waiting in the downloads folder. Never throws. */
  look: () => void;
  /** Why the last look left something behind, in words; null when nothing was. */
  problem: () => string | null;
};

export type WaitingDeps = {
  db: Db;
  config: Pick<Config, 'demo' | 'player' | 'downloads' | 'dataDir' | 'rawRoot'>;
  now?: () => Date;
  timeZone?: string;
};

type Found = { name: string; body: unknown; collectedAt: number };

function errorCode(error: unknown): string | undefined {
  return (error as NodeJS.ErrnoException | null)?.code;
}

function wordsFor(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

function field(body: unknown, name: string): unknown {
  return typeof body === 'object' && body !== null
    ? (body as Record<string, unknown>)[name]
    : undefined;
}

/** When the file says it was collected; a file that does not say comes last. */
function collectedAt(body: unknown): number {
  const at = Date.parse(String(field(body, 'collectedAt')));
  return Number.isNaN(at) ? Number.POSITIVE_INFINITY : at;
}

/** Moves a file into a folder under a free name; works across volumes. */
function moveInto(folder: string, from: string, name: string): void {
  mkdirSync(folder, { recursive: true });
  let to = join(folder, name);
  for (let n = 2; existsSync(to); n += 1) to = join(folder, name.replace(/\.json$/, `_${n}.json`));
  try {
    renameSync(from, to);
  } catch (error) {
    if (errorCode(error) !== 'EXDEV') throw error;
    // Another volume: the copy gets its final name only once it is complete.
    const partial = join(folder, `.${randomUUID()}.partial`);
    try {
      copyFileSync(from, partial, constants.COPYFILE_EXCL);
      renameSync(partial, to);
    } catch (failure) {
      rmSync(partial, { force: true });
      throw failure;
    }
    rmSync(from);
  }
}

/**
 * Sync files the bookmarklet saved because it could not reach the server (design section 14).
 * An imported or duplicate file moves to `data/imported/`; any other stays where it is.
 */
export function createWaiting(deps: WaitingDeps): Waiting {
  const { db, config } = deps;
  const { player, downloads } = config;
  let problems: string[] = [];
  /** Imported but not movable, by name and change time, so it is not stored at every look. */
  const stuck = new Map<string, string>();

  function read(): Found[] {
    let names: string[];
    try {
      names = readdirSync(downloads).filter((name) => NAME.test(name));
    } catch (error) {
      if (errorCode(error) === 'EPERM' || errorCode(error) === 'EACCES')
        problems.push(
          `Rocket may not read ${downloads}, so it cannot pick up saved sync files. Allow it in System Settings under Privacy & Security, Files & Folders, or use Import file.`,
        );
      else if (errorCode(error) !== 'ENOENT')
        problems.push(`${downloads} could not be read: ${wordsFor(error)}`);
      return [];
    }
    const found: Found[] = [];
    for (const name of names) {
      try {
        const path = join(downloads, name);
        const info = statSync(path);
        if (!info.isFile()) continue;
        const reason = stuck.get(`${name} ${info.mtimeMs}`);
        if (reason) {
          problems.push(reason);
          continue;
        }
        if (info.size > MAX_BYTES) {
          problems.push(`${name} was not imported: it is larger than 10 MB.`);
          continue;
        }
        const body: unknown = JSON.parse(readFileSync(path, 'utf8'));
        found.push({ name, body, collectedAt: collectedAt(body) });
      } catch (error) {
        // Gone since the folder was listed.
        if (errorCode(error) === 'ENOENT') continue;
        problems.push(
          error instanceof SyntaxError
            ? `${name} was not imported: it is not a complete JSON file.`
            : `${name} was not imported: ${wordsFor(error)}`,
        );
      }
    }
    return found.toSorted((a, b) =>
      a.collectedAt === b.collectedAt ? (a.name < b.name ? -1 : 1) : a.collectedAt - b.collectedAt,
    );
  }

  function take({ name, body }: Found, owner: string): void {
    const version = field(body, 'collectorVersion');
    if (typeof version === 'number' && version < MIN_COLLECTOR_VERSION) {
      problems.push(`${name} was not imported: it was saved by an old Rocket Sync bookmark.`);
      return;
    }
    try {
      ingest(db, body, 'file', config.rawRoot, {
        player: owner,
        ...(deps.now ? { now: deps.now } : {}),
        ...(deps.timeZone ? { timeZone: deps.timeZone } : {}),
      });
    } catch (error) {
      problems.push(`${name} was not imported: ${wordsFor(error)}`);
      return;
    }
    const path = join(downloads, name);
    try {
      moveInto(join(config.dataDir, 'imported'), path, name);
    } catch (error) {
      const reason = `${name} was imported but could not be moved: ${wordsFor(error)}`;
      problems.push(reason);
      try {
        stuck.set(`${name} ${statSync(path).mtimeMs}`, reason);
      } catch {
        // The file is gone, so it cannot be imported again.
      }
    }
  }

  return {
    look() {
      if (config.demo || player === null) return;
      problems = [];
      for (const file of read()) take(file, player);
    },
    problem() {
      const [first, ...others] = problems;
      if (!first) return null;
      return others.length === 0 ? first : `${first} (${others.length} more in ${downloads}.)`;
    },
  };
}
