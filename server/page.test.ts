import { once } from 'node:events';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { connect, type AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { FastifyInstance } from 'fastify';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { readConfig } from './config.ts';
import { openDb, type Db } from './db.ts';
import { readPage } from './page.ts';
import { buildApp } from './routes.ts';

let folder: string;
let dist: string;
let db: Db;
let app: FastifyInstance;

beforeEach(() => {
  folder = mkdtempSync(join(tmpdir(), 'rocket-page-'));
  dist = join(folder, 'dist');
  mkdirSync(join(dist, 'assets'), { recursive: true });
  writeFileSync(join(folder, 'secret.txt'), 'secret');
  writeFileSync(join(dist, 'index.html'), '<!doctype html><title>Rocket</title>');
  writeFileSync(join(dist, 'favicon.svg'), '<svg/>');
  writeFileSync(join(dist, 'assets', 'index-a1.js'), 'go()');
  writeFileSync(join(dist, 'assets', 'index-a1.css'), 'a{}');
  writeFileSync(join(dist, 'assets', 'inter-a1.woff2'), Buffer.from([0, 255, 1]));
  writeFileSync(join(dist, 'assets', 'odd.xyz'), 'odd');
  db = openDb(':memory:');
  app = buildApp({
    db,
    config: readConfig({ ROCKET_DEMO: '1' }, folder),
    page: readPage(dist),
    open: () => {
      throw new Error('opened');
    },
  });
});

afterEach(async () => {
  await app.close();
  db.close();
  rmSync(folder, { recursive: true, force: true });
});

const cache = async (url: string) => (await app.inject(url)).headers['cache-control'];

describe('the built page', () => {
  it.each([
    ['/', 'text/html; charset=utf-8'],
    ['/?p=11', 'text/html; charset=utf-8'],
    ['/index.html', 'text/html; charset=utf-8'],
    ['/favicon.svg', 'image/svg+xml'],
    ['/assets/index-a1.js', 'text/javascript; charset=utf-8'],
    ['/assets/index-a1.css', 'text/css; charset=utf-8'],
    ['/assets/inter-a1.woff2', 'font/woff2'],
    ['/assets/odd.xyz', 'application/octet-stream'],
  ])('serves %s as %s', async (url, type) => {
    const response = await app.inject(url);
    expect(response.statusCode).toBe(200);
    expect(response.headers['content-type']).toBe(type);
  });

  it('sends the bytes unchanged', async () => {
    const response = await app.inject('/assets/inter-a1.woff2');
    expect([...response.rawPayload]).toEqual([0, 255, 1]);
  });

  it('lets only hashed assets be cached', async () => {
    expect(await cache('/')).toBe('no-cache');
    expect(await cache('/index.html')).toBe('no-cache');
    expect(await cache('/favicon.svg')).toBe('no-cache');
    expect(await cache('/assets/index-a1.js')).toBe('public, max-age=31536000, immutable');
  });

  it('answers unknown paths, the API ones included, with a JSON 404', async () => {
    for (const url of ['/nothing', '/assets', '/assets/', '/api/nothing', '/api']) {
      const response = await app.inject(url);
      expect(response.statusCode, url).toBe(404);
      expect(response.headers['content-type'], url).toContain('application/json');
      expect(response.json().error, url).toBe('Not Found');
    }
  });

  it('keeps the API routes', async () => {
    expect((await app.inject('/api/status')).json()).toMatchObject({ demo: true });
    expect((await app.inject({ method: 'POST', url: '/api/sync/start' })).statusCode).toBe(409);
  });

  it.each([
    '/../secret.txt',
    '/assets/../../secret.txt',
    '/%2e%2e/secret.txt',
    '/..%2fsecret.txt',
    '/assets/..%2f..%2fsecret.txt',
    '/..%5csecret.txt',
    '//secret.txt',
  ])('never leaves the folder for %s', async (url) => {
    const response = await app.inject(url);
    expect(response.statusCode).toBe(404);
    expect(response.body).not.toContain('"secret"');
  });

  it('is read once: a file changed or added later is not served', async () => {
    writeFileSync(join(dist, 'assets', 'index-a1.js'), 'changed()');
    writeFileSync(join(dist, 'late.txt'), 'late');
    expect((await app.inject('/assets/index-a1.js')).body).toBe('go()');
    expect((await app.inject('/late.txt')).statusCode).toBe(404);
  });

  it('closes while a browser holds a connection it has sent nothing on', async () => {
    await app.listen({ host: '127.0.0.1', port: 0 });
    const accepted = once(app.server, 'connection');
    const socket = connect((app.server.address() as AddressInfo).port, '127.0.0.1');
    socket.on('error', () => {});
    await accepted;
    const closed = once(socket, 'close');
    await app.close();
    await closed;
  }, 2000);

  it('says so when there is no built page', () => {
    expect(() => readPage(join(folder, 'none'))).toThrow(/no built page.*npm run build/);
    rmSync(join(dist, 'index.html'));
    expect(() => readPage(dist)).toThrow(/no built page/);
  });
});
