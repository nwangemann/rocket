// The season report card: a grade per playlist from the rating change, how near the season ended
// to its peak, and the matches played.

export type SeasonLine = {
  playlistId: number;
  rating: number;
  peak: number | null;
  matches: number | null;
  /** The final rating of the season before; null without one. */
  previous: number | null;
};

export type Grade = 'A' | 'B' | 'C' | 'D' | 'E';

export type ReportLine = SeasonLine & {
  /** Rating change on the season before; null without one. */
  change: number | null;
  /** 0 to 100. */
  score: number;
  grade: Grade;
};

const clamp = (value: number, low: number, high: number) => Math.min(high, Math.max(low, value));

/**
 * 50 to start; up to 30 either way for the change (a point for every 4 of rating); up to 10 for
 * matches (a point for every 20); 10 for ending within 10 of the peak, 5 within 30.
 */
export function seasonScore(line: SeasonLine): number {
  const change = line.previous === null ? 0 : clamp((line.rating - line.previous) / 4, -30, 30);
  const played = clamp((line.matches ?? 0) / 20, 0, 10);
  const off = line.peak === null ? null : line.peak - line.rating;
  const held = off === null ? 0 : off <= 10 ? 10 : off <= 30 ? 5 : 0;
  return Math.round(clamp(50 + change + played + held, 0, 100));
}

export function gradeOf(score: number): Grade {
  if (score >= 85) return 'A';
  if (score >= 70) return 'B';
  if (score >= 55) return 'C';
  if (score >= 40) return 'D';
  return 'E';
}

type Row = {
  season: number;
  playlistId: number;
  rating: number | null;
  matchesPlayed: number | null;
  seasonPeak: number | null;
};

/** The card of one season: a line per playlist with a rating and matches in it, in the order given. */
export function reportCard(rows: readonly Row[], season: number): ReportLine[] {
  return rows.flatMap((row) => {
    if (row.season !== season || row.rating === null || !row.matchesPlayed) return [];
    const before = rows.find((r) => r.season === season - 1 && r.playlistId === row.playlistId);
    const line: SeasonLine = {
      playlistId: row.playlistId,
      rating: row.rating,
      peak: row.seasonPeak,
      matches: row.matchesPlayed,
      previous: before?.rating ?? null,
    };
    const score = seasonScore(line);
    return [
      {
        ...line,
        change: line.previous === null ? null : line.rating - line.previous,
        score,
        grade: gradeOf(score),
      },
    ];
  });
}
