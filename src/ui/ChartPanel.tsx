import type { IChartApi } from 'lightweight-charts';
import { useEffect, useState } from 'react';
import type { DailyPoint } from '../core/analytics/types.ts';
import type { SeasonMarker } from '../core/api/types.ts';
import { DEFAULT_RANGE, MODES, RANGES, type ChartMode, type Range } from './chartData.ts';
import { DrawdownChart } from './DrawdownChart.tsx';
import { linkCharts } from './linkCharts.ts';
import { RatingChart } from './RatingChart.tsx';

type Props = {
  playlistName: string;
  points: readonly DailyPoint[];
  seasonMarkers: readonly SeasonMarker[];
};

export function ChartPanel({ playlistName, points, seasonMarkers }: Props) {
  const [range, setRange] = useState<Range>(DEFAULT_RANGE);
  const [mode, setMode] = useState<ChartMode>('line');
  const [showBands, setShowBands] = useState(false);
  const [main, setMain] = useState<IChartApi | null>(null);
  const [drawdown, setDrawdown] = useState<IChartApi | null>(null);
  const [showMa7, setShowMa7] = useState(false);
  const [showMa30, setShowMa30] = useState(false);
  const [showFloors, setShowFloors] = useState(true);

  useEffect(() => (main && drawdown ? linkCharts(main, drawdown) : undefined), [main, drawdown]);

  if (points.length < 2)
    return (
      <section className="panel" aria-label="Rating chart">
        <p>Not enough history yet.</p>
      </section>
    );

  return (
    <section className="panel chart-panel" aria-label="Rating chart">
      <div className="chart-controls">
        <div className="button-group" role="group" aria-label="Range">
          {RANGES.map((r) => (
            <button key={r} type="button" aria-pressed={r === range} onClick={() => setRange(r)}>
              {r}
            </button>
          ))}
        </div>
        <div className="button-group" role="radiogroup" aria-label="Chart type">
          {MODES.map((m) => (
            <label key={m.id} className={m.id === mode ? 'choice choice-on' : 'choice'}>
              <input
                type="radio"
                name="chart-mode"
                checked={m.id === mode}
                onChange={() => setMode(m.id)}
              />
              {m.label}
            </label>
          ))}
        </div>
        <div className="toggles" role="group" aria-label="Overlays">
          <label>
            <input
              type="checkbox"
              checked={showMa7}
              onChange={(e) => setShowMa7(e.target.checked)}
            />{' '}
            MA 7
          </label>
          <label>
            <input
              type="checkbox"
              checked={showMa30}
              onChange={(e) => setShowMa30(e.target.checked)}
            />{' '}
            MA 30
          </label>
          <label>
            <input
              type="checkbox"
              checked={showBands}
              onChange={(e) => setShowBands(e.target.checked)}
            />{' '}
            Bands
          </label>
          <label>
            <input
              type="checkbox"
              checked={showFloors}
              onChange={(e) => setShowFloors(e.target.checked)}
            />{' '}
            Tier floors
          </label>
        </div>
      </div>
      <RatingChart
        playlistName={playlistName}
        points={points}
        seasonMarkers={seasonMarkers}
        range={range}
        mode={mode}
        onChart={setMain}
        showBands={showBands}
        showMa7={showMa7}
        showMa30={showMa30}
        showFloors={showFloors}
      />
      <h3 className="chart-heading">Drawdown from peak</h3>
      <DrawdownChart points={points} range={range} onChart={setDrawdown} />
      <p className="chart-note">
        Moving averages count active days, not calendar days. Bands are 20 active days, two standard
        deviations. Tier floors are estimated from your own history.
      </p>
    </section>
  );
}
