// What the header and banner say, decided from the API status.

import type { Status } from '../core/api/types.ts';

export type Banner = { kind: 'error' | 'pending' | 'warning' | 'stale'; message: string };

export const PENDING_MESSAGE =
  'Tracker opened in your browser. Click the Rocket Sync bookmark there.';
export const STALE_MESSAGE = 'The last sync was more than 24 hours ago. Click Sync to refresh.';

/** "just now", "5 min ago", "3 h ago", "2 d ago"; "Never" without a sync. */
export function lastSyncedText(lastSync: Status['lastSync'], now: Date): string {
  if (!lastSync) return 'Never';
  const minutes = Math.max(
    0,
    Math.floor((now.getTime() - new Date(lastSync.receivedAt).getTime()) / 60_000),
  );
  if (minutes < 1) return 'just now';
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 48) return `${hours} h ago`;
  return `${Math.floor(hours / 24)} d ago`;
}

/**
 * The one banner to show, if any: a failure first, then pending, what is wrong (a file that was
 * not imported, a thin sync), stale. A file problem shows with pending too. None in demo mode.
 */
export function bannerFor(status: Status, error: string | null): Banner | null {
  if (status.demo) return null;
  if (error) return { kind: 'error', message: error };
  if (!status.configured) return null;
  const wrong = status.importProblem ? [status.importProblem] : [];
  if (status.pending) return { kind: 'pending', message: [PENDING_MESSAGE, ...wrong].join(' ') };
  if (status.warnings.length > 0)
    wrong.push(`The last sync looks incomplete. ${status.warnings.join(' ')}`);
  if (wrong.length > 0) return { kind: 'warning', message: wrong.join(' ') };
  if (status.stale && status.lastSync) return { kind: 'stale', message: STALE_MESSAGE };
  return null;
}

/** The `localStorage` key that holds the key of the dismissed banner. */
export const BANNER_DISMISSED_KEY = 'rocket.banner.dismissed';

/**
 * What a dismissal remembers: the banner's kind and text and the data revision it was shown
 * for. The same banner after a new sync, or a different one, has another key and shows again.
 */
export function bannerKey(banner: Banner, revision: number): string {
  return `${banner.kind}|${revision}|${banner.message}`;
}

/**
 * The automatic prompt: once per page session, when the last sync is
 * stale and none is pending. Never in demo mode, never without a configured player.
 */
export function shouldAutoSync(status: Status, alreadyPrompted: boolean): boolean {
  return !alreadyPrompted && !status.demo && status.configured && status.stale && !status.pending;
}

/** The setup panel is the page until the first sync has landed. */
export function showSetupByDefault(status: Status): boolean {
  return !status.demo && status.configured && status.lastSync === null;
}
