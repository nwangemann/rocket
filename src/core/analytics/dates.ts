// Dates are YYYY-MM-DD strings, handled with UTC arithmetic only: no local Date parsing.

const DAY_MS = 86_400_000;

function toUtc(date: string): number {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date);
  if (!match) throw new RangeError(`Not a YYYY-MM-DD date: ${date}`);
  return Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
}

function fromUtc(ms: number): string {
  return new Date(ms).toISOString().slice(0, 10);
}

export function addDays(date: string, days: number): string {
  return fromUtc(toUtc(date) + days * DAY_MS);
}

/** Whole calendar days from `from` to `to` (negative when `to` is earlier). */
export function daysBetween(from: string, to: string): number {
  return Math.round((toUtc(to) - toUtc(from)) / DAY_MS);
}

/** The Monday on or before the date (ISO week start). */
export function isoWeekStart(date: string): string {
  const weekday = new Date(toUtc(date)).getUTCDay(); // 0 is Sunday
  return addDays(date, -((weekday + 6) % 7));
}

/** The first day of the date's calendar month. */
export function monthStart(date: string): string {
  toUtc(date);
  return `${date.slice(0, 7)}-01`;
}
