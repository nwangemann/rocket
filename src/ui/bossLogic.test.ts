import { describe, expect, it } from 'vitest';
import type { Boss } from '../core/analytics/bossFights.ts';
import { bossCount, bossItems } from './bossLogic.ts';

const boss = (tierId: number, rest: Partial<Boss> = {}): Boss => ({
  tierId,
  attempts: 0,
  lastAttempt: null,
  fellOn: null,
  atGate: false,
  ...rest,
});

describe('bossItems', () => {
  const items = bossItems([
    boss(14, { fellOn: '2026-03-12' }),
    boss(15, { attempts: 2, lastAttempt: '2026-04-02', fellOn: '2026-05-01' }),
    boss(16, { attempts: 1, lastAttempt: '2026-06-09', atGate: true }),
  ]);

  it('lists the boss that stands first, then the fallen ones from the highest', () => {
    expect(items.map((item) => item.title)).toEqual(['Champion I', 'Diamond III', 'Diamond II']);
    expect(bossCount(items)).toBe('2 of 3 beaten');
  });

  it('says when each fell and after how many attempts', () => {
    expect(items[2]).toMatchObject({
      beaten: true,
      status: 'Fell on 12 Mar 2026',
      attempts: 'First try',
      date: '2026-03-12',
    });
    expect(items[1]).toMatchObject({ attempts: 'After 2 failed attempts', date: '2026-05-01' });
  });

  it('gives the standing boss its attempts and the day of the last one', () => {
    expect(items[0]).toMatchObject({
      beaten: false,
      status: 'At the gate now',
      attempts: '1 failed attempt, the last on 9 Jun 2026',
      date: '2026-06-09',
    });
    expect(bossItems([boss(16)])[0]).toMatchObject({
      status: 'Still standing',
      attempts: 'No failed attempt yet',
      date: null,
    });
  });
});
