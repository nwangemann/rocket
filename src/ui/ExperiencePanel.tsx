import type { CSSProperties } from 'react';
import { levelOf, seasonProgress } from '../core/analytics/experience.ts';
import type { Overview } from '../core/api/types.ts';
import { seasonLabel } from '../core/tracker/constants.ts';
import { barPercent, levelLine, seasonBars } from './experienceLogic.ts';
import { Panel } from './theme/Panel.tsx';

type Props = {
  overview: Overview;
  /** The current season; null when no playlist has one. */
  season: number | null;
};

const fill = (percent: number) => ({ '--fill': `${percent}%` }) as CSSProperties;

/**
 * Experience, an optional panel: lifetime wins as a level, the game's season reward level, and
 * each playlist's matches this season towards the next 50.
 */
export function ExperiencePanel({ overview, season }: Props) {
  const wins = overview.lifetime?.wins ?? null;
  const reward = overview.lifetime?.rewardLevel ?? null;
  const level = wins === null ? null : levelOf(wins);
  const bars = seasonBars(seasonProgress(overview.playlists, season));

  return (
    <Panel className="experience-panel" aria-labelledby="experience-title">
      <div className="panel-head">
        <h2 id="experience-title">Experience</h2>
        {level ? <p className="character-class">Level {level.level}</p> : null}
      </div>
      {level && wins !== null ? (
        <>
          <span
            className="xp-bar xp-bar-level"
            aria-hidden="true"
            style={fill(barPercent(level.progress))}
          />
          <p className="xp-line">{levelLine(wins, level)}</p>
          <p className="records-note">
            Every lifetime win is a point of experience, and each level takes 10 more wins than the
            one before.
            {reward !== null ? ` Your season reward level in the game is ${reward}.` : ''}
          </p>
        </>
      ) : (
        <p className="playstyle-line">
          The level needs your lifetime wins, which no sync has brought yet.
        </p>
      )}
      {bars.length > 0 && season !== null ? (
        <>
          <h3 className="xp-heading">{seasonLabel(season)}: matches towards the next 50</h3>
          <ul className="xp-seasons">
            {bars.map((bar) => (
              <li key={bar.playlistId}>
                <span className="xp-name">{bar.name}</span>
                <span className="xp-text">{bar.text}</span>
                <span className="xp-bar" aria-hidden="true" style={fill(bar.percent)} />
              </li>
            ))}
          </ul>
        </>
      ) : null}
    </Panel>
  );
}
