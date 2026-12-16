// What the records panel says, and where each record moves the chart.

import type { Records } from '../core/analytics/types.ts';
import { addDays, daysBetween } from '../core/analytics/dates.ts';
import { dayText } from './crosshair.ts';
import { signed } from './tilesLogic.ts';

export type RecordItem = {
  id: 'best' | 'worst' | 'rise' | 'drawdown' | 'high';
  label: string;
  value: string;
  detail: string;
  /** The day the chart moves to. */
  date: string;
  tone: 'up' | 'down' | 'boost';
};

function plural(n: number, word: string): string {
  return `${n} ${word}${n === 1 ? '' : 's'}`;
}

/** The records that exist, in display order. */
export function recordItems(records: Records): RecordItem[] {
  const items: RecordItem[] = [];
  const { bestDay, worstDay, longestRise, deepestDrawdown, highest } = records;
  if (bestDay)
    items.push({
      id: 'best',
      label: 'Best day',
      value: signed(bestDay.change),
      detail: dayText(bestDay.date, false),
      date: bestDay.date,
      tone: 'up',
    });
  if (worstDay)
    items.push({
      id: 'worst',
      label: 'Worst day',
      value: signed(worstDay.change),
      detail: dayText(worstDay.date, false),
      date: worstDay.date,
      tone: 'down',
    });
  if (longestRise)
    items.push({
      id: 'rise',
      label: 'Longest rise',
      value: plural(longestRise.length, 'point'),
      detail:
        longestRise.from === longestRise.to
          ? dayText(longestRise.from, false)
          : `${dayText(longestRise.from, false)} to ${dayText(longestRise.to, false)}`,
      date: addDays(
        longestRise.from,
        Math.floor(daysBetween(longestRise.from, longestRise.to) / 2),
      ),
      tone: 'up',
    });
  if (deepestDrawdown)
    items.push({
      id: 'drawdown',
      label: 'Deepest drawdown',
      value: signed(deepestDrawdown.depth),
      detail: deepestDrawdown.recoveredOn
        ? `Low on ${dayText(deepestDrawdown.date, false)}, back at the peak after ${plural(deepestDrawdown.recoveryDays ?? 0, 'day')}`
        : `Low on ${dayText(deepestDrawdown.date, false)}, not back at the peak yet`,
      date: deepestDrawdown.date,
      tone: 'down',
    });
  if (highest)
    items.push({
      id: 'high',
      label: 'Highest rating',
      value: String(highest.rating),
      detail: dayText(highest.date, false),
      date: highest.date,
      tone: 'boost',
    });
  return items;
}

/**
 * A view of `span` days around `date`, kept inside the series. The span never exceeds the whole
 * series, and never goes below `minimum` days so a short view still shows context.
 */
export function viewAround(
  first: string,
  last: string,
  date: string,
  span: number,
  minimum = 30,
): { from: string; to: string } {
  const total = daysBetween(first, last);
  const days = Math.min(total, Math.max(span, minimum));
  let from = addDays(date, -Math.floor(days / 2));
  if (from < first) from = first;
  if (addDays(from, days) > last) from = addDays(last, -days);
  if (from < first) from = first;
  return { from, to: addDays(from, days) };
}
