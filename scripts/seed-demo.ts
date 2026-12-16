import { rmSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { readConfig } from '../server/config.ts';
import { openDb } from '../server/db.ts';
import { seedDemo } from '../server/seed.ts';

// Recreates data/demo.db from the seeded generator.
const root = fileURLToPath(new URL('../', import.meta.url));
const { dbPath } = readConfig({ ROCKET_DEMO: '1' }, root);
for (const suffix of ['', '-wal', '-shm']) rmSync(`${dbPath}${suffix}`, { force: true });
const db = openDb(dbPath);
seedDemo(db);
db.close();
console.log(`Wrote ${dbPath}`);
