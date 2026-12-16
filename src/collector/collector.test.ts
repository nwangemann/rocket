import { describe, expect, it } from 'vitest';
import {
  COLLECTOR_VERSION,
  collect,
  parseProfilePath,
  type CollectEnv,
  type FetchInit,
  type FetchResponse,
  type Payload,
} from './collector.ts';

const API = 'http://127.0.0.1:3100/api';
const PROFILE_URL = 'https://api.tracker.gg/api/v2/rocket-league/standard/profile/epic/DemoPlayer';

type Reply = { status?: number; body?: unknown; throws?: string };
type Call = { url: string; init: FetchInit | undefined };

/** A fake `fetch`: replies by exact URL or by a prefix; anything unlisted answers 404. */
function setup(replies: Record<string, Reply>, overrides: Partial<CollectEnv> = {}) {
  const calls: Call[] = [];
  const sleeps: number[] = [];
  const downloads: { filename: string; text: string }[] = [];
  const env: CollectEnv = {
    fetch: async (url, init) => {
      calls.push({ url, init });
      const reply =
        replies[url] ?? replies[Object.keys(replies).find((k) => url.startsWith(k + '?')) ?? ''];
      if (reply?.throws) throw new Error(reply.throws);
      const status = reply?.status ?? (reply ? 200 : 404);
      const response: FetchResponse = {
        ok: status >= 200 && status < 300,
        status,
        json: async () => reply?.body ?? {},
      };
      return response;
    },
    location: { pathname: '/rocket-league/profile/epic/DemoPlayer/overview' },
    apiBase: API,
    sleep: async (ms) => {
      sleeps.push(ms);
    },
    now: () => new Date('2026-12-16T18:40:05.123Z'),
    download: (filename, text) => downloads.push({ filename, text }),
    ...overrides,
  };
  return { env, calls, sleeps, downloads };
}

const profileBody = { data: { metadata: { playerId: 4242, currentSeason: 39 } } };
const happy = (extra: Record<string, Reply> = {}): Record<string, Reply> => ({
  [PROFILE_URL]: { body: profileBody },
  'https://api.tracker.gg/api/v1/rocket-league/player-history/mmr/4242': {
    body: { data: { '13': [] } },
  },
  [`${PROFILE_URL}/sessions`]: { body: { data: { items: [] } } },
  [`${API}/sync/plan`]: { body: { seasons: [37, 38], minCollectorVersion: 1 } },
  [`${PROFILE_URL}/segments/playlist?season=37`]: { body: { data: [] } },
  [`${PROFILE_URL}/segments/playlist?season=38`]: { body: { data: [{ n: 38 }] } },
  [`${API}/ingest`]: { body: { ok: true } },
  ...extra,
});

function posted(calls: Call[]): Payload {
  const call = calls.find((c) => c.url === `${API}/ingest`);
  return JSON.parse(call?.init?.body ?? 'null') as Payload;
}

describe('parseProfilePath', () => {
  it('reads platform and handle from the page path', () => {
    expect(parseProfilePath('/rocket-league/profile/epic/DemoPlayer/overview')).toEqual({
      platform: 'epic',
      handle: 'DemoPlayer',
    });
    expect(parseProfilePath('/rocket-league/profile/steam/Demo%20Player')).toEqual({
      platform: 'steam',
      handle: 'Demo%20Player',
    });
    expect(parseProfilePath('/rocket-league/leaderboards')).toBeNull();
    expect(parseProfilePath('/')).toBeNull();
  });
});

