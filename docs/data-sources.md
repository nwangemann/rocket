# Data sources

## Tracker Network

Rating history comes from Tracker Network's Rocket League profile for the player named in `.env`. Tracker Network sits behind bot protection and refuses scripts, so the project does not request it from Node or from an automated browser. A bookmarklet runs in the player's own browser on their own Tracker page and sends the responses to the local server. The response shapes the code reads are in `fixtures/tracker/`, with synthetic values.

The app is not affiliated with or endorsed by Tracker Network or Psyonix.

### Responses the parsers read

Parsers are in `src/core/tracker/parse.ts` and `src/core/tracker/sessions.ts` and read `json.data ?? json`. A missing or null field becomes null and nothing throws.

| Response   | Parser                | Rows                                                                                                               |
| ---------- | --------------------- | ------------------------------------------------------------------------------------------------------------------ |
| `profile`  | `parseProfile`        | One snapshot per playlist segment, the lifetime overview, all-time peaks, and the current season as season results |
| `history`  | `parseHistory`        | One point per playlist per day, keyed by the first ten characters of `collectDate`                                 |
| `seasons`  | `parseSeasonSegments` | One season result per playlist segment; a season the player did not play is an empty list                          |
| `sessions` | `parseSessions`       | One match result per recent match: playlist, win or loss, the season match count after it and the rating after it  |

The win streak is read from the signed display value (`"-3"` is three losses in a row), not from `value`. All-time peak tier and division are taken from the segment's names, since the segment carries no ids. In `sessions`, a match's playlist is matched by its name (`Ranked Standard 3v3`); a result of `win` or `wins` is a win and `defeat` or `loss` a loss, ignoring case and spaces, and anything else is no result. A match of an unknown playlist, without a season match count, or repeating a playlist and count already read is left out and counted. The response carries no season, and its goals, saves and other per-match stats are empty, so they are not read. Stored match results take the sync's current season, and a match counted above the playlist's current count is left out as one from an earlier season.

Every sync keeps its raw responses under `data/raw/<time of receipt>/`, gzipped (`profile.json.gz`, `history.json.gz`, `sessions.json.gz`, `season-<n>.json.gz` and a `meta.json.gz`). A history equal to the one before it is not stored again: `historyFrom` in the meta file names the folder that holds it. `data/` is git-ignored.

## Demo data

The demo player `DemoPlayer` is generated from a seed. It is not real data.
