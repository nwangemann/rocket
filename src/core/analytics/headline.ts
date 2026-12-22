import { drawdown } from './drawdown.ts';
import { periodDelta } from './periodDelta.ts';
import type { RatingPoint } from './types.ts';

const MOST = 3;
const STREAK_FROM = 3;

export type HeadlineInput = {
  points: readonly RatingPoint[];
  /** The whole percent towards the next tier that the gauge shows; null when unknown. */
  /** `estimated` is false when the floors come from the playlist's ladder. */
  progress: { percent: number; nextTier: string; estimated?: boolean } | null;
  /** The latest sync's run: positive wins, negative losses. */
  winStreak: number | null;
};

/**
 * What stands out about a series, as of its last point: at most three sentences, the first that
 * apply of a new highest rating, the 30-day change, the distance below the peak, the way to the
 * next tier and a streak of three or more. Fewer than two points: nothing.
 */
export function headline({ points, progress, winStreak }: HeadlineInput): string[] {
  const last = points.at(-1);
  const { summary } = drawdown(points);
  if (!last || !summary || points.length < 2) return [];

  const sentences: string[] = [];
  if (points.slice(0, -1).every((point) => point.rating < last.rating))
    sentences.push(`New highest rating: ${last.rating}.`);

  const change = periodDelta(points, 30, last.date);
  if (change && !change.partial && change.delta !== 0)
    sentences.push(`${change.delta > 0 ? 'Up' : 'Down'} ${Math.abs(change.delta)} in 30 days.`);

  if (summary.current < 0) {
    const days = summary.daysSincePeak;
    sentences.push(
      `${-summary.current} below your peak of ${summary.peakRating}, set ${days} ${days === 1 ? 'day' : 'days'} ago.`,
    );
  }

  if (progress)
    sentences.push(
      `${progress.percent}% of the way to ${progress.nextTier}${progress.estimated === false ? '' : ' (estimated)'}.`,
    );

  if (winStreak !== null && Math.abs(winStreak) >= STREAK_FROM)
    sentences.push(`${Math.abs(winStreak)} ${winStreak > 0 ? 'wins' : 'losses'} in a row.`);

  return sentences.slice(0, MOST);
}
