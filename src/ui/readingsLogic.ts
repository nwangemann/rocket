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
import type { RatingPoint } from '../core/analytics/types.ts';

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
