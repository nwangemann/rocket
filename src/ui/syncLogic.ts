// The rows of the sync history in the setup panel, as text.

import type { SyncRecord, SyncVia } from '../core/api/types.ts';

export type SyncRow = {
  id: number;
  received: string;
  via: string;
  gap: string;
  /** More than a day since the sync before: a day may be missing. */
  gapMarked: boolean;
  playlists: string;
  history: string;
  seasons: string;
  notes: string;
  /** Something looks wrong with this sync. */
  warned: boolean;
};

const VIA: Record<SyncVia, string> = {
  bookmarklet: 'Bookmark',
  file: 'File',
  demo: 'Demo',
  rebuild: 'Rebuilt',
};
const NONE = '–';
const number = new Intl.NumberFormat('en-US');
const countText = (value: number | null) => (value === null ? NONE : number.format(value));

/** `2026-12-16 19:05` on the wall clock of a time zone (default: this machine's). */
export function timeText(iso: string, timeZone?: string): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    ...(timeZone ? { timeZone } : {}),
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(new Date(iso));
  const part = (type: string) => parts.find((p) => p.type === type)?.value ?? '';
  return `${part('year')}-${part('month')}-${part('day')} ${part('hour')}:${part('minute')}`;
}

function gapText(days: number | null): string {
  if (days === null) return NONE;
  if (days === 0) return 'same day';
  return days === 1 ? '1 day' : `${days} days`;
}

export function syncRows(syncs: readonly SyncRecord[], timeZone?: string): SyncRow[] {
  return syncs.map((sync) => ({
    id: sync.id,
    received: timeText(sync.receivedAt, timeZone),
    via: VIA[sync.via],
    gap: gapText(sync.gapDays),
    gapMarked: sync.gapDays !== null && sync.gapDays > 1,
    playlists:
      sync.rated === sync.playlists
        ? String(sync.playlists)
        : `${sync.playlists} (${sync.rated} rated)`,
    history: countText(sync.historyPoints),
    seasons: countText(sync.seasons),
    notes: sync.warnings.length > 0 ? sync.warnings.join(' ') : 'Complete',
    warned: sync.warnings.length > 0,
  }));
}
