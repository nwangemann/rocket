import { readFileSync, readdirSync } from 'node:fs';
import { extname, join, relative, sep } from 'node:path';
import type { FastifyInstance } from 'fastify';

const TYPES: Record<string, string> = {
  '.css': 'text/css; charset=utf-8',
  '.html': 'text/html; charset=utf-8',
  '.ico': 'image/x-icon',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.txt': 'text/plain; charset=utf-8',
  '.webp': 'image/webp',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
};

type PageFile = { body: Buffer; type: string; cache: string };

/** The built page by request path (`/assets/index-abc.js`), with `/` for `index.html`. */
export type Page = ReadonlyMap<string, PageFile>;

/** Reads every file of the built page into memory. Throws when there is no built page. */
export function readPage(dist: string): Page {
  let files: string[];
  try {
    files = readdirSync(dist, { recursive: true, withFileTypes: true })
      .filter((entry) => entry.isFile())
      .map((entry) => join(entry.parentPath, entry.name));
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error;
    files = [];
  }
  const page = new Map<string, PageFile>();
  for (const file of files) {
    const path = `/${relative(dist, file).split(sep).join('/')}`;
    page.set(path, {
      body: readFileSync(file),
      type: TYPES[extname(file).toLowerCase()] ?? 'application/octet-stream',
      // Vite puts a content hash in the name of everything under assets/.
      cache: path.startsWith('/assets/') ? 'public, max-age=31536000, immutable' : 'no-cache',
    });
  }
  const index = page.get('/index.html');
  if (!index) throw new Error(`There is no built page in ${dist}. Run npm run build.`);
  page.set('/', index);
  return page;
}

/**
 * Serves the page. A request is only looked up in the map, so no path reaches the file system;
 * anything else, an unknown `/api` path included, gets the JSON 404.
 */
export function servePage(app: FastifyInstance, page: Page): void {
  app.get<{ Params: { '*': string } }>('/*', (request, reply) => {
    const file = page.get(`/${request.params['*']}`);
    if (!file) return reply.callNotFound();
    return reply.header('Cache-Control', file.cache).type(file.type).send(file.body);
  });
}
