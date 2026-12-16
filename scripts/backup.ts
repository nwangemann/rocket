import { fileURLToPath } from 'node:url';
import { createBackup } from '../server/backup.ts';
import { loadConfig } from '../server/config.ts';

const stop = new AbortController();
for (const signal of ['SIGINT', 'SIGTERM'] as const)
  process.on(signal, () => stop.abort(new Error('Stopped')));

function count(n: number, what: string): string {
  return `${n} ${what}${n === 1 ? '' : 's'}`;
}

function size(bytes: number): string {
  return bytes < 1e6 ? `${Math.ceil(bytes / 1e3)} kB` : `${(bytes / 1e6).toFixed(1)} MB`;
}

try {
  const config = loadConfig(fileURLToPath(new URL('../', import.meta.url)));
  const made = await createBackup(config, { signal: stop.signal });
  console.log(`Backed up to ${made.path} (${size(made.bytes)})`);
  console.log(
    `It holds ${count(made.syncs, 'sync')}, ${count(made.rawFolders, 'raw folder')} and ${count(made.importedFiles, 'imported file')}.`,
  );
} catch (error) {
  const reason = stop.signal.aborted ? 'stopped before it was finished.' : (error as Error).message;
  console.error(`No backup was made: ${reason}`);
  process.exitCode = 1;
}
