import { mkdirSync, mkdtempSync, rmSync, utimesSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { BUILD_INPUTS, isStale } from './build.ts';

const FILES = [
  'src/main.tsx',
  'src/ui/App.tsx',
  'public/favicon.svg',
  ...BUILD_INPUTS.filter((input) => input.includes('.')),
];
const FOLDERS = ['src/ui', 'src', 'public'];
const BUILT = 2000;
let root: string;

const setTime = (path: string, seconds: number) => utimesSync(join(root, path), seconds, seconds);

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), 'rocket-build-'));
  for (const file of [...FILES, 'dist/index.html', 'server/index.ts', 'README.md']) {
    mkdirSync(dirname(join(root, file)), { recursive: true });
    writeFileSync(join(root, file), '');
  }
  for (const path of [...FILES, ...FOLDERS]) setTime(path, 1000);
  setTime('dist/index.html', BUILT);
});

afterEach(() => rmSync(root, { recursive: true, force: true }));

describe('isStale', () => {
  it('is false when nothing the build reads is newer, whatever else changed', () => {
    setTime('server/index.ts', 3000);
    setTime('README.md', 3000);
    setTime('src/main.tsx', BUILT);
    expect(isStale(root)).toBe(false);
  });

  it.each(FILES)('is true when %s is newer', (file) => {
    setTime(file, 3000);
    expect(isStale(root)).toBe(true);
  });

  it('is true when a source file was deleted', () => {
    rmSync(join(root, 'src/ui/App.tsx'));
    expect(isStale(root)).toBe(true);
  });

  it('is true without a built page', () => {
    rmSync(join(root, 'dist'), { recursive: true });
    expect(isStale(root)).toBe(true);
  });

  it('does not need every input to exist', () => {
    rmSync(join(root, 'public'), { recursive: true });
    rmSync(join(root, 'node_modules'), { recursive: true });
    expect(isStale(root)).toBe(false);
  });
});
