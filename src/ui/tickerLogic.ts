// What the ticker strip says, as plain data.

import type { DailyPoint } from '../core/analytics/types.ts';
import { playlistName } from '../core/tracker/constants.ts';
import { toneOf, type Tone } from './tilesLogic.ts';
import { TAB_LABELS } from './playlistLogic.ts';

export type TickerItem = {
  id: number;
  /** `3V3`, or the playlist's name for the others. */
  label: string;
  rating: number;
  /** Change since the previous point; null with only one point. */
  change: number | null;
  tone: Tone;
  /** The rating with thousands separators. */
  ratingText: string;
  /** `▲ 12`, `▼ 8`, `● 0`, or nothing. */
  changeText: string;
  /** Spoken form: "3v3, 1,021, up 12". */
  spoken: string;
};

const ARROWS: Record<Tone, string> = { up: '▲', down: '▼', neutral: '●' };

/** One item per playlist with a point, in the order given. */
export function tickerItems(
  series: readonly { id: number; points: readonly DailyPoint[] }[],
): TickerItem[] {
  return series.flatMap(({ id, points }) => {
    const last = points.at(-1);
    if (!last) return [];
    const before = points.at(-2);
    const change = before ? last.rating - before.rating : null;
    const tone = change === null ? 'neutral' : toneOf(change);
    const ratingText = last.rating.toLocaleString('en-US');
    const changeText = change === null ? '' : `${ARROWS[tone]} ${Math.abs(change)}`;
    const name = TAB_LABELS[id] ?? playlistName(id);
    const word =
      change === null
        ? ''
        : tone === 'up'
          ? `, up ${change}`
          : tone === 'down'
            ? `, down ${-change}`
            : ', no change';
    return [
      {
        id,
        label: (TAB_LABELS[id] ?? playlistName(id)).toUpperCase(),
        rating: last.rating,
        change,
        tone,
        ratingText,
        changeText,
        spoken: `${name}, ${ratingText}${word}`,
      },
    ];
  });
}

/** How many times the items are repeated to make one half of the scrolling track. */
export function repeatsFor(count: number, minimum = 8): number {
  return count === 0 ? 0 : Math.max(1, Math.ceil(minimum / count));
}
