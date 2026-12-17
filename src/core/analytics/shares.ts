// Whole percentages that add up to 100, for share bars.

/**
 * Whole percentages of `weights` that add up to 100: each takes its floor, then the largest
 * remainders get the points left over (the earlier one on a tie). All zero gives all zero.
 */
export function wholeShares(weights: readonly number[]): number[] {
  const sum = weights.reduce((n, w) => n + w, 0);
  if (sum === 0) return weights.map(() => 0);
  const exact = weights.map((w) => (w * 100) / sum);
  const shares = exact.map(Math.floor);
  let left = 100 - shares.reduce((n, s) => n + s, 0);
  const order = exact
    .map((value, i) => ({ i, rest: value - Math.floor(value) }))
    .toSorted((a, b) => b.rest - a.rest || a.i - b.i);
  for (const { i } of order) {
    if (left === 0) break;
    shares[i] = (shares[i] ?? 0) + 1;
    left -= 1;
  }
  return shares;
}
