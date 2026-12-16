// Small drawing plug-ins for the main chart: a soft glow behind the rating line, and tier
// names written on the floor lines inside the plot so the price axis keeps only its own ticks.

import type {
  IChartApiBase,
  IPrimitivePaneRenderer,
  ISeriesApi,
  ISeriesPrimitive,
  SeriesAttachedParameter,
  SeriesType,
  Time,
} from 'lightweight-charts';
import { CHART_COLORS } from './chartTheme.ts';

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
      let started = false;
      for (const { time, value } of this.data) {
        const x = scale.timeToCoordinate(time as Time);
        const y = series.priceToCoordinate(value);
        if (x === null || y === null || x < -20 || x > mediaSize.width + 20) continue;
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

const LABEL_HEIGHT = 13;

/** Tier names on their floor lines: small text above the line at the right edge, in the tier colour. */
export class FloorLabels extends Plugin {
  protected override readonly order = 'normal';
  private readonly labels: readonly FloorLabel[];

  constructor(labels: readonly FloorLabel[]) {
    super();
    this.labels = labels;
  }

  protected paint(target: Target, { series }: Attached): void {
    target.useMediaCoordinateSpace(({ context, mediaSize }) => {
      context.save();
      context.font = '600 11px Inter, system-ui, sans-serif';
      context.textBaseline = 'bottom';
      context.textAlign = 'right';
      context.lineJoin = 'round';
      context.lineWidth = 3;
      // From the top down; a name that would land on the one above it is left out.
      const placed: { label: FloorLabel; y: number }[] = [];
      for (const label of this.labels) {
        const y = series.priceToCoordinate(label.price);
        if (y !== null) placed.push({ label, y });
      }
      placed.sort((a, b) => a.y - b.y);
      let lastY = -Infinity;
      for (const { label, y } of placed) {
        if (y < LABEL_HEIGHT || y > mediaSize.height || y - lastY < LABEL_HEIGHT) continue;
        lastY = y;
        context.strokeStyle = CHART_COLORS.panel;
        context.strokeText(label.text, mediaSize.width - 8, y - 3);
        context.fillStyle = label.color;
        context.fillText(label.text, mediaSize.width - 8, y - 3);
      }
      context.restore();
    });
  }
}
