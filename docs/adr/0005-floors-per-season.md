# 5. Tier floors per season

- Status: superseded by [ADR 6](0006-published-ladder.md) for playlists with a published ladder; still in use for the others
- Date: 2026-12-21

## Context

Tracker gives a rank with every rating, but not the rating at which each tier begins. The dashboard estimated a tier's floor as the lowest rating ever seen in that tier, over the whole history.

That estimate went wrong in two ways:

- Rank thresholds are set again at the start of each season, so a floor read from an earlier season need not hold in this one.
- A rank is kept for a while on the way down, so the lowest rating seen in a tier is below the rating needed to enter it.

Together they let the gauge read 100% of the way to a tier, and the chart draw the rating above a tier's line, while the rank had not changed.

## Decision

- Floors are worked out season by season (`seasonFloors` in `src/core/analytics/seasonFloors.ts`). Within a season a tier's floor is the lowest rating seen in it, raised above every rating held in a lower tier that season. A tier not seen in a season keeps the floor of the season before while that still fits.
- The profile gives the points still to win for the next division and the points that can be lost before the division below. They are stored with each snapshot, and the latest one corrects the current season. With both, the division's width is known, and four divisions of that width place the floors of this tier and the next; from the top division the next tier's floor is exact. With one of them, it bounds the floor on its side.
- Season starts are read from the data already collected (`seasonStarts`): the day after the last day on which most playlists stood at their season results. No table of season dates is kept, and nothing new is asked of Tracker.
- The tier share of time at rating uses each day's own rank, not the floors.

## Consequences

- The chart's floor lines step where a season begins, and the names on them are those of the season at the right edge.
- Early in a season few tiers have been seen, so some floors are those of the season before until this season shows otherwise.
- A floor is still an estimate except from the top division, and the gauge stays labelled as estimated.
- A season start can be a few days late when no playlist was played at the turn of the season, and is not found for a season that ended before the history begins. The first sync of a season remains the fallback.
- Divisions are taken to be equally wide within a tier, which is close but not exact.
- Syncs stored before the points to the divisions were kept have none. The next sync brings them.
