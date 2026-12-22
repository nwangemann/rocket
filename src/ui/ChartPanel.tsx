import type { IChartApi } from 'lightweight-charts';
import { rankEvents } from '../core/analytics/rankEvents.ts';
import { timeAtRating } from '../core/analytics/timeAtRating.ts';
import { useCallback, useMemo, useEffect, useEffectEvent, useRef, useState } from 'react';
import type { DailyPoint, Standing } from '../core/analytics/types.ts';
import { ladderOf } from '../core/tracker/ladder.ts';
import type { DayResult, SeasonMarker } from '../core/api/types.ts';
import {
  DEFAULT_RANGE,
  INDICATORS,
  MODES,
  RANGES,
  type ChartMode,
  type Indicator,
  type Range,
  winRateLine,
} from './chartData.ts';
import { calendarAxis, datesToLogical, logicalToWindow, slotOf } from './calendarAxis.ts';
import { currentRange, showRange, watchRange } from './chartRange.ts';
import { ChartTooltip } from './ChartTooltip.tsx';
import type { Opener } from './dayLogic.ts';
import { snapPoint, trendBy, type Hover } from './crosshair.ts';
import { IndicatorChart } from './IndicatorChart.tsx';
import { linkCharts } from './linkCharts.ts';
import { CompareChart } from './CompareChart.tsx';
import { comparable, type CompareSeries } from './compareData.ts';
import { viewAround } from './recordsLogic.ts';
import { Navigator } from './Navigator.tsx';
import { Choice } from './theme/Choice.tsx';
import { Button } from './theme/Button.tsx';
import { Panel } from './theme/Panel.tsx';
import { RatingChart, type RatingChartHandle } from './RatingChart.tsx';
import { TierShare } from './TierShare.tsx';
import { pointsShown, shownDays, type ShownDays } from './timeAtRatingLogic.ts';

type Props = {
  playlistId: number;
  playlistName: string;
  points: readonly DailyPoint[];
  seasonMarkers: readonly SeasonMarker[];
  /** The latest rank and its points to the next division, for the current season's floors. */
  standing: Standing | null;
  /** Wins and losses per sync point, for the win rate. */
  results: readonly DayResult[];
  /** The main playlists, for compare mode. */
  compareSeries: readonly CompareSeries[];
  /** A request to move the view to a day; `n` makes a repeated request count. */
  goTo: { date: string; n: number } | null;
  /** The chart mode and compare mode live above, so they survive a change of playlist and the keys can set them. */
  mode: ChartMode;
  onMode: (mode: ChartMode) => void;
  compare: boolean;
  /** What the chart below shows; kept above so it survives a change of playlist. */
  indicator: Indicator;
  onIndicator: (indicator: Indicator) => void;
  /** The time-at-rating histogram and tier share; kept above so it survives a change of playlist. */
  showTime: boolean;
  onShowTime: (on: boolean) => void;
  onCompare: (on: boolean) => void;
  /** A click on the charts: the day to open, and the element to give focus back to. */
  onPickDay: (date: string, opener: Opener | null) => void;
};

