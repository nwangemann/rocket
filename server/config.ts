import { existsSync } from 'node:fs';
import { homedir } from 'node:os';
import { join, resolve } from 'node:path';

export type Config = {
  demo: boolean;
  platform: string;
  /** The configured player, `DemoPlayer` in demo mode, or null when unset. */
  player: string | null;
  port: number;
  /** Holds the databases and the raw files: `data/` in the project, or `ROCKET_DATA_DIR`. */
  dataDir: string;
  dbPath: string;
  rawRoot: string;
  /** Where a browser saves files: `~/Downloads`, or `ROCKET_DOWNLOADS`. */
  downloads: string;
  /** Where `npm run backup` puts its archives: `~/Rocket backups`, or `ROCKET_BACKUP_DIR`. */
  backupDir: string;
  /** Whether a start opens the page in the browser; `ROCKET_OPEN=0` stops it. */
  openPage: boolean;
};

/** Oldest collector the server still accepts (design section 9). */
export const MIN_COLLECTOR_VERSION = 1;

export const DEMO_PLAYER = 'DemoPlayer';

/** A folder from the environment: `~/` is the home folder, a relative path starts at `root`. */
function folderFrom(value: string | undefined, root: string, fallback: string): string {
  const path = value?.trim();
  if (!path) return fallback;
  return path.startsWith('~/') ? join(homedir(), path.slice(2)) : resolve(root, path);
}

/** Builds the configuration from environment variables; `root` is the project folder. */
export function readConfig(env: Record<string, string | undefined>, root: string): Config {
  const demo = env.ROCKET_DEMO === '1';
  const player = demo ? DEMO_PLAYER : env.ROCKET_PLAYER?.trim() || null;
  const port = Number(env.ROCKET_API_PORT ?? '3100');
  if (!Number.isInteger(port) || port < 1 || port > 65535)
    throw new Error(`ROCKET_API_PORT is not a valid port: ${env.ROCKET_API_PORT}`);
  const dataDir = folderFrom(env.ROCKET_DATA_DIR, root, join(root, 'data'));
  return {
    demo,
    platform: env.ROCKET_PLATFORM?.trim() || 'epic',
    player,
    port,
    dataDir,
    dbPath: join(dataDir, demo ? 'demo.db' : 'rocket.db'),
    rawRoot: join(dataDir, 'raw'),
    downloads: folderFrom(env.ROCKET_DOWNLOADS, root, join(homedir(), 'Downloads')),
    backupDir: folderFrom(env.ROCKET_BACKUP_DIR, root, join(homedir(), 'Rocket backups')),
    openPage: env.ROCKET_OPEN?.trim() !== '0',
  };
}

/** Reads `.env` from the project folder (real environment variables win), then the config. */
export function loadConfig(root: string): Config {
  const file = join(root, '.env');
  if (existsSync(file)) process.loadEnvFile(file);
  return readConfig(process.env, root);
}

/** The page the Sync button opens (design section 8). */
export function profileUrl(platform: string, player: string): string {
  return `https://rocketleague.tracker.network/rocket-league/profile/${encodeURIComponent(platform)}/${encodeURIComponent(player)}/overview`;
}
