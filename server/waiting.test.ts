import {
  chmodSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, expect, it } from 'vitest';
import { openDb, type Db } from './db.ts';
import { createWaiting } from './waiting.ts';

const FIXTURES = new URL('../fixtures/tracker/', import.meta.url);
const fixture = (name: string): unknown =>
  JSON.parse(readFileSync(new URL(name, FIXTURES), 'utf8'));

const payload = (collectedAt: string, extra: Record<string, unknown> = {}) => ({
  collectorVersion: 1,
  collectedAt,
  profilePath: '/rocket-league/profile/epic/DemoPlayer/overview',
  payloads: { profile: fixture('profile.json'), history: fixture('history.json') },
  ...extra,
});

let root: string;
let downloads: string;
let db: Db;

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), 'rocket-waiting-'));
  downloads = join(root, 'downloads');
  mkdirSync(downloads);
  db = openDb(':memory:');
});
afterEach(() => {
  db.close();
  chmodSync(downloads, 0o700);
  rmSync(root, { recursive: true, force: true });
});

const save = (name: string, body: unknown) =>
  writeFileSync(join(downloads, name), typeof body === 'string' ? body : JSON.stringify(body));
const make = (changes: { demo?: boolean; player?: string | null; downloads?: string } = {}) =>
  createWaiting({
    db,
    config: {
      demo: false,
      player: 'DemoPlayer',
      downloads,
      dataDir: join(root, 'data'),
      rawRoot: join(root, 'data/raw'),
      ...changes,
    },
    now: () => new Date('2026-12-16T19:00:00.000Z'),
    timeZone: 'UTC',
  });
const received = () =>
  db
    .prepare('SELECT received_at FROM sync ORDER BY id')
    .all()
    .map((row) => row.received_at);
const imported = () => readdirSync(join(root, 'data/imported')).toSorted();

it('imports the oldest first, moves the files and leaves other files alone', () => {
  save('rocket-sync-a.json', payload('2026-12-15T10:00:00.000Z'));
  save('rocket-sync-b.json', payload('2026-12-14T10:00:00.000Z'));
  save('notes.json', '{}');
  const waiting = make();
  waiting.look();
  expect(received()).toEqual(['2026-12-14T10:00:00.000Z', '2026-12-15T10:00:00.000Z']);
  expect(imported()).toEqual(['rocket-sync-a.json', 'rocket-sync-b.json']);
  expect(readdirSync(downloads)).toEqual(['notes.json']);
  expect(waiting.problem()).toBeNull();
});

it('moves a duplicate without storing it, under a free name', () => {
  const waiting = make();
  for (let i = 0; i < 2; i += 1) {
    save('rocket-sync-a.json', payload('2026-12-15T10:00:00.000Z'));
    waiting.look();
  }
  expect(received()).toHaveLength(1);
  expect(imported()).toEqual(['rocket-sync-a.json', 'rocket-sync-a_2.json']);
});

it('leaves a half-written file and takes it at the next look', () => {
  const text = JSON.stringify(payload('2026-12-15T10:00:00.000Z'));
  save('rocket-sync-a.json', text.slice(0, 500));
  const waiting = make();
  waiting.look();
  expect(waiting.problem()).toBe(
    'rocket-sync-a.json was not imported: it is not a complete JSON file.',
  );
  save('rocket-sync-a.json', text);
  waiting.look();
  expect(waiting.problem()).toBeNull();
  expect(received()).toHaveLength(1);
});

it('leaves refused files where they are and still takes the good one', () => {
  save('rocket-sync-a.json', payload('2026-12-12T10:00:00.000Z', { collectorVersion: 0 }));
  save('rocket-sync-b.json', { some: 'thing' });
  save('rocket-sync-c.json', ' '.repeat(10 * 1024 * 1024 + 1));
  save('rocket-sync-d.json', payload('2026-12-15T10:00:00.000Z'));
  const waiting = make();
  waiting.look();
  expect(received()).toEqual(['2026-12-15T10:00:00.000Z']);
  expect(readdirSync(downloads).toSorted()).toEqual([
    'rocket-sync-a.json',
    'rocket-sync-b.json',
    'rocket-sync-c.json',
  ]);
  expect(waiting.problem()).toBe(
    `rocket-sync-c.json was not imported: it is larger than 10 MB. (2 more in ${downloads}.)`,
  );
});

it("refuses another player's file", () => {
  save('rocket-sync-a.json', payload('2026-12-15T10:00:00.000Z'));
  const waiting = make({ player: 'SomeoneElse' });
  waiting.look();
  expect(received()).toEqual([]);
  expect(waiting.problem()).toContain('This profile is not the configured player');
});

it('stores a file that cannot be moved once, and says so', () => {
  // A time in the future is not used, so the file is not recognised as a duplicate.
  save('rocket-sync-a.json', payload('2027-01-01T10:00:00.000Z'));
  mkdirSync(join(root, 'data'));
  writeFileSync(join(root, 'data/imported'), 'in the way');
  const waiting = make();
  waiting.look();
  waiting.look();
  expect(received()).toHaveLength(1);
  expect(waiting.problem()).toContain('was imported but could not be moved');
});

it('says when the folder may not be read, and is quiet when there is none', () => {
  chmodSync(downloads, 0o000);
  const refused = make();
  refused.look();
  expect(refused.problem()).toContain(`Rocket may not read ${downloads}`);
  const missing = make({ downloads: join(root, 'nowhere') });
  missing.look();
  expect(missing.problem()).toBeNull();
});

it('does nothing in demo mode or without a player', () => {
  save('rocket-sync-a.json', payload('2026-12-15T10:00:00.000Z'));
  make({ demo: true }).look();
  make({ player: null }).look();
  expect(received()).toEqual([]);
  expect(readdirSync(downloads)).toEqual(['rocket-sync-a.json']);
});
