import { rmSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { loadConfig } from '../server/config.ts';
import { openDb } from '../server/db.ts';
import { seedDemo } from '../server/seed.ts';

// Recreates demo.db in the data folder from the seeded generator.
const root = fileURLToPath(new URL('../', import.meta.url));
process.env.ROCKET_DEMO = '1';
const { dbPath } = loadConfig(root);
for (const suffix of ['', '-wal', '-shm']) rmSync(`${dbPath}${suffix}`, { force: true });
const db = openDb(dbPath);
seedDemo(db);
db.close();
console.log(`Wrote ${dbPath}`);
