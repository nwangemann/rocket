import { spawn } from 'node:child_process';
import Fastify, { type FastifyInstance, type FastifyReply, type FastifyRequest } from 'fastify';
import type { SessionReport } from '../src/core/analytics/sessionReport.ts';
import type { DashboardData, Status, SyncPlan, SyncRecord } from '../src/core/api/types.ts';
import { MIN_COLLECTOR_VERSION, profileUrl, type Config } from './config.ts';
import type { Db } from './db.ts';
import { IngestError, ingest, type IngestVia } from './ingest.ts';
import {
  lastSync,
  lifetimeRows,
  missingSeasons,
  overview,
  recentSyncs,
  revision,
} from './overview.ts';
import { reportFor, syncExists } from './report.ts';
import { populations } from './population.ts';
import { cleanIntervals } from './results.ts';
import { servePage, type Page } from './page.ts';
import { allSeries } from './series.ts';
import type { Waiting } from './waiting.ts';

/** The one page allowed to call `/sync/plan` and `/ingest` from a browser. */
export const TRACKER_ORIGIN = 'https://rocketleague.tracker.network';

const BODY_LIMIT = 10 * 1024 * 1024;
const STALE_MS = 24 * 60 * 60 * 1000;
const SYNCS_LISTED = 60;
const PENDING_MS = 5 * 60 * 1000;

export type Deps = {
  db: Db;
  config: Config;
  /** Opens a URL in the default browser. Injected so tests never open one. */
  open: (url: string) => void;
  /** Sync files saved to the downloads folder; looked for while a sync is pending. */
  waiting?: Waiting;
  /** The built page, served next to the API; without it only the API answers. */
  page?: Page;
  now?: () => Date;
  /** IANA time zone for `local_date`; default is this machine's. */
  timeZone?: string;
};

