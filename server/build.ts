import { spawnSync } from 'node:child_process';
import { readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';

/** Everything the build reads. The last one changes when packages are installed. */
export const BUILD_INPUTS = [
  'src',
  'public',
  'index.html',
  'vite.config.ts',
  'tsconfig.json',
  'tsconfig.app.json',
  'tsconfig.node.json',
  'package.json',
  'package-lock.json',
  'node_modules/.package-lock.json',
];

/** When a file last changed, or 0 when it is missing. */
function changedAt(path: string): number {
  return statSync(path, { throwIfNoEntry: false })?.mtimeMs ?? 0;
}

/** The latest change in a file or folder. A folder's own time shows a deleted or renamed file. */
function latestChange(path: string): number {
  const info = statSync(path, { throwIfNoEntry: false });
  if (!info) return 0;
  if (!info.isDirectory()) return info.mtimeMs;
  return readdirSync(path, { recursive: true, encoding: 'utf8' }).reduce(
    (latest, name) => Math.max(latest, changedAt(join(path, name))),
    info.mtimeMs,
  );
}

/** Whether the built page is missing or older than something it is built from. */
export function isStale(root: string): boolean {
  const built = changedAt(join(root, 'dist', 'index.html'));
  return built === 0 || BUILD_INPUTS.some((input) => latestChange(join(root, input)) > built);
}

/** Runs `npm run build` with its output shown; false when it fails. */
export function buildPage(root: string): boolean {
  return spawnSync('npm', ['run', 'build'], { cwd: root, stdio: 'inherit' }).status === 0;
}
