import { describe, expect, it } from 'vitest';
import type { Status } from '../core/api/types.ts';
import {
  PENDING_MESSAGE,
  STALE_MESSAGE,
  bannerFor,
  bannerKey,
  lastSyncedText,
  shouldAutoSync,
  showSetupByDefault,
} from './statusLogic.ts';

const base: Status = {
  demo: false,
  configured: true,
  player: 'DemoPlayer',
  lastSync: { receivedAt: '2026-12-10T10:00:00.000Z', via: 'bookmarklet' },
  revision: 1,
  stale: false,
  pending: false,
  warnings: [],
  importProblem: null,
};
const status = (changes: Partial<Status>): Status => ({ ...base, ...changes });

describe('bannerFor', () => {
  it('shows nothing for a fresh, idle status', () => {
    expect(bannerFor(base, null)).toBeNull();
  });

  it('says to click the bookmark while pending', () => {
    expect(bannerFor(status({ pending: true }), null)).toEqual({
      kind: 'pending',
      message: PENDING_MESSAGE,
    });
  });

  it('says the sync is stale', () => {
    expect(bannerFor(status({ stale: true }), null)).toEqual({
      kind: 'stale',
      message: STALE_MESSAGE,
    });
  });

  it('shows no stale banner before the first sync (the setup panel is the page)', () => {
    expect(bannerFor(status({ stale: true, lastSync: null }), null)).toBeNull();
  });

  it('puts an error before pending and stale', () => {
    expect(bannerFor(status({ pending: true, stale: true }), 'Bad file')).toEqual({
      kind: 'error',
      message: 'Bad file',
    });
  });

  it('says what is wrong with the last sync, after pending and before stale', () => {
    const warnings = ['No playlists came back.', 'The history request failed.'];
    expect(bannerFor(status({ warnings, stale: true }), null)).toEqual({
      kind: 'warning',
      message:
        'The last sync looks incomplete. No playlists came back. The history request failed.',
    });
    expect(bannerFor(status({ warnings, pending: true }), null)?.kind).toBe('pending');
    expect(bannerFor(status({ warnings, demo: true }), null)).toBeNull();
  });

  it('says why a saved file was not imported, with pending and before a thin sync', () => {
    const importProblem = 'a.json was not imported: too old.';
    expect(bannerFor(status({ importProblem, stale: true }), null)).toEqual({
      kind: 'warning',
      message: importProblem,
    });
    expect(bannerFor(status({ importProblem, pending: true }), null)).toEqual({
      kind: 'pending',
      message: `${PENDING_MESSAGE} ${importProblem}`,
    });
    expect(bannerFor(status({ importProblem, warnings: ['X.'] }), null)?.message).toBe(
      `${importProblem} The last sync looks incomplete. X.`,
    );
  });

  it('shows pending ahead of stale', () => {
    expect(bannerFor(status({ pending: true, stale: true }), null)?.kind).toBe('pending');
  });

  it('shows nothing in demo mode, whatever the status says', () => {
    expect(bannerFor(status({ demo: true, stale: true, pending: true }), 'x')).toBeNull();
  });

  it('shows nothing when not configured', () => {
    expect(bannerFor(status({ configured: false, player: null, stale: true }), null)).toBeNull();
  });
});

describe('shouldAutoSync', () => {
  it('prompts once when stale and idle', () => {
    expect(shouldAutoSync(status({ stale: true }), false)).toBe(true);
    expect(shouldAutoSync(status({ stale: true }), true)).toBe(false);
  });

  it('prompts when there has never been a sync', () => {
    expect(shouldAutoSync(status({ stale: true, lastSync: null }), false)).toBe(true);
  });

  it('does not prompt when fresh, pending, in demo mode or not configured', () => {
    expect(shouldAutoSync(base, false)).toBe(false);
    expect(shouldAutoSync(status({ stale: true, pending: true }), false)).toBe(false);
    expect(shouldAutoSync(status({ stale: true, demo: true }), false)).toBe(false);
    expect(shouldAutoSync(status({ stale: true, configured: false, player: null }), false)).toBe(
      false,
    );
  });
});

const at = (iso: string) => ({ receivedAt: iso, via: 'bookmarklet' as const });

describe('lastSyncedText', () => {
  const now = new Date('2026-12-16T12:00:00.000Z');

  it('reads like a clock', () => {
    expect(lastSyncedText(null, now)).toBe('Never');
    expect(lastSyncedText(at('2026-12-16T11:59:40.000Z'), now)).toBe('just now');
    expect(lastSyncedText(at('2026-12-16T11:15:00.000Z'), now)).toBe('45 min ago');
    expect(lastSyncedText(at('2026-12-16T09:00:00.000Z'), now)).toBe('3 h ago');
    expect(lastSyncedText(at('2026-12-13T12:00:00.000Z'), now)).toBe('3 d ago');
  });

  it('never goes negative when the clocks disagree', () => {
    expect(lastSyncedText(at('2026-12-16T12:05:00.000Z'), now)).toBe('just now');
  });
});

describe('showSetupByDefault', () => {
  it('is true only for a configured, non-demo app with no sync', () => {
    expect(showSetupByDefault(status({ lastSync: null }))).toBe(true);
    expect(showSetupByDefault(base)).toBe(false);
    expect(showSetupByDefault(status({ lastSync: null, demo: true }))).toBe(false);
    expect(showSetupByDefault(status({ lastSync: null, configured: false, player: null }))).toBe(
      false,
    );
  });
});

describe('bannerKey', () => {
  const warning = { kind: 'warning' as const, message: 'The last sync looks incomplete.' };

  it('is the same for the same banner and revision', () => {
    expect(bannerKey(warning, 4)).toBe(bannerKey({ ...warning }, 4));
  });

  it('changes with a new sync or a new message', () => {
    expect(bannerKey(warning, 5)).not.toBe(bannerKey(warning, 4));
    expect(bannerKey({ ...warning, message: 'Other.' }, 4)).not.toBe(bannerKey(warning, 4));
  });
});
