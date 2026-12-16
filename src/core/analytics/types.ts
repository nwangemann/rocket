// Shared types for the series maths (design sections 6 and 7).

export type DailyPoint = {
  /** YYYY-MM-DD. */
  date: string;
  rating: number;
  tierId: number | null;
  divisionId: number | null;
  /** Matches played that season at that sync; null for Tracker's own history points. */
  matches: number | null;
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

export type RankEventKind = 'up' | 'down' | 'high';

export type RankEvent = {
  date: string;
  kind: RankEventKind;
  tierId: number | null;
  divisionId: number | null;
};

export type DailyChange = { date: string; change: number; gapDays: number };
