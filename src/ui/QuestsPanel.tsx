import { useMemo } from 'react';
import { addDays } from '../core/analytics/dates.ts';
import { weeklyQuests } from '../core/analytics/quests.ts';
import type { LifetimeDay, SeriesResponse } from '../core/api/types.ts';
import { questCount, questItems, weekText } from './questsLogic.ts';
import { Panel } from './theme/Panel.tsx';

type Props = {
  series: readonly SeriesResponse[];
  lifetime: readonly LifetimeDay[];
  /** The latest sync date: the quests are those of its week. */
  asOf: string;
};

/**
 * Weekly quests, an optional panel: up to three goals for the week of the latest sync, set from
 * the weeks before it, and how the week before went.
 */
export function QuestsPanel({ series, lifetime, asOf }: Props) {
  const week = useMemo(() => weeklyQuests(series, lifetime, asOf), [series, lifetime, asOf]);
  const last = useMemo(
    () => weeklyQuests(series, lifetime, addDays(week.from, -1)),
    [series, lifetime, week.from],
  );
  const items = questItems(week);

  return (
    <Panel className="quests-panel" aria-labelledby="quests-title">
      <div className="panel-head">
        <h2 id="quests-title">Weekly quests</h2>
        {items.length > 0 ? <p className="achievements-count">{questCount(week)}</p> : null}
      </div>
      {items.length > 0 ? (
        <>
          <p className="records-note">
            {weekText(week)}, Monday to Sunday. Each quest is set from what you did in the weeks
            before and judged at every sync.
          </p>
          <ul className="marks">
            {items.map((item) => (
              <li key={item.id}>
                <div className={`mark ${item.done ? 'mark-earned' : 'mark-locked'}`}>
                  <span className="mark-badge" aria-hidden="true">
                    {item.done ? '✓' : item.glyph}
                  </span>
                  <span className="mark-title">{item.title}</span>
                  <span className="mark-how">{item.how}</span>
                  <span className="mark-status">
                    <span className="sr-only">{item.done ? 'Done: ' : 'Open: '}</span>
                    {item.status}
                  </span>
                </div>
              </li>
            ))}
          </ul>
          {last.quests.length > 0 ? (
            <p className="quests-last">The week before: {questCount(last)}.</p>
          ) : null}
        </>
      ) : (
        <p className="playstyle-line">Quests need a sync from before this week to be set from.</p>
      )}
    </Panel>
  );
}
