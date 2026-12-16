// The boost gauge: a 270 degree arc open at the bottom, as SVG path data.

export const GAUGE_SIZE = 200;
export const GAUGE_RADIUS = 86;
const START_DEGREES = 135;
const SWEEP_DEGREES = 270;

/** A path along the full gauge arc, clockwise from the bottom left; draw it with `pathLength="100"`. */
export function gaugePath(size: number = GAUGE_SIZE, radius: number = GAUGE_RADIUS): string {
  const centre = size / 2;
  const point = (degrees: number) => {
    const radians = (degrees * Math.PI) / 180;
    return `${(centre + radius * Math.cos(radians)).toFixed(2)} ${(centre + radius * Math.sin(radians)).toFixed(2)}`;
  };
  return `M${point(START_DEGREES)}A${radius} ${radius} 0 1 1 ${point(START_DEGREES + SWEEP_DEGREES)}`;
}

/** Whole percent for the label, never 100 before the next tier is reached. */
export function gaugePercent(progress: number): number {
  return progress >= 1 ? 100 : Math.min(99, Math.floor(progress * 100));
}
