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
  fan,
  FAN_MIN,
  HORIZON_DAYS,
  PACE_DAYS,
  pacePerWeek,
  peakOf,
  weeksTo,
} from '../core/analytics/pace.ts';
import { reportCard } from '../core/analytics/reportCard.ts';
import { changeSince, rivalry, RIVALRY_DAYS } from '../core/analytics/rivalry.ts';
import {
  afterBigDays,
  BIG_CHANGE,
  SPLIT_DAYS_MIN,
  weekdaySplits,
  type Split,
  type WeekdaySplit,
} from '../core/analytics/splits.ts';
import type { RatingPoint } from '../core/analytics/types.ts';
import { yearReview, type MonthChange } from '../core/analytics/yearReview.ts';
import { MAIN_PLAYLIST_IDS, playlistName, tierName } from '../core/tracker/constants.ts';
import { dayText } from './crosshair.ts';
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

/** The two playlists of the rivalry: 2v2 and 3v3. */
export const RIVALS = [11, 13] as const;

type Series = { playlistId: number; points: readonly RatingPoint[] };

/** `Ranked Doubles 2v2 ahead`, `Ranked Standard 3v3 ahead` or `Level`. */
function leader(gap: number): string {
  if (gap === 0) return 'Level';
  return `${playlistName(gap > 0 ? RIVALS[0] : RIVALS[1])} ahead`;
}

function carrying(series: readonly Series[], seasonStart: string | null): Reading {
  const base = { id: 'carrying', label: 'Carrying the season' };
  if (!seasonStart) return { ...base, value: '—', detail: 'Needs the day the season began' };
  let best: { id: number; change: number } | null = null;
  for (const id of MAIN_PLAYLIST_IDS) {
    const change = changeSince(series.find((s) => s.playlistId === id)?.points ?? [], seasonStart);
    if (change !== null && (!best || change > best.change)) best = { id, change };
  }
  if (!best) return { ...base, value: '—', detail: 'Needs a rating in a main playlist' };
  return {
    ...base,
    value: playlistName(best.id),
    detail: `${signed(best.change)} since the season began on ${dayText(seasonStart, false)}, the most of the main playlists`,
  };
}

/**
 * The gap between 2v2 and 3v3 (2v2 minus 3v3) now, 30 days before and at its widest, and the main
 * playlist that has gained the most since the season began. Nothing unless both have a point.
 */
export function rivalryReadings(series: readonly Series[], seasonStart: string | null): Reading[] {
  const [a, b] = RIVALS.map((id) => series.find((s) => s.playlistId === id)?.points ?? []);
  const found = rivalry(a ?? [], b ?? []);
  if (!found) return [];
  const { now, before, widest } = found;
  const moved = before === null ? 0 : Math.abs(now) - Math.abs(before);
  return [
    { id: 'gap', label: 'Gap now', value: String(Math.abs(now)), detail: leader(now) },
    before === null
      ? {
          id: 'before',
          label: `${RIVALRY_DAYS} days before`,
          value: '—',
          detail: `Needs both playlists ${RIVALRY_DAYS} days back`,
        }
      : {
          id: 'before',
          label: `${RIVALRY_DAYS} days before`,
          value: String(Math.abs(before)),
          detail: `${leader(before)}. The gap has ${
            moved > 0
              ? `widened by ${moved}`
              : moved < 0
                ? `narrowed by ${-moved}`
                : 'not changed in size'
          } since`,
        },
    {
      id: 'widest',
      label: 'Widest gap',
      value: String(Math.abs(widest.gap)),
      detail: `${leader(widest.gap)}, on ${dayText(widest.date, false)}`,
    },
    carrying(series, seasonStart),
  ];
}

const weeks = (n: number) => `${n} week${n === 1 ? '' : 's'}`;

