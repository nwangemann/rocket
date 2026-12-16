import { useMemo } from 'react';
import { records } from '../core/analytics/records.ts';
import type { DailyPoint } from '../core/analytics/types.ts';
import { recordItems } from './recordsLogic.ts';
import { Panel } from './theme/Panel.tsx';

type Props = {
  playlistName: string;
  points: readonly DailyPoint[];
  /** Move the chart to a day. */
  onGo: (date: string) => void;
};

/** Best and worst day, longest rise, deepest drawdown and highest rating; each moves the chart. */
export function RecordsPanel({ playlistName, points, onGo }: Props) {
  const items = useMemo(() => recordItems(records(points)), [points]);
  if (items.length === 0) return null;
  return (
    <Panel className="records-panel" aria-labelledby="records-title">
      <h2 id="records-title">Records</h2>
      <p className="records-note">
        The marks of {playlistName} over its whole history. Choose one to move the chart there.
      </p>
      <ul className="records">
        {items.map((item) => (
          <li key={item.id}>
            <button
              type="button"
              className={`record record-${item.tone}`}
              onClick={() => onGo(item.date)}
            >
              <span className="record-label">{item.label}</span>
              <span className="record-value">{item.value}</span>
              <span className="record-detail">{item.detail}</span>
            </button>
          </li>
        ))}
      </ul>
    </Panel>
  );
}
