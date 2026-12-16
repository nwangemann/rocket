import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildPage, isStale } from './build.ts';
import { loadConfig } from './config.ts';
import { launch, whoAnswers } from './launch.ts';
import { readPage } from './page.ts';
import { openInBrowser } from './routes.ts';
import { serve } from './serve.ts';

// The whole app in one process: `npm start`, and `npm run demo` with ROCKET_DEMO=1.
const root = fileURLToPath(new URL('../', import.meta.url));
const config = loadConfig(root);
const result = await launch({
  config,
  whoAnswers,
  isStale: () => isStale(root),
  build: () => buildPage(root),
  serve: () => serve(config, readPage(join(root, 'dist'))),
  open: openInBrowser,
  log: (message) => console.log(message),
  error: (message) => console.error(message),
});
if (result === 'failed') process.exitCode = 1;