export function ChartPanel({
  playlistId,
  playlistName,
  points,
  seasonMarkers,
  standing,
  results,
  compareSeries,
  goTo,
  mode,
  onMode,
  compare,
  onCompare,
  indicator,
  onIndicator,
  showTime,
  onShowTime,
  onPickDay,
}: Props) {
  const [range, setRange] = useState<Range | null>(DEFAULT_RANGE);
  const [showBands, setShowBands] = useState(false);
  const [main, setMain] = useState<IChartApi | null>(null);
  const [lower, setLower] = useState<IChartApi | null>(null);
  const [showMa7, setShowMa7] = useState(false);
  const [showMa30, setShowMa30] = useState(false);
  const [showFloors, setShowFloors] = useState(true);
  const [showEvents, setShowEvents] = useState(true);
  const events = useMemo(() => rankEvents(points), [points]);
  const winRates = useMemo(() => winRateLine(results), [results]);
  const [hover, setHover] = useState<Hover | null>(null);
  // The days the main chart shows, followed as it moves, for the time at rating.
  const [daysShown, setDaysShown] = useState<ShownDays | null>(null);
  const time = useMemo(() => timeAtRating(pointsShown(points, daysShown)), [points, daysShown]);
  const overlayed = useMemo(() => comparable(compareSeries), [compareSeries]);
  const canCompare = overlayed.length >= 2;
  const comparing = compare && canCompare;
  // The main chart has a slot for every day, week or month; the indicator chart always for every day.
  const first = points[0]?.date ?? '';
  const last = points.at(-1)?.date ?? '';
  const dayAxis = useMemo(() => (first ? calendarAxis(first, last, 'line') : null), [first, last]);
  const mainAxis = useMemo(() => {
    if (!first) return null;
    if (!comparing) return calendarAxis(first, last, mode);
    const starts = overlayed.map((s) => s.points[0]?.date ?? first);
    const ends = overlayed.map((s) => s.points.at(-1)?.date ?? last);
    const sorted = [first, last, ...starts, ...ends].toSorted();
    return calendarAxis(sorted[0] ?? first, sorted.at(-1) ?? last, 'line');
  }, [first, last, mode, comparing, overlayed]);
  // Both charts report the mouse; one day is shared and one tooltip shows it.
  const stack = useRef<HTMLDivElement>(null);
  const pick = useCallback(
    (date: string) => {
      const day = snapPoint(points, date);
      if (day) onPickDay(day.date, stack.current);
    },
    [points, onPickDay],
  );
  const mainHandle = useRef<RatingChartHandle>(null);
  const onHover = useCallback(
    (raw: Hover | null) => {
      const next = raw && {
        ...raw,
        ...mainHandle.current?.place(raw.date),
        trendRight: trendBy(points, raw.date, 8),
        trendLeft: trendBy(points, raw.date, -8),
      };
      setHover((prev) => {
        if (next === null) return prev === null ? prev : null;
        return prev && prev.date === next.date && prev.source === next.source && prev.x === next.x
          ? prev
          : next;
      });
    },
    [points],
  );

  // A record asks to move the chart: the view keeps its width and centres on the day.
  const moveTo = useEffectEvent((request: { date: string; n: number }) => {
    if (!main || !mainAxis) return undefined;
    const view = currentRange(main);
    const shown = view && logicalToWindow(mainAxis, view);
    const span = shown ? Math.round(shown.end - shown.start) : 90;
    const next = viewAround(first, last, request.date, span);
    showRange(main, datesToLogical(mainAxis, next.from, next.to));
    stack.current?.scrollIntoView({
      block: 'center',
      behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth',
    });
    // Let go of the range buttons and mark the day on both charts, once the view has moved.
    const frame = requestAnimationFrame(() => {
      setRange(null);
      const day = snapPoint(points, request.date);
      const x = day ? main.timeScale().timeToCoordinate(slotOf(day.date, mode)) : null;
      if (day && x !== null && !comparing)
        onHover({
          date: day.date,
          source: 'pin',
          x,
          width: stack.current?.clientWidth ?? 0,
          y: null,
          height: 0,
          trendRight: 0,
          trendLeft: 0,
        });
    });
    return frame;
  });
  useEffect(() => {
    if (!goTo) return;
    const frame = moveTo(goTo);
    return () => (frame === undefined ? undefined : cancelAnimationFrame(frame));
    // Only a new request moves the chart.
  }, [goTo]);

  useEffect(() => {
    if (!main || !mainAxis || comparing) return undefined;
    const read = () => {
      const view = currentRange(main);
      const next = view ? shownDays(mainAxis, view) : null;
      setDaysShown((prev) =>
        prev && next && prev.from === next.from && prev.to === next.to ? prev : next,
      );
    };
    read();
    return watchRange(main, read);
  }, [main, mainAxis, comparing]);

  useEffect(
    () =>
      main && lower && mainAxis && dayAxis && !comparing
        ? linkCharts({ chart: main, axis: mainAxis }, { chart: lower, axis: dayAxis })
        : undefined,
    [main, lower, comparing, mainAxis, dayAxis],
  );

  if (points.length < 2 || !mainAxis || !dayAxis)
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
        {comparing ? null : (
          <>
            <div className="button-group" role="radiogroup" aria-label="Chart type">
              {MODES.map((m) => (
                <Choice
                  key={m.id}
                  type="radio"
                  name="chart-mode"
                  checked={m.id === mode}
                  onChange={() => onMode(m.id)}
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
              <Choice type="checkbox" checked={showEvents} onChange={setShowEvents}>
                Events
              </Choice>
              <Choice type="checkbox" checked={showTime} onChange={onShowTime}>
                Time at rating
                {showTime && !time.enough ? (
                  <span className="choice-note"> · Needs 14 days</span>
                ) : null}
              </Choice>
            </div>
          </>
        )}
        {canCompare ? (
          <Choice type="checkbox" checked={compare} onChange={onCompare}>
            Compare
          </Choice>
        ) : null}
      </div>
      <div ref={stack} className="chart-stack" tabIndex={-1}>
        {comparing ? (
          <CompareChart
            series={overlayed}
            reference={points}
            range={range}
            axis={mainAxis}
            onChart={setMain}
          />
        ) : (
          <RatingChart
            playlistId={playlistId}
            playlistName={playlistName}
            points={points}
            seasonMarkers={seasonMarkers}
            standing={standing}
            range={range}
            mode={mode}
            axis={mainAxis}
            onChart={setMain}
            showBands={showBands}
            showMa7={showMa7}
            showMa30={showMa30}
            showFloors={showFloors}
            showEvents={showEvents}
            histogram={showTime && time.enough ? time.bands : null}
            events={events}
            handle={mainHandle}
            hover={hover}
            onHover={onHover}
            onPick={pick}
          />
        )}
        <Navigator chart={main} axis={mainAxis} points={points} onChange={() => setRange(null)} />
        {!comparing && showTime && time.enough ? <TierShare tiers={time.tiers} /> : null}
        {comparing ? null : (
          <>
            <div className="indicator-head">
              <h3 className="chart-heading">
                {INDICATORS.find((i) => i.id === indicator)?.heading}
              </h3>
              <div className="button-group" role="radiogroup" aria-label="Indicator">
                {INDICATORS.map((i) => (
                  <Choice
                    key={i.id}
                    type="radio"
                    name="indicator"
                    checked={i.id === indicator}
                    onChange={() => onIndicator(i.id)}
                  >
                    {i.label}
                  </Choice>
                ))}
              </div>
            </div>
            <IndicatorChart
              indicator={indicator}
              points={points}
              seasonMarkers={seasonMarkers}
              results={results}
              axis={dayAxis}
              onChart={setLower}
              hover={hover}
              onHover={onHover}
              onPick={pick}
            />
            <ChartTooltip
              hover={hover}
              points={points}
              mode={mode}
              events={events}
              winRates={indicator === 'winrate' ? winRates : null}
            />
          </>
        )}
      </div>
      {comparing ? (
        <p className="chart-note">
          Each line is the change in rating since the left edge of the view, so every line starts at
          zero. Move the view with the range buttons or the strip below the chart and the lines
          start again from the new edge.
        </p>
      ) : (
        <p className="chart-legend">
          {showEvents ? (
            <>
              <span className="legend-up">{'\u25B2'} Rank up</span>
              <span className="legend-down">{'\u25BC'} Rank down</span>
              <span className="legend-high">{'\u25C6'} New high</span>
            </>
          ) : null}
          <span>The band along the bottom shows your tier over time.</span>
        </p>
      )}
      {comparing ? null : (
        <p className="chart-note">
          Moving averages count active days, not calendar days, and stop where more than 14 days
          have no point. Bands are 20 active days, two standard deviations.{' '}
          {ladderOf(playlistId)
            ? 'Tier floors are the published rank cutoffs; a rank is kept for a while below its floor.'
            : 'Tier floors are estimated from your own history.'}{' '}
          Rank markers show changes of tier only; the tooltip and the day panel list moves between
          divisions as well.
        </p>
      )}
    </Panel>
  );
}
