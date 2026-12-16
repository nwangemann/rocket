import type { IChartApi } from 'lightweight-charts';
import { useEffect, useState } from 'react';
import type { DailyPoint } from '../core/analytics/types.ts';
import type { SeasonMarker } from '../core/api/types.ts';
import { DEFAULT_RANGE, MODES, RANGES, type ChartMode, type Range } from './chartData.ts';
import { DrawdownChart } from './DrawdownChart.tsx';
import { linkCharts } from './linkCharts.ts';
import { Choice } from './theme/Choice.tsx';
import { Button } from './theme/Button.tsx';
import { Panel } from './theme/Panel.tsx';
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
      <Panel aria-label="Rating chart">
        <p>Not enough history yet.</p>
      </Panel>
    );

  return (
    <Panel className="chart-panel" aria-label="Rating chart">
      <div className="chart-controls">
        <div className="button-group" role="group" aria-label="Range">
          {RANGES.map((r) => (
            <Button key={r} aria-pressed={r === range} onClick={() => setRange(r)}>
              {r}
            </Button>
          ))}
        </div>
        <div className="button-group" role="radiogroup" aria-label="Chart type">
          {MODES.map((m) => (
            <Choice
              key={m.id}
              type="radio"
              name="chart-mode"
              checked={m.id === mode}
              onChange={() => setMode(m.id)}
            >
              {m.label}
            </Choice>
          ))}
        </div>
        <div className="toggles" role="group" aria-label="Overlays">
          <Choice type="checkbox" checked={showMa7} onChange={setShowMa7}>
            MA 7
          </Choice>
          <Choice type="checkbox" checked={showMa30} onChange={setShowMa30}>
            MA 30
          </Choice>
          <Choice type="checkbox" checked={showBands} onChange={setShowBands}>
            Bands
          </Choice>
          <Choice type="checkbox" checked={showFloors} onChange={setShowFloors}>
            Tier floors
          </Choice>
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
    </Panel>
  );
}
