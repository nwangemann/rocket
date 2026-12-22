// Small drawing plug-ins for the main chart: a soft glow behind the rating line, tier names
// written on the floor lines inside the plot so the price axis keeps only its own ticks, rank
// marks, the tier ribbon, season marks and the time-at-rating histogram.

import type {
  IChartApiBase,
  IPrimitivePaneRenderer,
  ISeriesApi,
  ISeriesPrimitive,
  SeriesAttachedParameter,
  SeriesType,
  Time,
} from 'lightweight-charts';
import type { BandDays } from '../core/analytics/timeAtRating.ts';
import { CHART_COLORS, TIER_COLORS } from './chartTheme.ts';
import type { EventMark, RibbonItem } from './eventData.ts';
import { histogramBars } from './timeAtRatingLogic.ts';
import {
  labelLeft,
  labelRight,
  MARK_SHAPE,
  placeMarks,
  ribbonRuns,
  type PlacedMark,
} from './eventData.ts';

type Target = Parameters<IPrimitivePaneRenderer['draw']>[0];

type Attached = {
  chart: IChartApiBase<Time>;
  series: ISeriesApi<SeriesType, Time>;
  requestUpdate: () => void;
};

/** Shared plumbing: remembers the chart and series it is attached to. */
abstract class Plugin implements ISeriesPrimitive<Time> {
  protected attachedTo: Attached | null = null;

  attached(param: SeriesAttachedParameter<Time>): void {
    this.attachedTo = param;
  }

  detached(): void {
    this.attachedTo = null;
  }

  protected abstract paint(target: Target, attached: Attached): void;

  protected readonly order: 'bottom' | 'normal' = 'bottom';

  private readonly views = [
    {
      zOrder: () => this.order,
      renderer: () => ({
        draw: (target: Target) => {
          if (this.attachedTo) this.paint(target, this.attachedTo);
        },
      }),
    },
  ];

  paneViews() {
    return this.views;
  }
}

/** A blurred stroke of the line under the line itself. */
export class GlowLine extends Plugin {
  private readonly data: readonly { time: string; value: number }[];

  constructor(data: readonly { time: string; value: number }[]) {
    super();
    this.data = data;
  }

  protected paint(target: Target, { chart, series }: Attached): void {
    target.useMediaCoordinateSpace(({ context, mediaSize }) => {
      const scale = chart.timeScale();
      context.save();
      context.beginPath();
      const xs = this.data.map(({ time }) => scale.timeToCoordinate(time as Time) ?? -Infinity);
      // The nearest point on either side of the plot is included: it can be many days away.
      const from = Math.max(
        0,
        xs.findLastIndex((x) => x < 0),
      );
      const past = xs.findIndex((x) => x > mediaSize.width);
      let started = false;
      const to = past < 0 ? xs.length - 1 : past;
      for (let i = from; i <= to; i += 1) {
        const x = xs[i];
        const y = series.priceToCoordinate(this.data[i]?.value ?? 0);
        if (x === undefined || y === null || !Number.isFinite(x)) continue;
        if (started) context.lineTo(x, y);
        else context.moveTo(x, y);
        started = true;
      }
      context.lineJoin = 'round';
      context.strokeStyle = CHART_COLORS.glow;
      context.shadowColor = CHART_COLORS.glow;
      context.shadowBlur = 14;
      context.lineWidth = 2.5;
      context.stroke();
      context.restore();
    });
  }
}

export type FloorLabel = { price: number; text: string; color: string };

/** One season's floors, from `time` (null: from the left edge) to the next step. */
export type FloorStep = { time: string | null; labels: readonly FloorLabel[] };

const LABEL_HEIGHT = 13;

type Marks = { marks: readonly EventMark[]; avoid: readonly string[] };

/** Where the rank marks land in the chart as it is now, for drawing them and for keeping clear. */
function marksOnPlot({ marks, avoid }: Marks, { chart, series }: Attached, width: number) {
  const scale = chart.timeScale();
  return placeMarks(marks, {
    toX: (time) => scale.timeToCoordinate(time as Time),
    toY: (price) => series.priceToCoordinate(price),
    width,
    seasonXs: avoid.flatMap((t) => {
      const x = scale.timeToCoordinate(t as Time);
      return x === null ? [] : [x];
    }),
  });
}

/**
 * The tier floors, season by season: a dashed line per floor over the season it holds for, in
 * the tier colour, and the tier names of the season at the right edge as small text above their
 * lines, moved left where a rank mark is in the way.
 */
