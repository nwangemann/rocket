# Data sources

## Tracker Network

Rating history comes from Tracker Network's Rocket League profile for the player named in `.env`. Tracker Network does not allow automated access, and the project makes none: nothing is requested from Node or from an automated browser, and nothing runs on a schedule or in the background. The player opens their own profile page and clicks a bookmarklet. On that click it requests the profile, the daily history, the recent matches and the past seasons the database lacks from Tracker's API in that tab, and sends the responses to the local server. The response shapes the code reads are in `fixtures/tracker/`, with synthetic values.

The app is not affiliated with or endorsed by Tracker Network, Psyonix or Epic Games.

### Responses the parsers read

Parsers are in `src/core/tracker/parse.ts`, `src/core/tracker/sessions.ts` and `src/core/tracker/distribution.ts` and read `json.data ?? json`. A missing or null field becomes null and nothing throws.

| Response       | Parser                | Rows                                                                                                                                                                                |
| -------------- | --------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `profile`      | `parseProfile`        | One snapshot per playlist segment (with the points to the next division and to the division below), the lifetime overview, all-time peaks, and the current season as season results |
| `history`      | `parseHistory`        | One point per playlist per day, keyed by the first ten characters of `collectDate`                                                                                                  |
| `seasons`      | `parseSeasonSegments` | One season result per playlist segment; a season the player did not play is an empty list                                                                                           |
| `sessions`     | `parseSessions`       | One match result per recent match: playlist, win or loss, the season match count after it and the rating after it                                                                   |
| `distribution` | `parseDistribution`   | One row per tier and division of a ranked playlist, with its player count, in ladder order                                                                                          |

What is particular to each response:

- **`profile`.** The win streak is read from the signed display value (`"-3"` is three losses in a row), not from `value`. All-time peak tier and division are taken from the segment's names, since the segment carries no ids.
- **`sessions`.** A match's playlist is matched by its name (`Ranked Standard 3v3`). A result of `win` or `wins` is a win and `defeat` or `loss` a loss, ignoring case and spaces; anything else is no result. A match of an unknown playlist, without a season match count, or repeating a playlist and count already read is left out and counted.
- **`sessions`, what it lacks.** The response carries no season, and its goals, saves and other per-match stats are empty, so they are not read. Stored match results take the sync's current season, and a match counted above the playlist's current count is left out as one from an earlier season.

A distribution is one response per ranked playlist, keyed by playlist id in the payload (`distribution.10`, `.11`, `.13`). Its shape is `data.tiers[]`, each with a `tierId` and `divisions[]` of `{ division, players }`; divisions are 0-based. An entry whose tier, division or count is not a whole number in range, or that repeats a tier and division already read, is left out and counted.

The bookmarklet does not collect distributions: the parser and the stored rows are built against the shape in `fixtures/tracker/distribution.shape.json`, with made-up counts, and a sync without distributions has none. Only the demo player has them.

Every sync keeps its raw responses under `data/raw/<time of receipt>/`, gzipped (`profile.json.gz`, `history.json.gz`, `sessions.json.gz`, `season-<n>.json.gz`, `distribution-<playlist id>.json.gz` and a `meta.json.gz`). A history equal to the one before it is not stored again: `historyFrom` in the meta file names the folder that holds it. `data/` is git-ignored.

## OmniStats MMR chart

The rating at which each division of each rank begins comes from the MMR chart OmniStats publishes at <https://omnistats.org/mmr-chart>, read on 2026-12-21 (the chart gives 2026-12-01 as its last update). The figures for 1v1, 2v2, 3v3, Hoops, Rumble, Dropshot, Snowday, Tournament Matches and Heatseeker are copied into `src/core/tracker/ladder.ts`. The chart has no table for Ranked 4v4 Quads.

- They are entry cutoffs: the rating needed to enter a division, not the rating at which it is lost.
- The app requests nothing from OmniStats. To update the table, read the chart again and change the figures and the date in the file.
- OmniStats is not affiliated with this project, Psyonix or Epic Games.

## Demo data

The demo player `DemoPlayer` is generated from a seed: ratings, seasons, match results, lifetime totals and population counts are all made up. Its ranks are read from the ladders above. It is not real data and describes no real player.
