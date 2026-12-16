import type { Config } from './config.ts';
import { openDb } from './db.ts';
import { pageUrl } from './launch.ts';
import type { Page } from './page.ts';
import { buildApp, openInBrowser } from './routes.ts';
import { ensureDemoData } from './seed.ts';
import { createWaiting } from './waiting.ts';

/** Opens the database and serves the API, and the page when given, until SIGINT or SIGTERM. */
export async function serve(config: Config, page?: Page): Promise<void> {
  const db = openDb(config.dbPath);
  // A fresh demo database is filled from the seeded generator.
  if (config.demo && ensureDemoData(db)) console.log('Seeded', config.dbPath);

  // Files saved while the server was not running.
  const waiting = createWaiting({ db, config });
  waiting.look();

  // Demo mode never opens a browser to sync: its route refuses before `open` is reached.
  const app = buildApp({
    db,
    config,
    waiting,
    ...(page ? { page } : {}),
    open: config.demo
      ? () => {
          throw new Error('Sync never opens a browser in demo mode');
        }
      : openInBrowser,
  });

  await app.listen({ host: '127.0.0.1', port: config.port });
  console.log(
    `${page ? 'Rocket' : 'Rocket API'} on ${pageUrl(config.port)} (${config.demo ? 'demo' : (config.player ?? 'not configured')})`,
  );

  // Ctrl-C can arrive twice: from the terminal and passed on by npm.
  let closing = false;
  for (const signal of ['SIGINT', 'SIGTERM'] as const)
    process.on(signal, () => {
      if (closing) return;
      closing = true;
      void app.close().then(() => {
        db.close();
        process.exit(0);
      });
    });
}
