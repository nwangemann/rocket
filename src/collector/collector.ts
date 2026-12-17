// The bookmarklet's logic. It imports nothing from outside this folder and touches no global:
// everything it needs comes in through `CollectEnv`, so it is unit-tested with a fake `fetch`.

/** Bumped (with the server's minimum) when old bookmarks must be replaced. */
export const COLLECTOR_VERSION = 1;

/**
 * Where the responses are read from. The bookmarklet runs only on the player's click, in their own
 * tab, for the profile that is open there.
 */
const TRACKER_API = 'https://api.tracker.gg/api';
/** A pause between past-season requests, so a first sync does not send them all at once. */
const SEASON_GAP_MS = 300;

export type FetchResponse = {
  ok: boolean;
  status: number;
  json(): Promise<unknown>;
};

export type FetchInit = {
  method?: string;
  headers?: Record<string, string>;
  body?: string;
};

export type CollectEnv = {
  fetch: (url: string, init?: FetchInit) => Promise<FetchResponse>;
  location: { pathname: string };
  /** `http://127.0.0.1:3100/api`, fixed when the bookmarklet is built. */
  apiBase: string;
  sleep: (ms: number) => Promise<void>;
  now: () => Date;
  /** Saves the payload as a file when it cannot be sent. */
  download: (filename: string, text: string) => void;
  progress?: (message: string) => void;
};

export type Payload = {
  collectorVersion: number;
  collectedAt: string;
  profilePath: string;
  payloads: {
    profile: unknown;
    history: unknown;
    sessions: unknown;
    seasons: Record<string, unknown>;
  };
};

export type CollectResult =
  | { status: 'sent'; message: string; seasonErrors: string[] }
  | { status: 'downloaded'; message: string; filename: string; reason: string }
  | { status: 'update'; message: string }
  | { status: 'refused'; message: string }
  | { status: 'failed'; message: string };

export const UPDATE_MESSAGE = 'Update the Rocket Sync bookmark from the app.';

type Failure = { error: string };

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function isFailure(value: unknown): value is Failure {
  return isRecord(value) && typeof value.error === 'string' && Object.keys(value).length === 1;
}

/** `/rocket-league/profile/<platform>/<handle>/...` to its two segments, still encoded. */
export function parseProfilePath(pathname: string): { platform: string; handle: string } | null {
  const match = /^\/rocket-league\/profile\/([^/]+)\/([^/]+)(?:\/|$)/.exec(pathname);
  return match?.[1] && match[2] ? { platform: match[1], handle: match[2] } : null;
}

async function getJson(env: CollectEnv, url: string): Promise<unknown> {
  try {
    const response = await env.fetch(url, { headers: { Accept: 'application/json' } });
    if (!response.ok) return { error: String(response.status) };
    return await response.json();
  } catch (error) {
    return { error: error instanceof Error ? error.message : String(error) };
  }
}

function pick(value: unknown, ...path: string[]): unknown {
  let current = value;
  for (const key of path) {
    if (!isRecord(current)) return undefined;
    current = current[key];
  }
  return current;
}

/** The seasons the server still wants; none when it cannot be reached. */
async function askPlan(
  env: CollectEnv,
  currentSeason: number,
): Promise<{ seasons: number[]; minCollectorVersion: number }> {
  try {
    const response = await env.fetch(`${env.apiBase}/sync/plan?currentSeason=${currentSeason}`);
    if (!response.ok) return { seasons: [], minCollectorVersion: 0 };
    const plan = await response.json();
    const seasons = pick(plan, 'seasons');
    const min = pick(plan, 'minCollectorVersion');
    return {
      seasons: Array.isArray(seasons)
        ? seasons.filter((n): n is number => Number.isInteger(n))
        : [],
      minCollectorVersion: typeof min === 'number' ? min : 0,
    };
  } catch {
    return { seasons: [], minCollectorVersion: 0 };
  }
}

