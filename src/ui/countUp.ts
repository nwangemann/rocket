// The count-up of big numbers, as plain maths (the hook that drives it is in `useCountUp.ts`).

const MINUS = '−';
const WHOLE = /^([+−-]?)(\d[\d,]*)$/;

export type Count = { sign: string; value: number; grouped: boolean };

/** Reads text such as `887`, `+17`, `−39` or `3,020`; null for anything else (`—`, `40.9%`). */
export function parseCount(text: string): Count | null {
  const match = WHOLE.exec(text);
  if (!match) return null;
  const digits = match[2] ?? '';
  return {
    sign: match[1] ?? '',
    value: Number(digits.replaceAll(',', '')),
    grouped: digits.includes(','),
  };
}

/** Ease-out cubic: fast first, slow last. */
export function ease(progress: number): number {
  const p = Math.min(1, Math.max(0, progress));
  return 1 - (1 - p) ** 3;
}

/** The text part-way through the count, keeping its sign and grouping. Progress 1 is the text itself. */
export function countText(text: string, progress: number): string {
  const count = parseCount(text);
  if (!count || progress >= 1) return text;
  const shown = Math.round(count.value * ease(progress));
  const digits = count.grouped ? shown.toLocaleString('en-US') : String(shown);
  const sign = shown === 0 ? '' : count.sign === '-' ? MINUS : count.sign;
  return `${sign}${digits}`;
}
