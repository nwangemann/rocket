import { describe, expect, it } from 'vitest';
import type { Achievement } from '../core/analytics/achievements.ts';
import { achievementCount, achievementItems } from './achievementsLogic.ts';

const marks: Achievement[] = [
  { id: 'tier-5', kind: 'tier', earned: true, date: '2026-03-12', progress: 1, family: 5 },
  { id: 'tier-6', kind: 'tier', earned: false, date: null, progress: null, family: 6 },
  { id: 'century', kind: 'feat', earned: false, date: null, progress: 0.996 },
  { id: 'comeback', kind: 'feat', earned: true, date: '2026-05-02', progress: 1 },
  {
    id: 'wins-1000',
    kind: 'lifetime',
    earned: true,
    date: null,
    progress: 1,
    stat: 'wins',
    target: 1000,
  },
  {
    id: 'mvps-500',
    kind: 'lifetime',
    earned: true,
    date: '2026-06-01',
    progress: 1,
    stat: 'mvps',
    target: 500,
  },
];

describe('achievementItems', () => {
  const items = achievementItems(marks, 'Ranked Doubles 2v2');
  const item = (id: string) => items.find((i) => i.id === id)!;

  it('names a tier mark by its family and colours it', () => {
    expect(item('tier-5')).toMatchObject({
      title: 'Diamond',
      how: 'Reach Diamond in Ranked Doubles 2v2',
      status: '12 Mar 2026',
      token: 'diamond',
      date: '2026-03-12',
    });
    expect(item('tier-6')).toMatchObject({ title: 'Champion', status: 'Not yet', earned: false });
  });

  it('never shows an unearned mark as complete', () => {
    expect(item('century').status).toBe('99% there');
  });

  it('gives a lifetime mark its count and no day on the chart', () => {
    expect(item('wins-1000')).toMatchObject({
      title: '1,000 wins',
      status: 'Before your first sync',
      date: null,
    });
    expect(item('mvps-500')).toMatchObject({ status: '1 Jun 2026', date: null });
  });

  it('counts what is earned', () => {
    expect(achievementCount(items)).toBe('4 of 6 earned');
  });
});
