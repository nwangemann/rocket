import { createServer, type RequestListener, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { afterEach, describe, expect, it } from 'vitest';
import { readConfig } from './config.ts';
import { openDb } from './db.ts';
import { launch, whoAnswers, type Found, type LaunchDeps } from './launch.ts';
import type { Page } from './page.ts';
import { buildApp } from './routes.ts';

const closers: (() => unknown)[] = [];
afterEach(async () => {
  for (const close of closers.splice(0)) await close();
});

async function other(listener: RequestListener): Promise<number> {
  const server: Server = createServer(listener);
  await new Promise<void>((done) => server.listen(0, '127.0.0.1', done));
  closers.push(() => {
    server.closeAllConnections();
    server.close();
  });
  return (server.address() as AddressInfo).port;
}

async function rocket(env: Record<string, string>, withPage = true): Promise<number> {
  const db = openDb(':memory:');
  const page: Page = new Map([
    ['/', { body: Buffer.from('<!doctype html>'), type: 'text/html', cache: 'no-cache' }],
  ]);
  const app = buildApp({
    db,
    config: readConfig(env, '/nowhere'),
    ...(withPage ? { page } : {}),
    open: () => {},
  });
  await app.listen({ host: '127.0.0.1', port: 0 });
  closers.push(async () => {
    await app.close();
    db.close();
  });
  return (app.server.address() as AddressInfo).port;
}

describe('whoAnswers', () => {
  it('finds a free port', async () => {
    const port = await other(() => {});
    await closers.pop()?.();
    expect(await whoAnswers(port)).toEqual({ kind: 'free' });
  });

  it('can ask a port that fetch refuses', async () => {
    // Port 1 is on the list fetch blocks, and nothing listens there.
    expect(await whoAnswers(1)).toEqual({ kind: 'free' });
  });

  it('knows Rocket, its mode, and whether it has the page', async () => {
    expect(await whoAnswers(await rocket({ ROCKET_DEMO: '1' }))).toEqual({
      kind: 'rocket',
      demo: true,
      page: true,
    });
    expect(await whoAnswers(await rocket({ ROCKET_PLAYER: 'DemoPlayer' }, false))).toEqual({
      kind: 'rocket',
      demo: false,
      page: false,
    });
  });

  it.each<[string, RequestListener]>([
    ['a web page', (_request, response) => response.end('<!doctype html>')],
    ['other JSON', (_request, response) => response.end('{"demo":true}')],
    ['JSON null', (_request, response) => response.end('null')],
    ['an error', (_request, response) => response.writeHead(500).end('{}')],
    ['a redirect', (_request, response) => response.writeHead(302, { Location: '/x' }).end()],
    ['a dropped connection', (request) => request.socket.destroy()],
    ['silence', () => {}],
  ])('takes %s for another program', async (_name, listener) => {
    expect(await whoAnswers(await other(listener), 300)).toEqual({ kind: 'other' });
  });
});

/** Runs `launch` with everything faked; `calls` is what it did, in order. */
async function run(
  answers: Found[],
  options: { env?: Record<string, string>; stale?: boolean; builds?: boolean } = {},
) {
  const calls: string[] = [];
  const errors: string[] = [];
  const deps: LaunchDeps = {
    config: readConfig(options.env ?? {}, '/nowhere'),
    whoAnswers: async (port) => {
      calls.push(`ask ${port}`);
      return answers.shift() ?? { kind: 'free' };
    },
    isStale: () => options.stale ?? false,
    build: () => {
      calls.push('build');
      return options.builds ?? true;
    },
    serve: async () => {
      calls.push('serve');
    },
    open: (url) => calls.push(`open ${url}`),
    log: () => {},
    error: (message) => errors.push(message),
  };
  const result = await launch(deps);
  return { result, calls, error: errors.join('\n') };
}

const REAL: Found = { kind: 'rocket', demo: false, page: true };
const DEMO: Found = { kind: 'rocket', demo: true, page: true };

describe('launch', () => {
  it('serves, then opens the page', async () => {
    expect(await run([])).toEqual({
      result: 'serving',
      calls: ['ask 3100', 'serve', 'open http://127.0.0.1:3100'],
      error: '',
    });
  });

  it('builds a stale page first, and asks for the port again after it', async () => {
    const { calls } = await run([], { stale: true, env: { ROCKET_API_PORT: '3199' } });
    expect(calls).toEqual(['ask 3199', 'build', 'ask 3199', 'serve', 'open http://127.0.0.1:3199']);
    const raced = await run([{ kind: 'free' }, REAL], { stale: true });
    expect(raced.result).toBe('running');
    expect(raced.calls).not.toContain('serve');
  });

  it('does not start on a failed build', async () => {
    const { result, calls, error } = await run([], { stale: true, builds: false });
    expect(result).toBe('failed');
    expect(calls).toEqual(['ask 3100', 'build']);
    expect(error).toContain('could not be built');
  });

  it('opens nothing with ROCKET_OPEN=0', async () => {
    const env = { ROCKET_OPEN: '0' };
    expect((await run([], { env })).calls).toEqual(['ask 3100', 'serve']);
    expect(await run([REAL], { env })).toMatchObject({ result: 'running', calls: ['ask 3100'] });
  });

  it('opens the Rocket that already runs, without building or serving', async () => {
    const opened = { result: 'running', calls: ['ask 3100', 'open http://127.0.0.1:3100'] };
    expect(await run([REAL], { stale: true })).toMatchObject(opened);
    expect(await run([DEMO], { stale: true, env: { ROCKET_DEMO: '1' } })).toMatchObject(opened);
  });

  it.each<[string, Found, Record<string, string>, string]>([
    ['another program', { kind: 'other' }, {}, 'Another program is using port 3100'],
    ['the demo, for the real app', DEMO, {}, 'port 3100 with the demo player'],
    ['the real app, for the demo', REAL, { ROCKET_DEMO: '1' }, 'port 3100 with your own ratings'],
    ['an API without the page', { ...REAL, page: false }, {}, 'without the page'],
  ])('stops with a message and opens nothing on %s', async (_name, found, env, message) => {
    const { result, calls, error } = await run([found], { stale: true, env });
    expect(result).toBe('failed');
    expect(calls).toEqual(['ask 3100']);
    expect(error).toContain(message);
  });
});
