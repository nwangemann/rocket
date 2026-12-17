import { useMemo, type CSSProperties } from 'react';
import { achievements } from '../core/analytics/achievements.ts';
import type { DailyPoint } from '../core/analytics/types.ts';
import type { LifetimeDay } from '../core/api/types.ts';
import { achievementCount, achievementItems, type AchievementItem } from './achievementsLogic.ts';
import { Panel } from './theme/Panel.tsx';

type Props = {
  playlistName: string;
  points: readonly DailyPoint[];
  lifetime: readonly LifetimeDay[];
  /** Move the chart to a day. */
  onGo: (date: string) => void;
};

function Mark({ item }: { item: AchievementItem }) {
  return (
    <>
      <span className="mark-badge" aria-hidden="true">
        {item.glyph}
      </span>
      <span className="mark-title">{item.title}</span>
      <span className="mark-how">{item.how}</span>
      <span className="mark-status">
        <span className="sr-only">{item.earned ? 'Earned: ' : 'Not earned: '}</span>
        {item.status}
      </span>
    </>
  );
}

/**
 * The achievements cabinet: tiers reached, feats of the selected playlist and lifetime counts.
 * An earned mark with a day in the series is a button that moves the chart there.
 */
export function AchievementsPanel({ playlistName, points, lifetime, onGo }: Props) {
  const items = useMemo(
    () => achievementItems(achievements(points, lifetime), playlistName),
    [points, lifetime, playlistName],
  );
  if (points.length === 0) return null;
  return (
    <Panel className="achievements-panel" aria-labelledby="achievements-title">
      <div className="panel-head">
        <h2 id="achievements-title">Achievements</h2>
        <p className="achievements-count">{achievementCount(items)}</p>
      </div>
      <p className="records-note">
        Marks earned once, with the day each was first earned. Choose a dated one to move the chart
        there.
      </p>
      <ul className="marks">
        {items.map((item) => {
          const style = item.token
            ? ({ '--mark': `var(--tier-${item.token})` } as CSSProperties)
            : undefined;
          const classes = `mark ${item.earned ? 'mark-earned' : 'mark-locked'}`;
          const date = item.date;
          return (
            <li key={item.id}>
              {date ? (
                <button type="button" className={classes} style={style} onClick={() => onGo(date)}>
                  <Mark item={item} />
                </button>
              ) : (
                <div className={classes} style={style}>
                  <Mark item={item} />
                </div>
              )}
            </li>
          );
        })}
      </ul>
    </Panel>
  );
}
