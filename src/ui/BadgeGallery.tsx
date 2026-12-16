import { TIER_NAMES } from '../core/tracker/constants.ts';
import { RankBadge } from './RankBadge.tsx';
import { badgeShape } from './rankBadge.ts';
import { Panel } from './theme/Panel.tsx';

/** `/?gallery=badges`: every tier and division, for looking at the artwork. */
export function BadgeGallery() {
  return (
    <main>
      <h1>Rank badges</h1>
      <p className="gallery-note">
        Every tier at medium size with divisions I to IV, then small and large.
      </p>
      <div className="gallery">
        {TIER_NAMES.map((name, tierId) => (
          <Panel key={name} as="div" className="gallery-row">
            <h2 className="gallery-name">{name}</h2>
            <div className="gallery-badges">
              {(badgeShape(tierId, 0).pips ? [0, 1, 2, 3] : [0]).map((division) => (
                <RankBadge key={division} tierId={tierId} divisionId={division} />
              ))}
              <RankBadge tierId={tierId} divisionId={1} size="sm" />
              <RankBadge tierId={tierId} divisionId={1} size="lg" />
            </div>
          </Panel>
        ))}
      </div>
    </main>
  );
}