function filenameFor(now: Date): string {
  return `rocket-sync-${now.toISOString().replaceAll(':', '-')}.json`;
}

/** The server's own words for an error answer, or its status when it gives none. */
async function reasonIn(response: FetchResponse): Promise<string> {
  try {
    const error = pick(await response.json(), 'error');
    if (typeof error === 'string' && error) return error;
  } catch {
    // Not JSON.
  }
  return `error ${response.status}`;
}

/** Collects the player's data from the Tracker page and sends it to the local server. */
export async function collect(env: CollectEnv): Promise<CollectResult> {
  const say = (message: string) => env.progress?.(message);
  const where = parseProfilePath(env.location.pathname);
  if (!where)
    return {
      status: 'failed',
      message: 'Open a Rocket League profile page on Tracker, then click the bookmark.',
    };

  const base = `${TRACKER_API}/v2/rocket-league/standard/profile/${where.platform}/${where.handle}`;
  say('Reading the profile…');
  const profile = await getJson(env, base);
  if (isFailure(profile))
    return { status: 'failed', message: `Could not read the profile (${profile.error}).` };

  const playerId = pick(profile, 'data', 'metadata', 'playerId');
  const currentSeason = pick(profile, 'data', 'metadata', 'currentSeason');

  say('Asking Rocket which seasons it needs…');
  const plan =
    typeof currentSeason === 'number'
      ? await askPlan(env, currentSeason)
      : { seasons: [], minCollectorVersion: 0 };
  if (plan.minCollectorVersion > COLLECTOR_VERSION)
    return { status: 'update', message: UPDATE_MESSAGE };

  say('Reading the rating history…');
  const history: unknown =
    typeof playerId === 'number' || typeof playerId === 'string'
      ? await getJson(env, `${TRACKER_API}/v1/rocket-league/player-history/mmr/${playerId}`)
      : { error: 'no player id in the profile' };

  say('Reading sessions…');
  const sessions = await getJson(env, `${base}/sessions`);

  const seasons: Record<string, unknown> = {};
  const seasonErrors: string[] = [];
  for (const [index, season] of plan.seasons.entries()) {
    if (index > 0) await env.sleep(SEASON_GAP_MS);
    say(`Reading past season ${index + 1} of ${plan.seasons.length}…`);
    const result = await getJson(env, `${base}/segments/playlist?season=${season}`);
    seasons[String(season)] = result;
    if (isFailure(result)) seasonErrors.push(`season ${season}: ${result.error}`);
  }

  const now = env.now();
  const payload: Payload = {
    collectorVersion: COLLECTOR_VERSION,
    collectedAt: now.toISOString(),
    profilePath: env.location.pathname,
    payloads: { profile, history, sessions, seasons },
  };
  const text = JSON.stringify(payload);

  say('Sending to Rocket…');
  let reason: string;
  try {
    const response = await env.fetch(`${env.apiBase}/ingest`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: text,
    });
    if (response.ok) {
      const note = seasonErrors.length ? ` (${seasonErrors.length} past seasons failed)` : '';
      return {
        status: 'sent',
        message: `Sent to Rocket. You can close this tab.${note}`,
        seasonErrors,
      };
    }
    if (response.status === 426) return { status: 'update', message: UPDATE_MESSAGE };
    // The same data would be refused again from a file, so none is saved.
    if (response.status === 400 || response.status === 422)
      return {
        status: 'refused',
        message: `Rocket did not take this sync: ${await reasonIn(response)}. Nothing was saved.`,
      };
    reason = `Rocket answered ${response.status}`;
  } catch (error) {
    reason = error instanceof Error ? error.message : String(error);
  }

  const filename = filenameFor(now);
  env.download(filename, text);
  return {
    status: 'downloaded',
    filename,
    reason,
    message: `Could not send to Rocket (${reason}). Saved ${filename} to your downloads. Rocket imports it when it starts or when you click Sync there.`,
  };
}
