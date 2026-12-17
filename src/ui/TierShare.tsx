import type { TierShare as Share } from '../core/analytics/timeAtRating.ts';
import { PRICE_SCALE_WIDTH, tierColor } from './chartTheme.ts';
import { tierShareRows, tierShareText } from './timeAtRatingLogic.ts';

/** A thin stacked bar of the days shown per tier, lined up with the plot, with the shares as text. */
export function TierShare({ tiers }: { tiers: readonly Share[] }) {
  const rows = tierShareRows(tiers);
  if (rows.length === 0) return null;
  return (
    <div className="tier-share" style={{ marginRight: PRICE_SCALE_WIDTH }}>
      <div className="tier-share-bar" aria-hidden="true">
        {rows.map((row) => (
          <span
            key={row.tierId}
            style={{ flexGrow: row.share, background: tierColor(row.tierId) }}
          />
        ))}
      </div>
      <p className="tier-share-text">Time in tier over the days shown: {tierShareText(rows)}</p>
    </div>
  );
}
