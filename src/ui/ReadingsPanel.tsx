import { useMemo } from 'react';
import type { RatingPoint } from '../core/analytics/types.ts';
import { marketReadings, rivalryReadings, splitReadings, type Reading } from './readingsLogic.ts';
import { Panel } from './theme/Panel.tsx';

type Props = {
  /** The panel's id, as in its switch: `market`, `splits`, `rivalry`. */
  id: string;
  title: string;
  note: string;
  readings: readonly Reading[];
};

/** A panel of readings, each a label, a value and a line of detail. Nothing without a reading. */
export function ReadingsPanel({ id, title, note, readings }: Props) {
  if (readings.length === 0) return null;
  return (
    <Panel className={`readings-panel ${id}-panel`} aria-labelledby={`${id}-title`}>
      <div className="panel-head">
        <h2 id={`${id}-title`}>{title}</h2>
      </div>
      <p className="records-note">{note}</p>
      <dl className="readings">
        {readings.map((reading) => (
          <div key={reading.id} className="reading">
            <dt>{reading.label}</dt>
            <dd className="reading-value">{reading.value}</dd>
            <dd className="reading-detail">{reading.detail}</dd>
          </div>
        ))}
      </dl>
    </Panel>
  );
}

/** Market readings, an optional panel: momentum, typical swing, support and resistance. */
export function MarketPanel({
  playlistName,
  points,
}: {
  playlistName: string;
  points: readonly RatingPoint[];
}) {
  const readings = useMemo(() => marketReadings(points), [points]);
  return (
    <ReadingsPanel
      id="market"
      title="Market readings"
      note={`${playlistName} read the way a price chart is: how stretched the latest run is, how big a day's move tends to be, and the ratings where the most days were spent.`}
      readings={readings}
    />
  );
}

/** Splits, an optional panel: the best and worst weekday, and the day after a big day. */
export function SplitsPanel({
  playlistName,
  points,
}: {
  playlistName: string;
  points: readonly RatingPoint[];
}) {
  const readings = useMemo(() => splitReadings(points), [points]);
  return (
    <ReadingsPanel
      id="splits"
      title="Splits"
      note={`${playlistName} split the way a batting average is: the rating change of a day played by its weekday, and of the day played after a big day.`}
      readings={readings}
    />
  );
}

/** Rivalry, an optional panel: the gap between 2v2 and 3v3, and the playlist carrying the season. */
export function RivalryPanel({
  series,
  seasonStart,
}: {
  series: readonly { playlistId: number; points: readonly RatingPoint[] }[];
  /** The day the current season began; null when not known. */
  seasonStart: string | null;
}) {
  const readings = useMemo(() => rivalryReadings(series, seasonStart), [series, seasonStart]);
  return (
    <ReadingsPanel
      id="rivalry"
      title="Rivalry"
      note="2v2 against 3v3: how far apart the two ratings are, how that has moved, and which of the main playlists has gained the most this season."
      readings={readings}
    />
  );
}
