import { fileURLToPath } from 'node:url';
import { loadConfig } from './config.ts';
import { openDb } from './db.ts';
import { ensureDemoData } from './seed.ts';
import { buildApp, openInBrowser } from './routes.ts';
import { createWaiting } from './waiting.ts';

const root = fileURLToPath(new URL('../', import.meta.url));
const config = loadConfig(root);
const db = openDb(config.dbPath);
// A fresh demo database is filled from the seeded generator.
if (config.demo && ensureDemoData(db)) console.log('Seeded', config.dbPath);

// Files saved while the server was not running.
const waiting = createWaiting({ db, config });
waiting.look();

// Demo mode never opens a browser: its sync route refuses before `open` is reached.
const app = buildApp({
  db,
  config,
  waiting,
  open: config.demo
    ? () => {
        throw new Error('The browser is never opened in demo mode');
      }
    : openInBrowser,
});

await app.listen({ host: '127.0.0.1', port: config.port });
console.log(
  `rocket API on http://127.0.0.1:${config.port} (${config.demo ? 'demo' : (config.player ?? 'not configured')})`,
);

for (const signal of ['SIGINT', 'SIGTERM'] as const)
  process.on(signal, () => {
    void app.close().then(() => {
      db.close();
      process.exit(0);
    });
  });
