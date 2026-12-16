// Shapes the API answers with (design section 8). Shared by the server and the UI.

import type { DailyPoint } from '../analytics/types.ts';
import type {
  AllTimePeakRow,
  LifetimeRow,
  SeasonResultRow,
  SnapshotRow,
} from '../tracker/types.ts';

export type SyncVia = 'bookmarklet' | 'file' | 'demo' | 'rebuild';

export type Status = {
  demo: boolean;
  /** False when `ROCKET_PLAYER` is unset outside demo mode. */
  configured: boolean;
  player: string | null;
  lastSync: { receivedAt: string; via: SyncVia } | null;
  /** Changes with every stored sync, so the page knows to read its data again. */
  revision: number;
  /** No sync in the last 24 hours; also true when there has never been one. */
  stale: boolean;
  /** A sync was started in the last 5 minutes and nothing has arrived since. */
  pending: boolean;
};

export type SyncPlan = { seasons: number[]; minCollectorVersion: number };

export type SeasonMarker = { season: number; date: string };

export type SeriesResponse = {
  playlistId: number;
  points: DailyPoint[];
  seasonMarkers: SeasonMarker[];
};

export type OverviewSnapshot = SnapshotRow & { localDate: string };

export type Overview = {
  playlists: OverviewSnapshot[];
  lifetime: (LifetimeRow & { localDate: string }) | null;
  allTimePeaks: AllTimePeakRow[];
  seasonResults: SeasonResultRow[];
};

/** The lifetime counts of one sync, for the day drawer (`GET /api/lifetime`, one row per sync). */
export type LifetimeDay = {
  localDate: string;
  wins: number | null;
  goals: number | null;
  mvps: number | null;
  saves: number | null;
  assists: number | null;
  shots: number | null;
};
