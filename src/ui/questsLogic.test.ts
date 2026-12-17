import { describe, expect, it } from 'vitest';
import type { WeeklyQuests } from '../core/analytics/quests.ts';
import { questCount, questItems, weekText } from './questsLogic.ts';

const week: WeeklyQuests = {
  from: '2026-03-09',
  to: '2026-03-15',
  quests: [
    {
      kind: 'rank',
      playlistId: 13,
      tierId: 16,
      current: { tierId: 15, divisionId: 1 },
      done: false,
    },
    { kind: 'wins', playlistId: 11, target: 10, value: 12, done: true },
    { kind: 'rate', stat: 'shooting', baseline: 0.5, value: 0.456, done: false },
  ],
};

describe('questItems', () => {
  const [rank, wins, rate] = questItems(week);

  it('names the tier to reach and where the rank stands', () => {
    expect(rank).toMatchObject({
      title: 'Reach Champion I',
      how: 'In Ranked Standard 3v3',
      status: 'Now Diamond III, Division II',
      done: false,
    });
  });

  it('counts the wins towards the target', () => {
    expect(wins).toMatchObject({
      title: 'Win 10',
      how: 'In Ranked Doubles 2v2',
      status: '12 wins',
    });
  });

  it('gives the rate to beat and the rate so far', () => {
    expect(rate).toMatchObject({
      title: 'Beat your shooting %',
      how: 'Above 50%, your rate over the 30 days before',
      status: '46% so far',
    });
    const waiting = questItems({
      ...week,
      quests: [{ kind: 'rate', stat: 'saves', baseline: 1.5, value: null, done: false }],
    });
    expect(waiting[0]).toMatchObject({
      title: 'Beat your saves per match',
      how: 'Above 1.50, your rate over the 30 days before',
      status: 'No sync this week yet',
    });
  });

  it('heads the panel with the week and the count', () => {
    expect(weekText(week)).toBe('Week of 9 Mar 2026');
    expect(questCount(week)).toBe('1 of 3 done');
  });
});
