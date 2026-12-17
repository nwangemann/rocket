import { useMemo, type CSSProperties } from 'react';
import { ATTRIBUTE_MAX, characterSheet } from '../core/analytics/character.ts';
import { type CleanInterval, playstyle } from '../core/analytics/playstyle.ts';
import { characterNeeds, characterView } from './characterLogic.ts';
import { Panel } from './theme/Panel.tsx';

type Props = {
  clean: readonly CleanInterval[];
  /** The latest sync date: the recent window ends here. */
  asOf: string;
};

/**
 * The character sheet, an optional panel: the playstyle profile as six attributes from 1 to 20
 * and a class named after the two strongest.
 */
export function CharacterPanel({ clean, asOf }: Props) {
  const profile = useMemo(() => playstyle(clean, asOf), [clean, asOf]);
  const view = useMemo(() => {
    const sheet = characterSheet(profile);
    return sheet ? characterView(sheet) : null;
  }, [profile]);

  return (
    <Panel className="character-panel" aria-labelledby="character-title">
      <div className="panel-head">
        <h2 id="character-title">Character sheet</h2>
        {view?.className ? (
          <p className="character-class">
            <span className="sr-only">Class: </span>
            {view.className}
          </p>
        ) : null}
      </div>
      {view ? (
        <>
          <p className="records-note">
            Six attributes from 1 to {ATTRIBUTE_MAX}, each the last 30 days against your own long
            run: 10 is your usual rate, 20 is double. The class is named after the two strongest.
          </p>
          <ul className="attributes">
            {view.rows.map((row) => (
              <li key={row.axis} className="attribute">
                <span className="attribute-name">{row.name}</span>
                <span className="attribute-score">
                  {row.score}
                  <span className="sr-only"> of {ATTRIBUTE_MAX}</span>
                </span>
                <span
                  className="attribute-bar"
                  aria-hidden="true"
                  style={{ '--fill': `${row.percent}%` } as CSSProperties}
                />
                <span className="attribute-from">
                  {row.from}, {row.note}
                </span>
              </li>
            ))}
          </ul>
        </>
      ) : (
        <p className="playstyle-line">{characterNeeds(profile)}</p>
      )}
    </Panel>
  );
}