export class FloorLabels extends Plugin {
  protected override readonly order = 'normal';
  private readonly steps: readonly FloorStep[];
  private readonly clearOf: Marks;

  /** `clearOf` is what the event marks are given, or no marks when they are hidden. */
  constructor(steps: readonly FloorStep[], clearOf: Marks = { marks: [], avoid: [] }) {
    super();
    this.steps = steps;
    this.clearOf = clearOf;
  }

  protected paint(target: Target, attached: Attached): void {
    const { chart, series } = attached;
    target.useMediaCoordinateSpace(({ context, mediaSize }) => {
      const marks: PlacedMark[] = marksOnPlot(this.clearOf, attached, mediaSize.width);
      const scale = chart.timeScale();
      const starts = this.steps.map(({ time }) =>
        time === null ? 0 : scale.timeToCoordinate(time as Time),
      );
      // The season at the right edge names its floors.
      let labels: readonly FloorLabel[] = [];
      context.save();
      context.lineWidth = 1;
      context.setLineDash([2, 2]);
      this.steps.forEach((step, i) => {
        const start = starts[i];
        if (start === null || start === undefined) return;
        const from = Math.max(0, start);
        const to = Math.min(mediaSize.width, starts[i + 1] ?? mediaSize.width);
        if (to <= from) return;
        labels = step.labels;
        for (const { price, color } of step.labels) {
          const y = series.priceToCoordinate(price);
          if (y === null) continue;
          context.beginPath();
          context.moveTo(from, Math.round(y) + 0.5);
          context.lineTo(to, Math.round(y) + 0.5);
          context.strokeStyle = color;
          context.stroke();
        }
      });
      context.restore();
      context.save();
      context.font = '600 11px Inter, system-ui, sans-serif';
      context.textBaseline = 'bottom';
      context.textAlign = 'right';
      context.lineJoin = 'round';
      context.lineWidth = 3;
      // From the top down; a name that would land on the one above it is left out.
      const placed: { label: FloorLabel; y: number }[] = [];
      for (const label of labels) {
        const y = series.priceToCoordinate(label.price);
        if (y !== null) placed.push({ label, y });
      }
      placed.sort((a, b) => a.y - b.y);
      let lastY = -Infinity;
      for (const { label, y } of placed) {
        if (y < LABEL_HEIGHT || y > mediaSize.height || y - lastY < LABEL_HEIGHT) continue;
        lastY = y;
        const textWidth = context.measureText(label.text).width;
        const right = labelRight(y, textWidth, mediaSize.width - 8, marks);
        context.strokeStyle = CHART_COLORS.panel;
        context.strokeText(label.text, right, y - 3);
        context.fillStyle = label.color;
        context.fillText(label.text, right, y - 3);
      }
      context.restore();
    });
  }
}

const MARK_COLORS = {
  up: CHART_COLORS.up,
  down: CHART_COLORS.down,
  high: CHART_COLORS.marker,
} as const;

/** Rank-up and rank-down triangles and new-high diamonds, drawn beside the rating. */
export class EventMarks extends Plugin {
  protected override readonly order = 'normal';
  private readonly marks: Marks;

  /** `avoid` holds chart times of season labels; no mark is drawn close to one. */
  constructor(marks: readonly EventMark[], avoid: readonly string[] = []) {
    super();
    this.marks = { marks, avoid };
  }

  protected paint(target: Target, attached: Attached): void {
    target.useMediaCoordinateSpace(({ context, mediaSize }) => {
      context.save();
      context.lineWidth = 1.5;
      context.lineJoin = 'round';
      context.strokeStyle = CHART_COLORS.panel;
      const half = MARK_SHAPE.halfWidth;
      for (const { kind, x, y } of marksOnPlot(this.marks, attached, mediaSize.width)) {
        const top = y + MARK_SHAPE[kind].top;
        const bottom = y + MARK_SHAPE[kind].bottom;
        context.fillStyle = MARK_COLORS[kind];
        context.beginPath();
        if (kind === 'up') {
          // Below the rating, pointing up.
          context.moveTo(x, top);
          context.lineTo(x - half, bottom);
          context.lineTo(x + half, bottom);
        } else if (kind === 'down') {
          // Above the rating, pointing down.
          context.moveTo(x, bottom);
          context.lineTo(x - half, top);
          context.lineTo(x + half, top);
        } else {
          // A diamond above the rating.
          const middle = (top + bottom) / 2;
          context.moveTo(x, top);
          context.lineTo(x + half, middle);
          context.lineTo(x, bottom);
          context.lineTo(x - half, middle);
        }
        context.closePath();
        context.stroke();
        context.fill();
      }
      context.restore();
    });
  }
}

