import { fileURLToPath } from 'node:url';
import { loadConfig } from '../server/config.ts';
import { rebuildDatabase } from '../server/rebuild.ts';

const config = loadConfig(fileURLToPath(new URL('../', import.meta.url)));
if (config.demo || config.player === null) {
  console.error('Set ROCKET_PLAYER in .env (and leave demo mode off) before a rebuild.');
  process.exit(1);
}
const count = rebuildDatabase(config.dbPath, config.rawRoot, config.player);
console.log(`Rebuilt ${config.dbPath} from ${count} raw sync(s).`);
