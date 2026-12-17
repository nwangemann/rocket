import type { DailyPoint, RankEvent } from '../core/analytics/types.ts';
import { winRateText, type ChartMode, type WinRatePoint } from './chartData.ts';
import { snapPoint, tooltipFor, type Hover } from './crosshair.ts';
import { RankBadge } from './RankBadge.tsx';

type Props = {
  hover: Hover | null;
  points: readonly DailyPoint[];
  mode: ChartMode;
  events: readonly RankEvent[];
  /** The win rate line while the indicator shows it, for a line under the rank; else null. */
  winRates: readonly WinRatePoint[] | null;
};

const GAP = 18;
const TOOLTIP_HEIGHT = 128;

/**
 * The one tooltip of both charts: date, rating, change and rank for the day under the shared
 * crosshair. It sits beside the crosshair, on the side with more room. The charts are a
 * picture for assistive technology, so the tooltip is hidden from it.
 */
export function ChartTooltip({ hover, points, mode, events, winRates }: Props) {
  const info = hover ? tooltipFor(points, mode, hover.date, events) : null;
  if (!hover || !info) return null;
  const day = mode === 'line' ? snapPoint(points, hover.date) : null;
  const winRate = winRates && day ? winRateText(winRates, day.date) : null;
  const right = hover.x > hover.width / 2;
  const horizontal = right ? { right: hover.width - hover.x + GAP } : { left: hover.x + GAP };
  // Keep clear of the rating line: on the tooltip's side the line runs up or down away from the
  // point, so the tooltip goes into the empty side: below when the line climbs, above when it falls.
  const below = (right ? hover.trendLeft : hover.trendRight) >= 0;
  const top =
    hover.y === null || hover.height === 0
      ? 12
      : Math.min(
          Math.max(below ? hover.y + 16 : hover.y - TOOLTIP_HEIGHT - 16, 8),
          hover.height - TOOLTIP_HEIGHT - 8,
        );
  const style = { ...horizontal, top };
  return (
    <div className="chart-tooltip" style={style} aria-hidden="true">
      <div className="tooltip-title">{info.title}</div>
      <div className="tooltip-main">
        {info.tierId === null ? null : (
          <RankBadge tierId={info.tierId} divisionId={info.divisionId} size="sm" decorative />
        )}
        <div>
          <div className="tooltip-rating">{info.rating}</div>
          <div className={`tooltip-change tone-${info.tone}`}>
            {info.tone === 'up' ? '▲ ' : info.tone === 'down' ? '▼ ' : ''}
            {info.changeText}
            <span className="tooltip-note"> {info.changeNote}</span>
          </div>
        </div>
      </div>
      <div className="tooltip-rank">{info.rank}</div>
      {info.events.length > 0 ? (
        <div className="tooltip-events">{info.events.join(' · ')}</div>
      ) : null}
      {winRate ? <div className="tooltip-winrate">{winRate}</div> : null}
      {info.range ? (
        <div className="tooltip-range">
          High {info.range.high} · Low {info.range.low}
        </div>
      ) : null}
      <div className="tooltip-hint">Click for the day</div>
    </div>
  );
}
