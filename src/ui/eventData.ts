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