const RIBBON_HEIGHT = 6;
const RIBBON_MARGIN = 5;

/** A thin band along the bottom of the plot, coloured by tier family over time. */
export class JourneyRibbon extends Plugin {
  protected override readonly order = 'normal';
  private readonly items: readonly RibbonItem[];

  constructor(items: readonly RibbonItem[]) {
    super();
    this.items = items;
  }

  protected paint(target: Target, { chart }: Attached): void {
    target.useMediaCoordinateSpace(({ context, mediaSize }) => {
      const scale = chart.timeScale();
      const xs = this.items.map((item) => scale.timeToCoordinate(item.time as Time));
      const top = mediaSize.height - RIBBON_MARGIN - RIBBON_HEIGHT;
      context.save();
      for (const run of ribbonRuns(this.items)) {
        const first = xs[run.from];
        const last = xs[run.to];
        if (first == null || last == null) continue;
        const before = xs[run.from - 1];
        const after = xs[run.to + 1];
        // Each run reaches halfway to its neighbours; the ends reach a half step past the data.
        const left =
          before == null
            ? first - ((xs[run.from + 1] ?? first + 2) - first) / 2
            : (before + first) / 2;
        const right =
          after == null ? last + (last - (xs[run.to - 1] ?? last - 2)) / 2 : (last + after) / 2;
        const from = Math.max(0, left) + 0.75;
        const to = Math.min(mediaSize.width, right) - 0.75;
        if (to <= from) continue;
        context.fillStyle = TIER_COLORS[run.family];
        context.globalAlpha = 0.9;
        context.fillRect(from, top, to - from, RIBBON_HEIGHT);
      }
      context.restore();
    });
  }
}

export type SeasonMark = { time: string; text: string; price: number };

/** Season starts: a small arrow above the rating and the season name above it, kept inside the plot. */
export class SeasonMarks extends Plugin {
  protected override readonly order = 'normal';
  private readonly marks: readonly SeasonMark[];

  constructor(marks: readonly SeasonMark[]) {
    super();
    this.marks = marks;
  }

  protected paint(target: Target, { chart, series }: Attached): void {
    target.useMediaCoordinateSpace(({ context, mediaSize }) => {
      const scale = chart.timeScale();
      context.save();
      context.font = '600 11px Inter, system-ui, sans-serif';
      context.textBaseline = 'bottom';
      context.textAlign = 'left';
      context.lineJoin = 'round';
      context.lineWidth = 3;
      for (const { time, text, price } of this.marks) {
        const x = scale.timeToCoordinate(time as Time);
        const y = series.priceToCoordinate(price);
        if (x === null || y === null || x < 0 || x > mediaSize.width) continue;
        context.fillStyle = CHART_COLORS.marker;
        context.beginPath();
        context.moveTo(x, y - 6);
        context.lineTo(x - 5, y - 14);
        context.lineTo(x + 5, y - 14);
        context.closePath();
        context.fill();
        const left = labelLeft(x, context.measureText(text).width, mediaSize.width);
        context.strokeStyle = CHART_COLORS.panel;
        context.strokeText(text, left, y - 17);
        context.fillText(text, left, y - 17);
      }
      context.restore();
    });
  }
}

/**
 * Time at rating: one faint bar per 10-point band, growing left from the right edge of the plot,
 * its length the days spent in that band over the days shown. Set new bands with `show`.
 */
export class TimeHistogram extends Plugin {
  private bands: readonly BandDays[] = [];

  show(bands: readonly BandDays[]): void {
    this.bands = bands;
    this.attachedTo?.requestUpdate();
  }

  protected paint(target: Target, { series }: Attached): void {
    if (this.bands.length === 0) return;
    target.useMediaCoordinateSpace(({ context, mediaSize }) => {
      context.save();
      context.fillStyle = CHART_COLORS.timeAtRating;
      for (const bar of histogramBars(this.bands, mediaSize.width)) {
        const top = series.priceToCoordinate(bar.high);
        const bottom = series.priceToCoordinate(bar.low);
        if (top === null || bottom === null) continue;
        // A pixel apart, so neighbouring bands read as separate bars.
        const height = Math.max(1, bottom - top - 1);
        context.fillRect(mediaSize.width - bar.length, top, bar.length, height);
      }
      context.restore();
    });
  }
}
