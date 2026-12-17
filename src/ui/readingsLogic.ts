// The words of the reading panels: each reading is a label, a value and a line of detail.

import { dailyChanges } from '../core/analytics/dailyChanges.ts';
import {
  levels,
  rsi,
  RSI_HIGH,
  RSI_LOW,
  RSI_PERIOD,
  volatility,
  VOLATILITY_DAYS,
  type Level,
} from '../core/analytics/market.ts';
import {
  afterBigDays,
  BIG_CHANGE,
  SPLIT_DAYS_MIN,
  weekdaySplits,
  type Split,
  type WeekdaySplit,
} from '../core/analytics/splits.ts';
import type { RatingPoint } from '../core/analytics/types.ts';
import { signed } from './tilesLogic.ts';

export type Reading = {
  id: string;
  label: string;
  value: string;
  detail: string;
};

const days = (n: number) => `${n} day${n === 1 ? '' : 's'}`;

function momentum(value: number | null): Reading {
  const base = { id: 'momentum', label: 'Momentum' };
  if (value === null) return { ...base, value: '—', detail: `Needs ${RSI_PERIOD + 1} days played` };
  const state =
    value >= RSI_HIGH
      ? 'Stretched after a run up'
      : value <= RSI_LOW
        ? 'Stretched after a slide'
        : 'Neither stretched up nor down';
  return {
    ...base,
    value: String(Math.round(value)),
    detail: `${state}. Strength index of 0 to 100 over ${RSI_PERIOD} days played`,
  };
}

function swing(found: ReturnType<typeof volatility>): Reading {
  const base = { id: 'swing', label: 'Typical swing' };
  if (!found)
    return { ...base, value: '—', detail: `Needs 5 days played in the last ${VOLATILITY_DAYS}` };
  const ratio = found.longRun > 0 ? found.recent / found.longRun : 1;
  const state = ratio > 1.25 ? 'Wild' : ratio < 0.8 ? 'Calm' : 'As usual';
  return {
    ...base,
    value: `±${Math.round(found.recent)} a day`,
    detail: `${state}: ±${Math.round(found.longRun)} over the whole history`,
  };
}

function level(id: string, label: string, side: string, found: Level | null): Reading {
  if (!found) return { id, label, value: '—', detail: `No days spent ${side} the current rating` };
  return {
    id,
    label,
    value: `${found.from}–${found.to}`,
    detail: `${days(found.days)} spent there, the most ${side} the current rating`,
  };
}

/** Momentum, typical swing, support and resistance of a series as of its latest point. */
export function marketReadings(points: readonly RatingPoint[]): Reading[] {
  const last = points.at(-1);
  if (!last) return [];
  const changes = dailyChanges(points);
  const { support, resistance } = levels(points);
  return [
    momentum(rsi(changes.map((c) => c.change))),
    swing(volatility(changes, last.date)),
    level('support', 'Support', 'below', support),
    level('resistance', 'Resistance', 'above', resistance),
  ];
}

const WEEKDAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

/** `+6.3`, `−2` or `0`: one decimal, dropped when it is zero. */
const average = (value: number) => signed(Math.round(value * 10) / 10);

function weekday(id: string, label: string, found: WeekdaySplit | undefined): Reading {
  if (!found)
    return {
      id,
      label,
      value: '—',
      detail: `Needs ${SPLIT_DAYS_MIN} days played on each of two weekdays`,
    };
  const name = WEEKDAYS[found.weekday] ?? '';
  return {
    id,
    label,
    value: name,
    detail: `${average(found.average)} a day on average over ${found.days} ${name}s played`,
  };
}

function after(id: string, label: string, size: string, found: Split | null): Reading {
  if (!found)
    return {
      id,
      label,
      value: '—',
      detail: `Needs ${SPLIT_DAYS_MIN} days of ${size} with a day played after`,
    };
  return {
    id,
    label,
    value: average(found.average),
    detail: `The average of the next day played, after ${found.days} days of ${size}`,
  };
}

/** The best and worst weekday of a series, and the day after a big rise and a big fall. */
export function splitReadings(points: readonly RatingPoint[]): Reading[] {
  if (points.length === 0) return [];
  const changes = dailyChanges(points);
  const ranked = weekdaySplits(changes).toSorted((a, b) => b.average - a.average);
  const { afterRise, afterFall } = afterBigDays(changes);
  const two = ranked.length >= 2;
  return [
    weekday('best-weekday', 'Best weekday', two ? ranked[0] : undefined),
    weekday('worst-weekday', 'Worst weekday', two ? ranked.at(-1) : undefined),
    after('after-rise', `After a +${BIG_CHANGE} day`, `+${BIG_CHANGE} or more`, afterRise),
    after('after-fall', `After a −${BIG_CHANGE} day`, `−${BIG_CHANGE} or worse`, afterFall),
  ];
}
