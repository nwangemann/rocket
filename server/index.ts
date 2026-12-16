import { fileURLToPath } from 'node:url';
import { loadConfig } from './config.ts';
import { portTaken, whoAnswers } from './launch.ts';
import { serve } from './serve.ts';

// The API alone (`npm run api`), for development with Vite. `start.ts` is the whole app.
const config = loadConfig(fileURLToPath(new URL('../', import.meta.url)));
const found = await whoAnswers(config.port);
if (found.kind === 'free') await serve(config);
else {
  console.error(portTaken(found, config.port));
  process.exitCode = 1;
}
