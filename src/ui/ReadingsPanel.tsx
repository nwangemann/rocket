import { useMemo } from 'react';
import type { RatingPoint } from '../core/analytics/types.ts';
import { seasonLabel } from '../core/tracker/constants.ts';
import {
  marketReadings,
  paceReadings,
  reportReadings,
  rivalryReadings,
  splitReadings,
  yearReadings,
  type Reading,
} from './readingsLogic.ts';
import { Panel } from './theme/Panel.tsx';

type Props = {
  /** The panel's id, as in its switch: `market`, `splits`, `rivalry`, `pace`, `report`, `year`. */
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

/** Pace, an optional panel: the rating change a week, a range four weeks on and the way to the peak. */
export function PacePanel({
  playlistName,
  points,
}: {
  playlistName: string;
  points: readonly RatingPoint[];
}) {
  const readings = useMemo(() => paceReadings(points), [points]);
  return (
    <ReadingsPanel
      id="pace"
      title="Pace and projection"
      note={`Where ${playlistName} is heading if the past is a guide: the pace of the last 30 days, and the range your own past four-week stretches would give from here. A projection, not a promise.`}
      readings={readings}
    />
  );
}

/** The season report card, an optional panel: a grade for each playlist played this season. */
export function ReportCardPanel({
  rows,
  season,
}: {
  rows: Parameters<typeof reportReadings>[0];
  /** The current season; null when not known. */
  season: number | null;
}) {
  const readings = useMemo(() => reportReadings(rows, season), [rows, season]);
  return (
    <ReadingsPanel
      id="report"
      title="Season report card"
      note={`${season === null ? 'The season' : seasonLabel(season)} so far, graded from a score out of 100: 50 to start, a point for every 4 of rating gained or lost on the season before (30 at most either way), a point for every 20 matches (10 at most), and 10 for standing within 10 of the season's peak or 5 within 30. A is 85 or more, B 70, C 55, D 40.`}
      readings={readings}
    />
  );
}

/** Year in review, an optional panel: the twelve months up to the latest point. */
export function YearPanel({
  playlistName,
  points,
}: {
  playlistName: string;
  points: Parameters<typeof yearReadings>[0];
}) {
  const readings = useMemo(() => yearReadings(points), [points]);
  return (
    <ReadingsPanel
      id="year"
      title="Year in review"
      note={`The last twelve months of ${playlistName}: where the rating went, the months that stood out, and the tiers reached for the first time.`}
      readings={readings}
    />
  );
}