/** The pace of a series, where its own past puts it four weeks on, and the weeks to its peak. */
export function paceReadings(points: readonly RatingPoint[]): Reading[] {
  const last = points.at(-1);
  const peak = peakOf(points);
  if (!last || !peak) return [];
  const pace = pacePerWeek(points);
  const range = fan(points);
  const horizon = HORIZON_DAYS / 7;
  const toPeak = weeksTo(last.rating, peak.rating, pace);
  const top = `${peak.rating}, reached on ${dayText(peak.date, false)}`;
  return [
    pace === null
      ? { id: 'pace', label: 'Pace', value: '—', detail: `Needs ${PACE_DAYS} days of history` }
      : {
          id: 'pace',
          label: 'Pace',
          value: `${signed(Math.round(pace))} a week`,
          detail: `${signed(Math.round((pace * PACE_DAYS) / 7))} over the last ${PACE_DAYS} days`,
        },
    range
      ? {
          id: 'projection',
          label: `In ${horizon} weeks`,
          value: `${Math.round(last.rating + range.low)}–${Math.round(last.rating + range.high)}`,
          detail: `Near ${Math.round(last.rating + range.middle)} most likely: the middle half of ${range.samples} past stretches of ${horizon} weeks`,
        }
      : {
          id: 'projection',
          label: `In ${horizon} weeks`,
          value: '—',
          detail: `Needs ${FAN_MIN} past stretches of ${horizon} weeks`,
        },
    last.rating >= peak.rating
      ? { id: 'peak', label: 'Back to the peak', value: 'At the peak', detail: top }
      : toPeak === null
        ? {
            id: 'peak',
            label: 'Back to the peak',
            value: '—',
            detail: pace === null ? `The peak is ${top}` : `Not at this pace. The peak is ${top}`,
          }
        : {
            id: 'peak',
            label: 'Back to the peak',
            value: `About ${weeks(toPeak)}`,
            detail: `At this pace. The peak is ${top}`,
          },
  ];
}

type SeasonRow = Parameters<typeof reportCard>[0][number];

/** Main playlists first, then the others by id. */
function order(id: number): number {
  const at = MAIN_PLAYLIST_IDS.indexOf(id);
  return at === -1 ? 100 + id : at;
}

/** The report card of a season: a grade for each playlist with matches in it, main playlists first. */
export function reportReadings(rows: readonly SeasonRow[], season: number | null): Reading[] {
  if (season === null) return [];
  return reportCard(rows, season)
    .toSorted((a, b) => order(a.playlistId) - order(b.playlistId))
    .map((line) => ({
      id: `p${line.playlistId}`,
      label: playlistName(line.playlistId),
      value: line.grade,
      detail: [
        line.change === null ? 'No season before' : `${signed(line.change)} on the season before`,
        ...(line.peak === null ? [] : [`peak ${line.peak}`]),
        `${line.matches ?? 0} match${line.matches === 1 ? '' : 'es'}`,
        `score ${line.score}`,
      ].join(' · '),
    }));
}

const MONTHS = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

function month(id: string, label: string, none: string, found: MonthChange | null): Reading {
  if (!found) return { id, label, value: '—', detail: none };
  const [year, number] = found.month.split('-').map(Number);
  return {
    id,
    label,
    value: `${MONTHS[(number ?? 1) - 1] ?? ''} ${year}`,
    detail: `${signed(found.change)} over ${days(found.days)} played`,
  };
}

/** The twelve months up to the latest point of a series, as readings. */
export function yearReadings(points: Parameters<typeof yearReview>[0]): Reading[] {
  const year = yearReview(points);
  if (!year) return [];
  const tiers = year.tiersReached;
  return [
    {
      id: 'change',
      label: 'Change',
      value: signed(year.change),
      detail: `${dayText(year.from, false)} to ${dayText(year.to, false)}`,
    },
    month('best-month', 'Best month', 'No month ended up', year.best),
    month('worst-month', 'Worst month', 'No month ended down', year.worst),
    year.longestRise
      ? {
          id: 'rise',
          label: 'Longest rise',
          value: days(year.longestRise.length),
          detail: `Played in a row and each up, ending ${dayText(year.longestRise.to, false)}`,
        }
      : { id: 'rise', label: 'Longest rise', value: '—', detail: 'No day ended up' },
    {
      id: 'tiers',
      label: 'Tiers reached',
      value: String(tiers.length),
      detail:
        tiers.length === 0
          ? 'No tier reached for the first time'
          : `For the first time: ${tiers.map((tier) => tierName(tier)).join(', ')}`,
    },
    {
      id: 'days',
      label: 'Days played',
      value: String(year.days),
      detail: 'Of the last 365',
    },
  ];
}
