import { existsSync } from 'node:fs';
import { join } from 'node:path';

export type Config = {
  demo: boolean;
  platform: string;
  /** The configured player, `DemoPlayer` in demo mode, or null when unset. */
  player: string | null;
  port: number;
  dbPath: string;
  rawRoot: string;
};

/** Oldest collector the server still accepts (design section 9). */
export const MIN_COLLECTOR_VERSION = 1;

export const DEMO_PLAYER = 'DemoPlayer';

/** Builds the configuration from environment variables; `root` is the project folder. */
export function readConfig(env: Record<string, string | undefined>, root: string): Config {
  const demo = env.ROCKET_DEMO === '1';
  const player = demo ? DEMO_PLAYER : env.ROCKET_PLAYER?.trim() || null;
  const port = Number(env.ROCKET_API_PORT ?? '3100');
  if (!Number.isInteger(port) || port < 1 || port > 65535)
    throw new Error(`ROCKET_API_PORT is not a valid port: ${env.ROCKET_API_PORT}`);
  return {
    demo,
    platform: env.ROCKET_PLATFORM?.trim() || 'epic',
    player,
    port,
    dbPath: join(root, 'data', demo ? 'demo.db' : 'rocket.db'),
    rawRoot: join(root, 'data', 'raw'),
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
