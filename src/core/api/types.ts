// Shapes the API answers with. Shared by the server and the UI.

import type { FormResult } from '../analytics/form.ts';
import type { CleanInterval } from '../analytics/playstyle.ts';
import type { Population } from '../analytics/population.ts';
import type { IntervalResult, Step } from '../analytics/results.ts';
import type { SessionReport } from '../analytics/sessionReport.ts';
import type { DailyPoint } from '../analytics/types.ts';
import type { SyncHealth } from '../sync/health.ts';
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
  /** What looks wrong with the latest sync, in words; empty when nothing does. */
  warnings: string[];
  /** Why a sync file in the downloads folder was not imported; null when none was left. */
  importProblem: string | null;
};

/** One stored sync and what it brought (`GET /api/syncs`, newest first). */
export type SyncRecord = SyncHealth & {
  id: number;
  receivedAt: string;
  localDate: string;
  via: SyncVia;
  /** Past-season responses stored; null when not known. */
  seasons: number | null;
  warnings: string[];
  /** Days from the previous sync's `localDate`; null for the first sync. */
  gapDays: number | null;
};

export type SyncPlan = { seasons: number[]; minCollectorVersion: number };

export type SeasonMarker = { season: number; date: string };

/** Wins and losses between a sync point and the sync point before it, by the later one's date. */
export type DayResult = IntervalResult & { date: string };

export type SeriesResponse = {
  playlistId: number;
  points: DailyPoint[];
  seasonMarkers: SeasonMarker[];
  /** One entry per sync point whose matches since the previous sync point are known. */
  results: DayResult[];
  /** The rating step per match used for estimates; null without any sync interval. */
  step: Step | null;
  /** The latest results up to the last match, oldest first; empty when that match is not stored. */
  form: FormResult[];
};

export type OverviewSnapshot = SnapshotRow & { localDate: string };

export type Overview = {
  playlists: OverviewSnapshot[];
  lifetime: (LifetimeRow & { localDate: string }) | null;
  allTimePeaks: AllTimePeakRow[];
  seasonResults: SeasonResultRow[];
};

/** The lifetime counts of one sync, for the day drawer (one row per sync). */
export type LifetimeDay = {
  localDate: string;
  wins: number | null;
  goals: number | null;
  mvps: number | null;
  saves: number | null;
  assists: number | null;
  shots: number | null;
  /** Matches all playlists counted since the previous row; null when not known. */
  matchesSince: number | null;
};

/** Everything the dashboard draws (`GET /api/dashboard`), in one answer. */
export type DashboardData = {
  overview: Overview;
  /** Oldest first. */
  lifetime: LifetimeDay[];
  /** The three main playlists, with or without points, then every other one with data, by id. */
  series: SeriesResponse[];
  /** The latest sync against the one before it; null before a second good sync. */
  report: SessionReport | null;
  /** Clean intervals for the playstyle profile, oldest first. */
  clean: CleanInterval[];
  /** The population curve of each ranked playlist with a distribution: 1v1, 2v2, 3v3. */
  populations: Population[];
};
