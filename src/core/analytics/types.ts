// Shared types for the series maths.

export type DailyPoint = {
  /** YYYY-MM-DD. */
  date: string;
  rating: number;
  tierId: number | null;
  divisionId: number | null;
  /** Matches played that season at that sync; null for Tracker's own history points. */
  matches: number | null;
  /** Tracker's percentile at that sync, 0 to 100; null for Tracker's own history points. */
  percentile: number | null;
  source: 'tracker' | 'sync';
};

/** What most functions need from a point: its date and rating. */
export type RatingPoint = Pick<DailyPoint, 'date' | 'rating'>;

export type PeriodDelta = {
  delta: number;
  from: RatingPoint;
  to: RatingPoint;
  /** True when the series starts after the period would have: the first point stands in. */
  partial: boolean;
};

export type CandleUnit = 'week' | 'month';

export type Candle = {
  /** The bucket's first calendar day, YYYY-MM-DD. */
  time: string;
  open: number;
  high: number;
  low: number;
  close: number;
  /** Points in the bucket. */
  activeDays: number;
};

export type BollingerBand = { mean: number; upper: number; lower: number };

export type DrawdownPoint = {
  date: string;
  rating: number;
  /** Highest rating so far. */
  peak: number;
  /** rating - peak: zero or negative. */
  dd: number;
};

export type DrawdownSummary = {
  maxDrawdown: number;
  maxDrawdownDate: string;
  current: number;
  peakRating: number;
  /** First date the final peak was reached. */
  peakDate: string;
  /** Calendar days from peakDate to the last point. */
  daysSincePeak: number;
};

export type Drawdown = { points: DrawdownPoint[]; summary: DrawdownSummary | null };

export type TierFloor = { tierId: number; rating: number };

/** The first day of a season, YYYY-MM-DD. */
export type SeasonStart = { season: number; date: string };

/** One season's estimated floors, ascending by tier. `season` is null before the first known start. */
export type SeasonFloors = { season: number | null; from: string; floors: TierFloor[] };

/** Where the player stands now, with the points to the next division when the source gives them. */
export type Standing = {
  rating: number;
  tierId: number;
  divisionId: number | null;
  toNextDivision: number | null;
  toPreviousDivision: number | null;
};

export type RankEventKind = 'up' | 'down' | 'high';

export type RankEvent = {
  date: string;
  kind: RankEventKind;
  tierId: number | null;
  divisionId: number | null;
};

export type DailyMatches = { date: string; matches: number | null };

export type DailyChange = { date: string; change: number; gapDays: number };

export type Records = {
  /** The biggest rise between two points, or null when no point rose. */
  bestDay: DailyChange | null;
  /** The biggest fall between two points, or null when no point fell. */
  worstDay: DailyChange | null;
  /** The longest run of points that each rose from the one before: its length and first and last day. */
  longestRise: { length: number; from: string; to: string } | null;
  /** The deepest dip below a peak: how deep, the day of the low, and when the peak was won back. */
  deepestDrawdown: {
    depth: number;
    date: string;
    recoveredOn: string | null;
    /** Calendar days from the low to the recovery. */
    recoveryDays: number | null;
  } | null;
  /** The highest rating and the first day it was reached. */
  highest: { rating: number; date: string } | null;
};
