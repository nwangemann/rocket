// What the character sheet says: attribute names, the class and each bar.

import { ATTRIBUTE_MAX, type CharacterSheet } from '../core/analytics/character.ts';
import {
  PLAYSTYLE_AXES,
  PLAYSTYLE_RECENT_MIN,
  RECENT_DAYS,
  type Playstyle,
  type PlaystyleAxis,
} from '../core/analytics/playstyle.ts';
import { needsLine, ratioText } from './playstyleLogic.ts';

/** Each attribute, the noun its class takes, and the rate it is read from. */
const ATTRIBUTES: Record<PlaystyleAxis, { name: string; noun: string; from: string }> = {
  goals: { name: 'Striker', noun: 'Striker', from: 'Goals per match' },
  assists: { name: 'Playmaker', noun: 'Playmaker', from: 'Assists per match' },
  saves: { name: 'Keeper', noun: 'Keeper', from: 'Saves per match' },
  shots: { name: 'Volume', noun: 'Shooter', from: 'Shots per match' },
  mvps: { name: 'Clutch', noun: 'Closer', from: 'MVPs per match' },
  shooting: { name: 'Accuracy', noun: 'Marksman', from: 'Shooting %' },
};

/** The six attribute names, in the radar's order. */
export const ATTRIBUTE_NAMES: readonly string[] = PLAYSTYLE_AXES.map(
  (axis) => ATTRIBUTES[axis].name,
);

export type AttributeRow = {
  axis: PlaystyleAxis;
  name: string;
  from: string;
  score: number;
  /** The bar's length, 5 to 100. */
  percent: number;
  /** `+30% on your long run`. */
  note: string;
};

export type CharacterView = {
  /** `Keeper-Striker`; null with fewer than two attributes. */
  className: string | null;
  rows: AttributeRow[];
};

/** The sheet as the panel shows it. */
export function characterView(sheet: CharacterSheet): CharacterView {
  return {
    className: sheet.top ? sheet.top.map((axis) => ATTRIBUTES[axis].noun).join('-') : null,
    rows: sheet.attributes.map((a) => ({
      axis: a.axis,
      name: ATTRIBUTES[a.axis].name,
      from: ATTRIBUTES[a.axis].from,
      score: a.score,
      percent: (a.score / ATTRIBUTE_MAX) * 100,
      note: `${ratioText(a.ratio)} on your long run`,
    })),
  };
}

/** The line shown instead of the sheet while there is too little to read it from. */
export function characterNeeds(profile: Playstyle): string {
  if (!profile.enough) return needsLine(profile.intervals);
  return `Needs ${PLAYSTYLE_RECENT_MIN} days in the last ${RECENT_DAYS} on which only one playlist was played (${profile.recent.intervals} so far).`;
}
