import { get } from 'node:http';
import { text } from 'node:stream/consumers';
import type { Config } from './config.ts';

/** What answers on Rocket's port. `page` is false for an API running without the built page. */
export type Found =
  { kind: 'free' } | { kind: 'other' } | { kind: 'rocket'; demo: boolean; page: boolean };

const ANSWER_MS = 3000;

export function pageUrl(port: number): string {
  return `http://127.0.0.1:${port}`;
}

/** Whether a body has the shape of `GET /api/status`. */
function isStatus(body: unknown): body is { demo: boolean } {
  if (typeof body !== 'object' || body === null) return false;
  const status = body as Record<string, unknown>;
  return (
    typeof status.demo === 'boolean' &&
    typeof status.configured === 'boolean' &&
    typeof status.revision === 'number' &&
    typeof status.pending === 'boolean' &&
    'lastSync' in status
  );
}

/** One GET by `node:http`: `fetch` refuses a list of ports, whatever answers there. */
function ask(port: number, path: string, timeout: number) {
  return new Promise<{ status: number; body: string }>((resolve, reject) => {
    const signal = AbortSignal.timeout(timeout);
    get({ host: '127.0.0.1', port, path, agent: false, signal }, (response) => {
      text(response).then((body) => resolve({ status: response.statusCode ?? 0, body }), reject);
    }).on('error', reject);
  });
}

/** Asks the port who is there. Rocket is known by its status answer, not by the port. */
export async function whoAnswers(port: number, timeout = ANSWER_MS): Promise<Found> {
  try {
    const status = await ask(port, '/api/status', timeout);
    const body: unknown = JSON.parse(status.body);
    if (status.status !== 200 || !isStatus(body)) return { kind: 'other' };
    const page = await ask(port, '/', timeout);
    return { kind: 'rocket', demo: body.demo, page: page.status === 200 };
  } catch (error) {
    const { code } = error as NodeJS.ErrnoException;
    return { kind: code === 'ECONNREFUSED' ? 'free' : 'other' };
  }
}

/** Why Rocket cannot start on a port that is taken, in words. */
export function portTaken(found: Exclude<Found, { kind: 'free' }>, port: number): string {
  if (found.kind === 'other')
    return `Another program is using port ${port}, so Rocket cannot start. Stop that program, then start Rocket again.`;
  const which = found.demo ? 'with the demo player' : 'with your own ratings';
  const what = found.page ? 'Rocket is' : "Rocket's API is";
  const without = found.page ? '' : ', without the page';
  return `${what} already running on port ${port} ${which}${without}. Stop it (Ctrl-C where it was started), then start Rocket again.`;
}

export type LaunchDeps = {
  config: Pick<Config, 'demo' | 'port' | 'openPage'>;
  whoAnswers: (port: number) => Promise<Found>;
  isStale: () => boolean;
  /** Builds the page; false when the build fails. */
  build: () => boolean;
  /** Opens the database and listens. Nothing before it touches data or the downloads folder. */
  serve: () => Promise<void>;
  /** Opens Rocket's own page in the browser. */
  open: (url: string) => void;
  log: (message: string) => void;
  error: (message: string) => void;
};

/** `npm start`: opens the Rocket that runs already, or builds if needed, serves and opens. */
export async function launch(deps: LaunchDeps): Promise<'serving' | 'running' | 'failed'> {
  const { config } = deps;
  const url = pageUrl(config.port);

  /** The result when the port is taken, or null when it is free. */
  async function taken(): Promise<'running' | 'failed' | null> {
    const found = await deps.whoAnswers(config.port);
    if (found.kind === 'free') return null;
    if (found.kind === 'other' || !found.page || found.demo !== config.demo) {
      deps.error(portTaken(found, config.port));
      return 'failed';
    }
    deps.log(`Rocket is already running on ${url}`);
    if (config.openPage) deps.open(url);
    return 'running';
  }

  const before = await taken();
  if (before) return before;
  if (deps.isStale()) {
    deps.log('Building the page');
    if (!deps.build()) {
      deps.error('The page could not be built, so Rocket did not start.');
      return 'failed';
    }
    // A build takes seconds: another start may have taken the port meanwhile.
    const after = await taken();
    if (after) return after;
  }
  await deps.serve();
  if (config.openPage) deps.open(url);
  return 'serving';
}
