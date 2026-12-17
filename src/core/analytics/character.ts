// The character sheet: the playstyle profile as six attributes on a 1 to 20 scale. Each is the
// last 30 days against the player's own long run: 10 is the usual rate, 20 is double or more.

import type { Playstyle, PlaystyleAxis } from './playstyle.ts';

export const ATTRIBUTE_MAX = 20;
/** The score of a rate equal to the long run. */
export const ATTRIBUTE_PAR = 10;

export type Attribute = {
  axis: PlaystyleAxis;
  /** 1 to 20. */
  score: number;
  /** Recent over long-run, 0 to 2. */
  ratio: number;
};

export type CharacterSheet = {
  /** One per axis with a long run, in the radar's order. */
  attributes: Attribute[];
  /** The two strongest attributes, the stronger first; null with fewer than two. */
  top: readonly [PlaystyleAxis, PlaystyleAxis] | null;
};

/** A ratio as a score: 1 at the lowest, 10 at the long run, 20 at double. */
export function attributeScore(ratio: number): number {
  return Math.min(ATTRIBUTE_MAX, Math.max(1, Math.round(ratio * ATTRIBUTE_PAR)));
}

/**
 * The sheet of a profile; null while the profile has too few days, or too few recent ones to
 * compare with the long run. Equal ratios keep the radar's order.
 */
export function characterSheet(profile: Playstyle): CharacterSheet | null {
  if (!profile.enough || !profile.compared) return null;
  const attributes = profile.radar.flatMap((a): Attribute[] =>
    a.ratio === null ? [] : [{ axis: a.axis, score: attributeScore(a.ratio), ratio: a.ratio }],
  );
  if (attributes.length === 0) return null;
  const [first, second] = attributes.toSorted((a, b) => b.ratio - a.ratio);
  return { attributes, top: first && second ? [first.axis, second.axis] : null };
}
