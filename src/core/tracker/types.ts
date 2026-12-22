// Typed rows produced by the parsers. They match the database tables.

export type SnapshotRow = {
  playlistId: number;
  season: number | null;
  rating: number | null;
  tierId: number | null;
  divisionId: number | null;
  matchesPlayed: number | null;
  /** Signed: -3 is three losses in a row. */
  winStreak: number | null;
  percentile: number | null;
  seasonPeak: number | null;
  /** Points still to win for the next division; null when the profile gives none. */
  toNextDivision: number | null;
  /** Points that can be lost before the division below; null when the profile gives none. */
  toPreviousDivision: number | null;
};

export type LifetimeRow = {
  wins: number | null;
  goals: number | null;
  mvps: number | null;
  saves: number | null;
  assists: number | null;
  shots: number | null;
  score: number | null;
  rewardLevel: number | null;
  rewardWins: number | null;
};

export type AllTimePeakRow = {
  playlistId: number;
  rating: number | null;
  tierId: number | null;
  divisionId: number | null;
  season: number | null;
};

export type SeasonResultRow = {
  season: number;
  playlistId: number;
  rating: number | null;
  tierId: number | null;
  divisionId: number | null;
  matchesPlayed: number | null;
  seasonPeak: number | null;
};

export type HistoryPointRow = {
  playlistId: number;
  /** YYYY-MM-DD, the first ten characters of Tracker's `collectDate`. */
  date: string;
  rating: number;
  tierId: number | null;
  divisionId: number | null;
};

export type ParsedProfile = {
  /** `platformInfo.platformUserHandle`, or null when absent. */
  handle: string | null;
  playerId: number | null;
  currentSeason: number | null;
  snapshots: SnapshotRow[];
  lifetime: LifetimeRow | null;
  allTimePeaks: AllTimePeakRow[];
  /** The current season's playlist segments, as season results. */
  seasonResults: SeasonResultRow[];
};

/** One match from the `sessions` response. The season is not in the payload; ingest adds it. */
export type MatchResultRow = {
  playlistId: number;
  /** The playlist's season match count after this match. */
  seasonCount: number;
  result: 'win' | 'loss' | null;
  ratingAfter: number | null;
  /** ISO time the match was collected, or null. */
  playedAt: string | null;
};

export type ParsedSessions = {
  matches: MatchResultRow[];
  /** Matches left out: unknown playlist, no season count, or a repeated key. */
  skipped: number;
};

/** One tier and division of a playlist's population distribution, with its player count. */
export type DistributionRow = {
  tierId: number;
  /** 0-based, as `divisionId` elsewhere. */
  division: number;
  players: number;
};

export type ParsedDistribution = {
  /** In ladder order: by tier, then division. */
  rows: DistributionRow[];
  /** Entries left out: a tier, division or count that is not a whole number in range, or a repeat. */
  skipped: number;
};
