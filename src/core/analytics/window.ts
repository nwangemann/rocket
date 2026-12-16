export function assertWindow(n: number): void {
  if (!Number.isInteger(n) || n < 1)
    throw new RangeError(`Window must be a positive integer: ${n}`);
}
