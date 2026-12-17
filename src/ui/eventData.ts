// What the event markers and the rank journey ribbon draw, as plain data for either chart mode.

import type { DailyPoint, RankEvent, RankEventKind } from '../core/analytics/types.ts';
import { badgeShape, type TierFamily } from './rankBadge.ts';
import { candleData, type CandleBar, type ChartMode } from './chartData.ts';

export type EventMark = {
  /** The chart time the mark sits at: the day on a line, the candle's first day on candles. */
  time: string;
  kind: RankEventKind;
  /** The rating the mark hangs from: the rating on a line, the candle's low or high on candles. */
  price: number;
};

/**
 * The marks to draw. On candles a mark sits on the candle that holds the day, hangs from its
 * low (rank up) or high (rank down, new high), and a kind appears once per candle.
 */
export function eventMarks(
  events: readonly RankEvent[],
  points: readonly DailyPoint[],
  mode: ChartMode,
): EventMark[] {
  if (mode === 'line') {
    const ratings = new Map(points.map((p) => [p.date, p.rating]));
    return events.flatMap((e) => {
      const price = ratings.get(e.date);
      return price === undefined ? [] : [{ time: e.date, kind: e.kind, price }];
    });
  }
  return candleEventMarks(events, candleData(points, mode).bars);
}

export function candleEventMarks(
  events: readonly RankEvent[],
  bars: readonly CandleBar[],
): EventMark[] {
  const seen = new Set<string>();
  const out: EventMark[] = [];
  for (const e of events) {
    const bar = bars.findLast((b) => b.time <= e.date);
    if (!bar || seen.has(`${bar.time}|${e.kind}`)) continue;
    seen.add(`${bar.time}|${e.kind}`);
    out.push({ time: bar.time, kind: e.kind, price: e.kind === 'up' ? bar.low : bar.high });
  }
  return out;
}

export type RibbonItem = { time: string; tierId: number | null };

/** One item per drawn bar: each day on a line, the tier at the last point of each candle. */
export function ribbonItems(points: readonly DailyPoint[], mode: ChartMode): RibbonItem[] {
  if (mode === 'line') return points.map((p) => ({ time: p.date, tierId: p.tierId }));
  const { bars } = candleData(points, mode);
  return bars.map((bar, i) => {
    const next = bars[i + 1];
    const last = points.findLast((p) => p.date >= bar.time && (!next || p.date < next.time));
    return { time: bar.time, tierId: last?.tierId ?? null };
  });
}

export type RibbonRun = { from: number; to: number; family: TierFamily };

/** Runs of items in the same tier family, as index ranges (inclusive). Items with no tier break a run. */
export function ribbonRuns(items: readonly RibbonItem[]): RibbonRun[] {
  const runs: RibbonRun[] = [];
  items.forEach(({ tierId }, i) => {
    if (tierId === null) return;
    const last = runs.at(-1);
    const family = badgeShape(tierId, null).family;
    if (last && last.family === family && last.to === i - 1) last.to = i;
    else runs.push({ from: i, to: i, family });
  });
  return runs;
}

/** Event names for a tooltip: the events whose day falls in `[from, to)`. */
export function eventNames(
  events: readonly RankEvent[],
  from: string,
  to: string | null,
): string[] {
  const names: Record<RankEventKind, string> = {
    up: 'Rank up',
    down: 'Rank down',
    high: 'New high',
  };
  const kinds = new Set(
    events.filter((e) => e.date >= from && (to === null || e.date < to)).map((e) => e.kind),
  );
  return (['up', 'down', 'high'] as const).filter((k) => kinds.has(k)).map((k) => names[k]);
}

/**
 * The events to draw. A rank up or down is kept only when the tier changed (Diamond III to
 * Champion I), not for a move between divisions of one tier; new highs are all kept. The events
 * themselves, with divisions, stay available for the tooltip and the day drawer.
 */
export function tierChangeEvents(
  events: readonly RankEvent[],
  points: readonly DailyPoint[],
): RankEvent[] {
  const index = new Map(points.map((p, i) => [p.date, i]));
  return events.filter((e) => {
    if (e.kind === 'high') return true;
    const at = index.get(e.date);
    const before = at === undefined ? undefined : points[at - 1];
    return before !== undefined && before.tierId !== e.tierId;
  });
}

/** Where a label of `width` starts so that it stays inside a plot of `plotWidth`, centred when it can be. */
export function labelLeft(x: number, width: number, plotWidth: number, pad = 4): number {
  return Math.max(pad, Math.min(x - width / 2, plotWidth - width - pad));
}

/** True when `x` is within `gap` pixels of any of `others`. */
export function nearAny(x: number, others: readonly number[], gap: number): boolean {
  return others.some((o) => Math.abs(o - x) < gap);
}

const MARK_SPACING = 16;
/** Half the room a season label and its arrow take, so a rank mark never sits under one. */
const SEASON_CLEARANCE = 44;

/** How far above (negative) or below the rating each mark reaches, and half its width, in pixels. */
export const MARK_SHAPE = {
  up: { top: 8, bottom: 17 },
  down: { top: -17, bottom: -8 },
  high: { top: -20, bottom: -8 },
  halfWidth: 5,
} as const;

export type PlacedMark = { kind: EventMark['kind']; x: number; y: number };

export type MarkView = {
  toX: (time: string) => number | null;
  toY: (price: number) => number | null;
  width: number;
  /** Where the season labels are; no mark is drawn close to one. */
  seasonXs: readonly number[];
};

/** The marks to draw: inside the plot, thinned where one kind crowds, clear of season labels. */
export function placeMarks(marks: readonly EventMark[], view: MarkView): PlacedMark[] {
  const placed: PlacedMark[] = [];
  const lastX: Partial<Record<EventMark['kind'], number>> = {};
  for (const { time, kind, price } of marks) {
    const x = view.toX(time);
    if (x === null || x < 0 || x > view.width) continue;
    if (x - (lastX[kind] ?? -Infinity) < MARK_SPACING) continue;
    if (nearAny(x, view.seasonXs, SEASON_CLEARANCE)) continue;
    const y = view.toY(price);
    if (y === null) continue;
    lastX[kind] = x;
    placed.push({ kind, x, y });
  }
  return placed;
}

const TEXT_HEIGHT = 13;
const TEXT_LIFT = 3;
const CLEAR = 3;

/**
 * Where the right end of a tier name goes, given the y of its floor line: the right edge of the
 * plot, or further left past every rank mark it would cross.
 */
export function labelRight(
  lineY: number,
  width: number,
  edge: number,
  marks: readonly PlacedMark[],
): number {
  const bottom = lineY - TEXT_LIFT;
  const top = bottom - TEXT_HEIGHT;
  const level = marks.filter(
    (m) => m.y + MARK_SHAPE[m.kind].top < bottom && m.y + MARK_SHAPE[m.kind].bottom > top,
  );
  const reach = MARK_SHAPE.halfWidth + CLEAR;
  let right = edge;
  // Rightmost first, so that moving past one mark can only run into marks still to be checked.
  for (const mark of level.toSorted((a, b) => b.x - a.x))
    if (mark.x - reach < right && mark.x + reach > right - width) right = mark.x - reach;
  return right;
}