/** The real `open`: macOS `open <url>`, detached. Only `serve.ts` and `start.ts` use it. */
export function openInBrowser(url: string): void {
  const child = spawn('open', [url], { detached: true, stdio: 'ignore' });
  child.on('error', () => {});
  child.unref();
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

// CORS for the bookmarklet's two routes, and nothing else.
const cors = (_request: FastifyRequest, reply: FastifyReply, done: () => void) => {
  reply.header('Access-Control-Allow-Origin', TRACKER_ORIGIN);
  reply.header('Vary', 'Origin');
  done();
};
const preflight = async (_request: FastifyRequest, reply: FastifyReply) =>
  reply
    .header('Access-Control-Allow-Methods', 'GET, POST, OPTIONS')
    .header('Access-Control-Allow-Headers', 'Content-Type')
    .header('Access-Control-Max-Age', '600')
    .code(204)
    .send();

export function buildApp(deps: Deps): FastifyInstance {
  // Browsers keep a spare connection open with no request on it, which Node does not count as
  // idle: closing would wait for it, and Ctrl-C would hang while the page is open.
  const app = Fastify({ bodyLimit: BODY_LIMIT, logger: false, forceCloseConnections: true });
  registerRoutes(app, deps);
  if (deps.page) servePage(app, deps.page);
  return app;
}

const LOOPBACK = new Set(['127.0.0.1', 'localhost', '[::1]']);

/** The host name of a `Host` header or an origin, without the port; null when unreadable. */
function hostName(value: string): string | null {
  try {
    return new URL(value.includes('://') ? value : `http://${value}`).hostname;
  } catch {
    return null;
  }
}

/**
 * Whether a request may be served. The server listens on this machine only, but a page on any
 * site can still send requests here, so two things are checked. The `Host` must name this
 * machine: another name pointed at 127.0.0.1 (DNS rebinding) is refused. A request that changes
 * something must come from the app's own page, from no page at all, or, for the two bookmarklet
 * routes, from Tracker.
 */
export function allowed(method: string, path: string, host?: string, origin?: string): boolean {
  if (!host || !LOOPBACK.has(hostName(host) ?? '')) return false;
  if (method === 'GET' || method === 'HEAD' || method === 'OPTIONS' || !origin) return true;
  if (LOOPBACK.has(hostName(origin) ?? '')) return true;
  return origin === TRACKER_ORIGIN && path.startsWith('/api/ingest');
}

export function registerRoutes(app: FastifyInstance, deps: Deps): void {
  const { db, config } = deps;

  app.addHook('onRequest', async (request, reply) => {
    const { host, origin } = request.headers;
    if (!allowed(request.method, request.url, host, origin))
      return reply.code(403).send({ error: 'This request did not come from Rocket' });
  });

  const now = () => (deps.now ?? (() => new Date()))();
  /** When Sync was last started, until a sync arrives. In memory only. */
  let pendingSince: Date | null = null;

  app.setErrorHandler((error, _request, reply) => {
    const status = (error as { statusCode?: number }).statusCode;
    if (error instanceof IngestError)
      return reply.code(error.status).send({ error: error.message });
    if (status && status >= 400 && status < 500)
      return reply.code(status).send({ error: (error as Error).message });
    return reply.code(500).send({ error: 'Internal error' });
  });

  /** Sync was started in the last 5 minutes and nothing collected since has arrived. */
  function isPending(): boolean {
    const last = lastSync(db);
    return (
      pendingSince !== null &&
      now().getTime() - pendingSince.getTime() <= PENDING_MS &&
      !(last && new Date(last.receivedAt).getTime() >= pendingSince.getTime())
    );
  }

  app.get('/api/status', async (): Promise<Status> => {
    if (isPending()) deps.waiting?.look();
    const last = lastSync(db);
    // Demo data ends on a fixed date and cannot be synced, so it is never stale.
    const stale =
      !config.demo && (!last || now().getTime() - new Date(last.receivedAt).getTime() > STALE_MS);
    return {
      demo: config.demo,
      configured: config.demo || config.player !== null,
      player: config.player,
      lastSync: last,
      revision: revision(db),
      stale,
      pending: isPending(),
      warnings: recentSyncs(db, 1)[0]?.warnings ?? [],
      importProblem: deps.waiting?.problem() ?? null,
    };
  });

  app.get('/api/syncs', async (): Promise<SyncRecord[]> => recentSyncs(db, SYNCS_LISTED));

  app.post('/api/sync/start', async (_request, reply) => {
    if (config.demo) return reply.code(409).send({ error: 'Sync is off in demo mode' });
    if (config.player === null) return reply.code(409).send({ error: 'ROCKET_PLAYER is not set' });
    const url = profileUrl(config.platform, config.player);
    pendingSince = now();
    deps.open(url);
    return { url };
  });

  app.route({
    method: ['GET', 'OPTIONS'],
    url: '/api/sync/plan',
    onRequest: cors,
    handler: async (request, reply) => {
      if (request.method === 'OPTIONS') return preflight(request, reply);
      const raw = (request.query as Record<string, string | undefined>).currentSeason;
      const current = Number(raw);
      if (raw === undefined || !Number.isInteger(current) || current < 1 || current > 10_000)
        return reply.code(400).send({ error: 'currentSeason must be a positive integer' });
      const plan: SyncPlan = {
        seasons: missingSeasons(db, current, now()),
        minCollectorVersion: MIN_COLLECTOR_VERSION,
      };
      return plan;
    },
  });

  const handleIngest = (via: IngestVia) => async (request: FastifyRequest, reply: FastifyReply) => {
    if (config.player === null) return reply.code(409).send({ error: 'ROCKET_PLAYER is not set' });
    const body = request.body;
    if (
      isRecord(body) &&
      typeof body.collectorVersion === 'number' &&
      body.collectorVersion < MIN_COLLECTOR_VERSION
    )
      return reply.code(426).send({
        error: 'Update the Rocket Sync bookmark from the app',
        minCollectorVersion: MIN_COLLECTOR_VERSION,
      });
    const result = ingest(db, body, via, config.rawRoot, {
      player: config.player,
      now,
      ...(deps.timeZone ? { timeZone: deps.timeZone } : {}),
    });
    // An imported file ends the wait only when it was collected after it began (see /status).
    if (via === 'bookmarklet') pendingSince = null;
    return result;
  };

  app.route({
    method: ['POST', 'OPTIONS'],
    url: '/api/ingest',
    onRequest: cors,
    handler: async (request, reply) =>
      request.method === 'OPTIONS'
        ? preflight(request, reply)
        : handleIngest('bookmarklet')(request, reply),
  });
  app.post('/api/import', handleIngest('file'));

  app.get('/api/dashboard', async (): Promise<DashboardData> => {
    const series = allSeries(db);
    return {
      overview: overview(db),
      lifetime: lifetimeRows(db),
      series,
      report: reportFor(db, null, series),
      clean: cleanIntervals(db, series),
      populations: populations(db),
    };
  });

  // A past sync's report: null for the first good sync or a failed one, 404 for an unknown id.
  app.get('/api/report', async (request, reply): Promise<SessionReport | null> => {
    const raw = (request.query as Record<string, string | undefined>).sync;
    const id = Number(raw);
    if (raw === undefined || !Number.isInteger(id) || id < 1)
      return reply.code(400).send({ error: 'sync must be a positive integer' });
    if (!syncExists(db, id)) return reply.code(404).send({ error: 'No such sync' });
    return reportFor(db, id, allSeries(db));
  });
}
