# 6. Tier floors from a published ladder

- Status: accepted
- Date: 2026-12-21

## Context

[ADR 5](0005-floors-per-season.md) estimated tier floors from the player's own ratings, season by season, and placed the current tier from the points to the divisions on either side of the rating, taking the four divisions of a tier to be equally wide.

Two things in that were wrong:

- Divisions are not equally wide. In 3v3 the divisions of Champion I begin at 1075, 1094, 1128 and 1162, and Champion II at 1195: the first division is 19 points wide and the tier 120. Four divisions of the first one's width put Champion II at 1155, 40 points low.
- Rank cutoffs did not move between seasons in the history at hand. What looked like a floor moving was the rank being kept for a while below its cutoff after it is reached.

The cutoffs of every division are published. The OmniStats MMR chart lists them per playlist, and they were compared with what Tracker reports:

- The points to the next division and to the division below, in the latest snapshot of nine playlists, agree with the chart to within one point.
- Over a year of daily history in eight playlists, the rank the chart gives for a rating is the rank Tracker recorded on 65% to 100% of days per playlist and year, and within one division on 95% to 100%. The days that differ are days on which a rank was held below its cutoff.

## Decision

- The cutoffs are kept as a table in `src/core/tracker/ladder.ts`, one ladder per playlist, with the date they were read.
- For a playlist with a ladder, the tier floors are its cutoffs over the whole history (`playlistFloors` in `src/core/analytics/seasonFloors.ts`). The gauge and the headline are no longer labelled as estimated there.
- A playlist without a ladder (Ranked 4v4 Quads, and Casual, which has no ranks) keeps the estimate of ADR 5, labelled as estimated.
- The rank shown is always the one Tracker reports, never one read from the ladder.
- The demo player is ranked on the same ladders.

## Consequences

- The gauge and the chart's floor lines agree with the ranks other tools show.
- The floor lines no longer step at a season start for a playlist with a ladder.
- A rank is kept below its cutoff for a while, so a rating can sit under its own tier's floor: the gauge then reads 0%.
- The table is a copy. When the game changes a cutoff the table is out of date until it is read again from the chart, and a change in the past is not drawn: the lines show today's cutoffs over the whole history.
- Nothing is requested from OmniStats by the app: the figures are part of the source.