describe('collect', () => {
  it('builds the payload of design section 2 and sends it', async () => {
    const { env, calls, sleeps } = setup(happy());
    const result = await collect(env);
    expect(result.status).toBe('sent');
    expect(result.message).toContain('Sent to Rocket. You can close this tab.');

    const body = posted(calls);
    expect(body.collectorVersion).toBe(COLLECTOR_VERSION);
    expect(body.collectedAt).toBe('2026-12-16T18:40:05.123Z');
    expect(body.profilePath).toBe('/rocket-league/profile/epic/DemoPlayer/overview');
    expect(body.payloads.profile).toEqual(profileBody);
    expect(body.payloads.history).toEqual({ data: { '13': [] } });
    expect(body.payloads.sessions).toEqual({ data: { items: [] } });
    expect(Object.keys(body.payloads.seasons)).toEqual(['37', '38']);
    expect(body.payloads.seasons['37']).toEqual({ data: [] });

    // The profile is fetched first, the plan asks with the profile's season, seasons are 300 ms apart.
    expect(calls[0]?.url).toBe(PROFILE_URL);
    expect(calls.some((c) => c.url === `${API}/sync/plan?currentSeason=39`)).toBe(true);
    expect(sleeps).toEqual([300]);
    const ingest = calls.find((c) => c.url === `${API}/ingest`);
    expect(ingest?.init?.method).toBe('POST');
    expect(ingest?.init?.headers).toEqual({ 'Content-Type': 'application/json' });
  });

  it('makes three Tracker requests when the server wants no seasons', async () => {
    const { env, calls, sleeps } = setup(
      happy({ [`${API}/sync/plan`]: { body: { seasons: [], minCollectorVersion: 1 } } }),
    );
    expect((await collect(env)).status).toBe('sent');
    const tracker = calls.filter((c) => c.url.startsWith('https://api.tracker.gg'));
    expect(tracker).toHaveLength(3);
    expect(sleeps).toEqual([]);
  });

  it('collects no past seasons when the plan cannot be reached', async () => {
    const { env, calls } = setup(happy({ [`${API}/sync/plan`]: { throws: 'refused' } }));
    expect((await collect(env)).status).toBe('sent');
    expect(Object.keys(posted(calls).payloads.seasons)).toEqual([]);
  });

  it('records a failed season as an error and still sends the rest', async () => {
    const { env, calls } = setup(
      happy({ [`${PROFILE_URL}/segments/playlist?season=37`]: { status: 500 } }),
    );
    const result = await collect(env);
    expect(result.status).toBe('sent');
    expect(result.status === 'sent' && result.seasonErrors).toEqual(['season 37: 500']);
    const seasons = posted(calls).payloads.seasons;
    expect(seasons['37']).toEqual({ error: '500' });
    expect(seasons['38']).toEqual({ data: [{ n: 38 }] });
  });

  it('records a failed history or sessions request and still sends', async () => {
    const { env, calls } = setup(
      happy({
        'https://api.tracker.gg/api/v1/rocket-league/player-history/mmr/4242': { status: 403 },
        [`${PROFILE_URL}/sessions`]: { throws: 'network down' },
      }),
    );
    expect((await collect(env)).status).toBe('sent');
    const body = posted(calls);
    expect(body.payloads.history).toEqual({ error: '403' });
    expect(body.payloads.sessions).toEqual({ error: 'network down' });
  });

  it('aborts when the profile fails, sending and downloading nothing', async () => {
    const { env, calls, downloads } = setup(happy({ [PROFILE_URL]: { status: 403 } }));
    const result = await collect(env);
    expect(result.status).toBe('failed');
    expect(result.message).toContain('403');
    expect(calls).toHaveLength(1);
    expect(downloads).toEqual([]);
  });

  it('fails on a page that is not a profile, without any request', async () => {
    const { env, calls } = setup(happy(), { location: { pathname: '/rocket-league' } });
    expect((await collect(env)).status).toBe('failed');
    expect(calls).toHaveLength(0);
  });

  it('downloads the same payload when the POST fails', async () => {
    for (const reply of [{ throws: 'blocked by CSP' }, { status: 409 }, { status: 500 }]) {
      const { env, calls, downloads } = setup(happy({ [`${API}/ingest`]: reply }));
      const result = await collect(env);
      expect(result.status).toBe('downloaded');
      expect(downloads).toHaveLength(1);
      expect(downloads[0]?.filename).toBe('rocket-sync-2026-12-16T18-40-05.123Z.json');
      expect(downloads[0]?.text).toBe(calls.find((c) => c.url === `${API}/ingest`)?.init?.body);
      expect(JSON.parse(downloads[0]?.text ?? '').payloads.profile).toEqual(profileBody);
      expect(result.message).toContain('to your downloads');
    }
  });

  it("shows Rocket's reason on a 400 or 422 and saves nothing", async () => {
    const error = 'This profile is not the configured player';
    const replies = [
      { reply: { status: 422, body: { error } }, says: error },
      { reply: { status: 400 }, says: 'error 400' },
    ];
    for (const { reply, says } of replies) {
      const { env, downloads } = setup(happy({ [`${API}/ingest`]: reply }));
      expect(await collect(env)).toEqual({
        status: 'refused',
        message: `Rocket did not take this sync: ${says}. Nothing was saved.`,
      });
      expect(downloads).toEqual([]);
    }
  });

  it('gives the update message on a 426 and downloads nothing', async () => {
    const { env, downloads } = setup(happy({ [`${API}/ingest`]: { status: 426 } }));
    const result = await collect(env);
    expect(result).toEqual({
      status: 'update',
      message: 'Update the Rocket Sync bookmark from the app.',
    });
    expect(downloads).toEqual([]);
  });

  it('stops early with the update message when the plan names a newer collector', async () => {
    const { env, calls } = setup(
      happy({ [`${API}/sync/plan`]: { body: { seasons: [], minCollectorVersion: 99 } } }),
    );
    expect((await collect(env)).status).toBe('update');
    expect(calls.some((c) => c.url === `${API}/ingest`)).toBe(false);
  });

  it('reports progress', async () => {
    const messages: string[] = [];
    const { env } = setup(happy(), { progress: (m) => messages.push(m) });
    await collect(env);
    expect(messages[0]).toContain('profile');
    expect(messages.at(-1)).toContain('Sending');
  });
});
