// What the weekly quests panel says about each quest.

import type { Quest, QuestRate, WeeklyQuests } from '../core/analytics/quests.ts';
import { RATE_DAYS } from '../core/analytics/quests.ts';
import { playlistName, tierName } from '../core/tracker/constants.ts';
import { dayText } from './crosshair.ts';
import { rankText } from './tilesLogic.ts';

const RATES: Record<QuestRate, string> = {
  shooting: 'shooting %',
  goals: 'goals per match',
  saves: 'saves per match',
  assists: 'assists per match',
};

export type QuestItem = {
  id: Quest['kind'];
  /** `Reach Champion I`, `Win 10`, `Beat your shooting %`. */
  title: string;
  /** Where, or against what: `In Ranked Doubles 2v2`. */
  how: string;
  /** Where it stands: `7 of 10`, `12 wins`, `Now Diamond III, Division II`. */
  status: string;
  done: boolean;
  /** One character drawn in the badge. */
  glyph: string;
};

/** A rate as text: shooting as a whole percentage, the others with two decimals. */
export function questRateText(stat: QuestRate, value: number): string {
  return stat === 'shooting' ? `${Math.round(value * 100)}%` : value.toFixed(2);
}

function item(quest: Quest): QuestItem {
  if (quest.kind === 'rank')
    return {
      id: 'rank',
      title: `Reach ${tierName(quest.tierId)}`,
      how: `In ${playlistName(quest.playlistId)}`,
      status: quest.done
        ? 'Reached this week'
        : `Now ${rankText(quest.current.tierId, quest.current.divisionId)}`,
      done: quest.done,
      glyph: '▲',
    };
  if (quest.kind === 'wins')
    return {
      id: 'wins',
      title: `Win ${quest.target}`,
      how: `In ${playlistName(quest.playlistId)}`,
      status: quest.done ? `${quest.value} wins` : `${quest.value} of ${quest.target}`,
      done: quest.done,
      glyph: 'W',
    };
  const now = quest.value === null ? null : questRateText(quest.stat, quest.value);
  return {
    id: 'rate',
    title: `Beat your ${RATES[quest.stat]}`,
    how: `Above ${questRateText(quest.stat, quest.baseline)}, your rate over the ${RATE_DAYS} days before`,
    status:
      now === null ? 'No sync this week yet' : quest.done ? `${now} this week` : `${now} so far`,
    done: quest.done,
    glyph: quest.stat === 'shooting' ? '%' : '↑',
  };
}

export function questItems(week: WeeklyQuests): QuestItem[] {
  return week.quests.map(item);
}

/** `Week of 9 Mar 2026`. */
export function weekText(week: WeeklyQuests): string {
  return `Week of ${dayText(week.from, false)}`;
}

/** `1 of 3 done`. */
export function questCount(week: WeeklyQuests): string {
  return `${week.quests.filter((quest) => quest.done).length} of ${week.quests.length} done`;
}
