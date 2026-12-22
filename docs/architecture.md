# Architecture

Rocket is one package: a Vite and React page, and a small Node server that stores data in SQLite and serves the built page. One process serves both.

## Overview

```text
Tracker page (the user's browser)
  └─ bookmarklet (src/collector)
        │  POST /api/ingest, or a saved file picked up from the downloads folder
        ▼
server/ (Fastify, Node 24)
  ├─ raw payload files, one folder per sync (gzipped JSON)
  └─ SQLite (node:sqlite)
        │  GET /api/dashboard: everything, in one request per sync
        ▼
src/core (pure analytics, shared by the server and the page)
        ▼
src/ui (React panels and lightweight-charts)
```

| Layer              | Role                                                                                                              |
| ------------------ | ----------------------------------------------------------------------------------------------------------------- |
| `src/core/`        | Pure TypeScript with no React, DOM or Node imports. It runs in the browser and under Node directly.               |
| `server/`          | The API and database, run as TypeScript by Node 24 (erasable syntax only, relative `.ts` imports, no `@/` alias). |
| `src/collector/`   | The bookmarklet source: browser code that imports nothing from outside its folder.                                |
| `src/ui/`          | React components, with their arithmetic in plain `*Logic.ts` and `*Data.ts` files beside them.                    |
| `migrations/`      | SQL applied in name order at server start.                                                                        |
| `fixtures/tracker` | Synthetic response shapes for `DemoPlayer`, used by tests.                                                        |

How the data moves:

1. The Sync button asks the server to open the player's Tracker profile in the browser.
2. On that page the bookmarklet reads the responses and posts them to the server. If the post fails it saves a file instead.
3. The server keeps the raw payload on disk and stores typed rows in SQLite in one transaction.
4. The page reads `/api/dashboard` once per sync. Changing playlist needs no request.
5. Functions in `src/core/analytics` turn the daily series into what each panel shows.

The response types are in `src/core/api/types.ts`, shared by the server and the page. Tests are Vitest unit tests next to the code and Playwright browser tests against the production build; see [development](development.md).

## Core

### Tracker parsing (`src/core/tracker/`)

| File              | Responsibility                                                                                                     |
| ----------------- | ------------------------------------------------------------------------------------------------------------------ |
| `constants.ts`    | Playlist, tier and division names, the main playlist ids and `seasonLabel`.                                        |
| `types.ts`        | The row types, one per database table.                                                                             |
| `parse.ts`        | `parseProfile`, `parseHistory` and `parseSeasonSegments`: unknown JSON to typed rows.                              |
| `sessions.ts`     | `parseSessions`: recent match results (playlist by name, win or loss, season match count, rating after).           |
| `distribution.ts` | `parseDistribution`: one playlist's population distribution (player count per tier and division, in ladder order). |

### Sync rules (`src/core/sync/`)

- `health.ts`: `syncWarnings(sync, previous, failedBefore)` puts in words what looks wrong with a sync next to the one before it: no playlists or none rated, a history below 80% of the last one, missing lifetime totals, failed requests. A past season that also failed at an earlier sync is not warned about again ([ADR 4](adr/0004-unserved-seasons.md)).
- `seasons.ts`: `seasonsToAsk` gives the past seasons `/sync/plan` asks for: every one not stored, less those that failed in the last 7 days.

### Analytics (`src/core/analytics/`)

Pure functions over a daily series (`DailyPoint[]`). Dates are `YYYY-MM-DD` strings with UTC arithmetic only. A `DailyPoint` carries Tracker's percentile for sync points only.

| File                                        | Responsibility                                                                                                                                             |
| ------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `types.ts`                                  | `DailyPoint` and the shared result types.                                                                                                                  |
| `dates.ts`                                  | Date arithmetic on `YYYY-MM-DD` strings, in UTC.                                                                                                           |
| `window.ts`                                 | `assertWindow`: a moving window must be a positive integer.                                                                                                |
| `shares.ts`                                 | `wholeShares`: whole percentages that add up to 100 (largest remainders take the leftover points).                                                         |
| `fixture.ts`                                | Test helpers: `series` builds points from pairs, `WORKED` is a small example checked by hand.                                                              |
| `periodDelta.ts`                            | Change over a period (days or `'all'`), with a `partial` flag when the series starts too late.                                                             |
| `candles.ts`                                | ISO-week or calendar-month candles with active-day counts.                                                                                                 |
| `sma.ts`, `ema.ts`                          | Moving averages, aligned with the points.                                                                                                                  |
| `bollinger.ts`                              | Bollinger bands over `n` points and `k` standard deviations.                                                                                               |
| `drawdown.ts`                               | Per-point distance below the running peak, and a summary.                                                                                                  |
| `seasonStarts.ts`                           | The day each season began, read from the history against the season results, with the first sync of a season as the fallback.                              |
| `seasonFloors.ts`                           | The estimated tier floors of each season, and of the current one (see Tier floors below).                                                                  |
| `tierProgress.ts`                           | 0 to 1 between this tier's floor and the next tier's, or null when either is unknown.                                                                      |
| `dailyChanges.ts`                           | `{ date, change, gapDays }` for every point after the first.                                                                                               |
| `dailyMatches.ts`                           | Matches since the previous sync point, per sync point.                                                                                                     |
| `perMatch.ts`                               | Lifetime counts per counted match, and the 30-day rate with its direction.                                                                                 |
| `results.ts`                                | Wins and losses between two sync points of one playlist.                                                                                                   |
| `sessionReport.ts`                          | What changed between a pair of syncs.                                                                                                                      |
| `allocation.ts`                             | Where one season's ranked matches went.                                                                                                                    |
| `timeAtRating.ts`                           | Days spent in each 10-point band and in each tier.                                                                                                         |
| `playstyle.ts`                              | Per-match rates, the radar, the median split and the trends.                                                                                               |
| `population.ts`                             | The player's place in a playlist's population.                                                                                                             |
| `headline.ts`                               | Up to three sentences on what stands out.                                                                                                                  |
| `relative.ts`                               | Each point as its rating minus the rating at a base date (compare mode).                                                                                   |
| `records.ts`                                | Best and worst day, longest rising run, deepest drawdown with its recovery, highest rating (ties go to the earlier day).                                   |
| `form.ts`                                   | The form guide: the latest results up to the last match, oldest first, stopping at the first match that is not stored.                                     |
| `achievements.ts`                           | Marks earned once, each with its first day: tier families reached, five feats of a series, lifetime counts.                                                |
| `bossFights.ts`                             | Each tier above the first as a boss: the day it fell and the failed attempts before, read from tiers and divisions.                                        |
| `character.ts`                              | The playstyle profile as attributes from 1 to 20, the last 30 days against the long run, and the two strongest.                                            |
| `quests.ts`                                 | Up to three goals for an ISO week, set from the weeks before it and judged from what the week holds.                                                       |
| `experience.ts`                             | Lifetime wins as a level, and a season's matches per playlist towards the next 50.                                                                         |
| `market.ts`                                 | Momentum (a strength index over the days played), the typical size of a day's change, and the bands with the most days below and above the current rating. |
| `splits.ts`, `rivalry.ts`                   | The average change by weekday and after a big day; the gap between two playlists over time.                                                                |
| `pace.ts`, `reportCard.ts`, `yearReview.ts` | Rating change per week and the quartiles of past four-week stretches; a grade per playlist for a season; the twelve months up to the latest point.         |
| `rankEvents.ts`                             | Rank up, rank down and new-high events.                                                                                                                    |

The modules with rules a reader needs:

**Matches (`dailyMatches`, `perMatch`).**

- `dailyMatches` gives null when a count is missing, the count went down or a new season began between the two points.
- `matchesBetween(earlier, later)` adds up what every playlist counted between two syncs, null under the same conditions for any playlist.
- `rateBetween` divides a lifetime count's difference by those matches; `rate30` gives the rate of the last 30 days, of the 30 before, and the direction.
- Lifetime totals cover every mode, including ones with no match count, so the rates are per counted match.

**Wins and losses (`results.ts`).**

- An interval is _clean_ when exactly one playlist's count rose, every other count is unchanged and known in the same season, and the lifetime wins difference lies between 0 and the matches. `cleanWins` then gives the real wins.
- `intervalResult` takes the first rule that applies: stored match results covering every match (source `matches`); the wins of a clean interval (`lifetime`); match results covering some, with the rest estimated; or an estimate from the rating change (`estimated`). No matches gives `none`; unknown matches give null.
- The estimate needs a step, the rating points one match moves. `stepOf` takes the median over intervals with exactly known wins, else the median size of one-match changes (each needs five samples), else 9.
- `resultsFor(intervals, matches)` calibrates the step per playlist and resolves every interval.

**Session report (`sessionReport.ts`).**

- It compares each sync's latest snapshot per playlist (carried forward) and its lifetime counts.
- Each playlist whose season, season count or rating changed gets its rating change, matches (null across a season change), wins and losses from `intervalResult`, a rank change only when the tier or division moved, and its streak. Most matches come first.
- Each lifetime count that moved gets its change, the matches all playlists counted, the rate per match and the 30-day rate, compared as above, below or same.
- When no playlist moved there are no lifetime lines.

**Allocation (`allocation.ts`).**

- `allocation(input, season)` takes each ranked playlist's matches (1v1, 2v2, 3v3 and 4v4) from the latest snapshot when it is of that season, else from the season result, and leaves out playlists with none.
- Each row has its share (whole percentages that add up to 100), its rating change over the season and its change per match. Rows are ordered by matches.
- The change runs from the first point on or after the season's marker to the last point before the next marker; it is null under two points or without a marker.
- `allocationSeasons` lists the seasons with ranked matches, newest first.

**Tier floors (`seasonStarts.ts`, `seasonFloors.ts`).**

- Rank thresholds are set again each season, so floors are worked out season by season ([ADR 5](adr/0005-floors-per-season.md)).
- `seasonStarts`: a season's last day is the latest day of the history on which the most playlists stood exactly at their season result (rating, tier and division), when that is at least two and more than half of them. The next season begins with the following day of the history. The first local date a sync reported a season is used when it is earlier, or when the history cannot tell.
- `seasonFloors`: within a season a tier's floor is the lowest rating seen in it, raised above every rating held in a lower tier that season, so a rating that is still ranked below a tier never reads as past its floor. A tier not seen in a season keeps the floor of the season before while that still fits between its neighbours.
- The latest snapshot corrects the current season from its points to the next division and to the division below. With both, the division's width is known, and four divisions of that width give the floors of this tier and the next. With one, the next tier begins no lower than the next division (exactly there from the top division), and this tier no higher than the start of this division (exactly there from the first).

**Time at rating (`timeAtRating.ts`).**

- Every calendar day from the first point to the last counts at the rating of the latest point at or before it. Across a gap of more than 14 days only the point's own day counts.
- Days are grouped by 10-point band and by tier (the tier the day's point was ranked in; a point with no rank is left out of the tiers).
- Tier shares are whole percentages that add up to 100, largest first. `enough` is false below 14 counted days.

**Playstyle (`playstyle.ts`).**

- It is built only from clean intervals: the date, playlist, matches, rating change and the lifetime differences of goals, assists, saves, shots and MVPs.
- `ratesOf` gives each stat per match (sum over sum), shooting as goals over shots, and the rating change per match.
- `recentOf` keeps the intervals ending in the last 30 days. `radar` has one axis per stat with a long-run rate above 0: recent over long-run, clamped to 0..2.
- `medianSplit` splits the intervals at the median of a stat's rate and gives the rating change per match on each side, null when a side has fewer than 10.
- `trends` gives each axis's 30-day rolling rate at every date whose window holds at least 5 intervals.
- `playstyle(intervals, asOf)` puts these together: `enough` from 20 intervals, `compared` from 5 recent ones (otherwise the radar carries the long run alone).

**Population (`population.ts`).**

- `shareBelow(rows, tier, division)` is the percent of players in every tier and division below the given one, to one decimal; null for an empty distribution.
- `population(playlistId, syncs)` takes the syncs that brought a distribution and gives the latest curve with its total, the player's place there (share below and Tracker's percentile), and the earlier places as a trail.
- Each trail place is read against its own sync's distribution. A sync without a rank is left out of the trail and an empty distribution is skipped.

**Headline and events.**

- `headline` gives up to three sentences as of the last point, the first that apply of: a new highest rating, the 30-day change (left out when partial or zero), the distance below the peak, the way to the next tier, and a run of three or more wins or losses. Fewer than two points give none.
- `rankEvents` reports every change of tier or division from the previous point (`up` or `down`), and every rating above all earlier ones (`high`, not for the first point).

### Demo data (`src/core/demo/`)

- `generate.ts` is the pure generator; `server/seed.ts` writes its rows into the database.
- Match results cover every match of the last 10 days and the last match per playlist of the active day before them, as the sessions response reaches only the latest play.
- The last 30 demo syncs are marked collector version 2, a version only the demo generator writes (the bookmarklet is version 1 and collects no distribution), and carry a distribution per ranked playlist: a bell curve over the synthetic ladder that grows a little with each sync.
- Each demo snapshot's percentile is the share of that curve below its tier and division, so the hero's `Top X%` and the Where you stand panel agree.
- At a demo start the rows are seeded into an empty database, and seeded again when the database's `user_version` is not the generator's `DEMO_DATA_VERSION`.

## Server

`server/routes.ts` builds the Fastify app (`buildApp`) from injected dependencies: the database, the config, a clock and the function that opens a browser. `server/config.ts` reads `.env` and the demo flag.

### Routes

All routes are under `/api`.

| Route               | Purpose                                                                                              |
| ------------------- | ---------------------------------------------------------------------------------------------------- |
| `GET /status`       | The player, the last sync, pending and stale flags, warnings, the import problem, the data revision. |
| `GET /syncs`        | The newest syncs with what each brought and its warnings.                                            |
| `POST /sync/start`  | Opens the Tracker profile in the browser and marks a sync as pending for 5 minutes.                  |
| `GET /sync/plan`    | The past seasons the bookmarklet should collect, and the minimum collector version.                  |
| `POST /ingest`      | Takes a payload from the bookmarklet.                                                                |
| `POST /import`      | Takes a payload from a file chosen in the page.                                                      |
| `GET /dashboard`    | Everything the dashboard shows.                                                                      |
| `GET /report?sync=` | The session report of one sync.                                                                      |

- **Request check.** Every request passes `allowed` first. The `Host` must name this machine. A request that changes something must come from the app's own page, from no page, or, for ingest, from Tracker. Anything else gets a 403.
- **Refusals.** Sync is off in demo mode and without a player (409). A payload from an older collector gets a 426. Season and playlist keys of a sync must be numbers, since they become file names in the raw folder.
- **Read queries.** `server/overview.ts` holds the queries for `/status`, `/syncs` and `/dashboard`, and the missing-season query for `/sync/plan`. Sync warnings are computed on read and never stored.

### Database

SQLite through `node:sqlite` ([ADR 2](adr/0002-sqlite.md)). `server/db.ts` has `openDb(path)`, which opens a file or `:memory:`, turns on foreign keys and applies pending migrations, and `transaction(db, work)`.

| Migration                   | Adds                                                                                                                                                   |
| --------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `001_init.sql`              | `sync` (one row per sync), `snapshot` (per playlist per sync), `lifetime` (per sync), `history_point`, `season_result` and `all_time_peak`.            |
| `002_sync_health.sql`       | What each sync brought: playlists, rated playlists, history points, past seasons, whether lifetime totals came back, and the names of failed requests. |
| `003_match_result.sql`      | `match_result`: one row per recent match, keyed by playlist, season and the season match count after it, with its result and the rating after.         |
| `004_distribution.sql`      | `distribution`: one row per sync, ranked playlist, tier and division, with the number of players there.                                                |
| `005_next_division.sql`     | `snapshot.to_next_division`: the points still to win for the next division, null when the profile gave none.                                           |
| `006_previous_division.sql` | `snapshot.to_previous_division`: the points that can be lost before the division below, null when the profile gave none.                               |

- `history_point` and `season_result` are upserted; `all_time_peak` is replaced each sync. The first sync that sees a match keeps its `match_result` row.
- Times are ISO 8601 UTC text and dates are `YYYY-MM-DD`.
- A sync's `local_date` is its gaming day: the calendar date in the computer's time zone, with a new day starting at 04:00 by the wall clock, so a late session counts to the evening it began.
- Tracker's own history dates are UTC days and are stored as given.

### Ingest (`server/ingest.ts`, `server/raw.ts`)

`ingest(db, payload, via, rawRoot, options)` checks the body (400 on a malformed one) and the player (422 when the profile's handle is not the configured one), writes the raw payload files, then stores everything in one transaction.

- **Time.** A file counts for when it was collected: its `collectedAt` is the receive time when valid and not in the future. "Latest" is by receive time, then id, everywhere.
- **Duplicates.** A file whose `collectedAt` is already stored is answered with that sync and `duplicate: true`.
- **Older syncs.** A sync older than the newest stored one only fills holes: it adds missing history points and season results and leaves the all-time peaks alone.
- **Empty seasons.** A season that came back empty is stored as one `season_result` row with playlist id -1, so it is not requested again.
- **Match results.** They are stored under the sync's current season. A match whose count is above the playlist's count in the same profile belongs to an earlier season and is left out. Nothing is stored when the profile gives no current season.
- **Distributions.** They are stored under the sync that brought them, for the ranked playlists only. A failed one is recorded in `failed` (as `2v2 distribution`) and the sync goes on. A collector version 1 sync has none.
- **Raw folders.** One per sync, named after the receive time. Files are gzipped compact JSON; plain `.json` is read too. An unchanged history is kept once and referred to by folder name, so a raw folder may need an earlier one.
- **Rebuild.** `server/rebuild.ts` replays the raw folders into a fresh database beside the stored one and swaps it in only when every folder was read, so a replay that fails changes nothing. Replaying gives the same rows, match results and distributions included.

### Building `/dashboard`

| File                   | Responsibility                                                                                                                                                                                                            |
| ---------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `server/series.ts`     | `dailySeries`: Tracker's history points with the last sync of each local date laid over them. `seasonMarkers`: season starts, from `seasonStarts` over the season results, the history and the first sync of each season. |
| `server/results.ts`    | `withResults` adds wins, losses and the step to each series; `cleanIntervals` feeds the playstyle profile.                                                                                                                |
| `server/population.ts` | `populations`: the population of 1v1, 2v2 and 3v3, each that has a distribution.                                                                                                                                          |
| `server/report.ts`     | `reportFor`: the session report of a sync.                                                                                                                                                                                |
| `server/overview.ts`   | The playlists, lifetime totals, season results and sync records.                                                                                                                                                          |

- **Series.** Where a sync and a history point share a date, the sync point wins. Null ratings are left out. A season's marker is the first local date it was seen in a sync.
- **Results.** Each pair of consecutive sync points is an interval, with its matches, rating change, season counts and season. With the stored `match_result` rows, `resultsFor` resolves every interval. Each series carries `results` (one per sync point with known matches) and `step` (null without an interval).
- **Clean intervals.** `/dashboard` carries the clean intervals of the ranked playlists as `clean`, oldest first, each with the lifetime differences between the two dates' last syncs (null where either lacks one).
- **Lifetime.** The `lifetime` rows carry `matchesSince`, the matches since the previous row.
- **Population.** The player's tier, division and percentile at each sync are those of the latest snapshot with a rank up to that sync, since a sync need not list every playlist.
- **Report.** `reportFor(db, id, series)` compares a sync with the good sync before it; a sync with no playlists counts as failed. With a null id it reports the latest good sync. It is null for a failed sync, the first good one, or none. `/dashboard` carries `report` for the latest sync; `GET /report` answers 404 for an unknown id and 400 for a bad one.

### Starting and serving

- `server/start.ts` is the entry of `npm start`. `server/launch.ts` finds out what is on the port and decides whether to serve, open the Rocket that runs already, or stop with a message.
- `server/build.ts` decides whether the page must be built.
- `server/page.ts` reads `dist/` into a map in memory and serves only the names in that map: hashed assets with a long cache time, everything else with `no-cache`.
- `server/serve.ts` opens the database, imports waiting files and listens.
- `server/index.ts` is the API alone, for development behind Vite.

### Waiting files (`server/waiting.ts`)

- It imports sync files that the bookmarklet saved to the downloads folder, oldest first.
- It looks once when the server starts and at each `/status` read while a sync is pending.
- An imported or already stored file moves to `data/imported/`. A file that is refused or unreadable stays, and the reason is `Status.importProblem`.
- It does nothing in demo mode or without a player.

### Backup (`server/backup.ts`)

`npm run backup` (through `scripts/backup.ts`) writes `rocket-<date>-<time>.tar.gz`, with `rocket.db`, `raw/` and `imported/` at its top level. It runs beside the app:

1. `VACUUM INTO` on a read-only connection copies the database as of one moment, with committed writes that are still in the WAL.
2. The raw and imported files are copied after it, so every sync in the copy has its raw folder, and copied again until nothing in them changed for a quarter of a second, so no sync is caught half written. A sync that arrives after the database copy can be in `raw/` only; `npm run rebuild` brings it in.
3. `tar` packs the copies into a hidden `.partial` file in the backup folder. It is unpacked again into a temporary folder, every file is compared by checksum, and the database there is opened and must pass `PRAGMA integrity_check`.
4. Only then does the archive get its name. The name is claimed with an exclusive create; when it is taken, `-2`, `-3` and so on follow.

The date and time in the name are the computer's own, not the day that ends at 04:00. The archive and the files in it are readable by their owner only. A failed or stopped run removes its own temporary files and nothing else.

## Collector

`src/collector/` is the bookmarklet. `collector.ts` holds `collect(env)`, which takes everything it touches (fetch, location, sleep, clock, download, progress) as arguments. `main.ts` wires it to the real page and shows progress in a small box in the corner.

- `collect` reads the profile, history and sessions from the open Tracker page.
- It asks `/sync/plan` which past seasons are missing (collecting none when the server cannot be reached) and reads those 300 ms apart.
- It POSTs the payload to `/ingest`.
- A failed season or history request is stored as `{ "error": … }`. A failed profile stops the sync.
- When the server refuses the data (400 or 422), the box shows its reason and nothing is saved, because a file would be refused too. A 426 answer gives the update message.
- When the POST fails in any other way, the same payload is saved as `rocket-sync-<time>.json`. The server picks it up from the downloads folder, and the Import file control takes it too.

## UI

`src/main.tsx` loads the fonts and styles, applies the stored background-lights choice and renders `App`, or the badge gallery for `/?gallery=badges`. `src/api.ts` holds the typed fetch helpers.

### Modules

Components:

| File                                                                                                                   | Responsibility                                                                                                                                                                            |
| ---------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `App.tsx`                                                                                                              | Reads the status; renders the header, banner, setup panel, dashboard and footer.                                                                                                          |
| `Header.tsx`                                                                                                           | Logo, player name, "last synced" text, Sync and Setup buttons, or the demo badge.                                                                                                         |
| `Banner.tsx`                                                                                                           | One sync message with a Dismiss button.                                                                                                                                                   |
| `SetupPanel.tsx`, `SyncHistory.tsx`                                                                                    | How to sync, the bookmark link, Import file, and the list of recent syncs.                                                                                                                |
| `Footer.tsx`                                                                                                           | The disclaimer, the Background lights switch and the switches of the optional panels.                                                                                                     |
| `Dashboard.tsx`                                                                                                        | Loads `/dashboard`, holds the page state and lays out every panel.                                                                                                                        |
| `PlaylistTabs.tsx`                                                                                                     | Tabs for 1v1, 2v2 and 3v3 and a "More" select.                                                                                                                                            |
| `Hero.tsx`, `BoostGauge.tsx`                                                                                           | The current rating, rank, gauge and headline.                                                                                                                                             |
| `Tiles.tsx`, `CountUp.tsx`                                                                                             | The summary tiles and their counting numbers.                                                                                                                                             |
| `ChartPanel.tsx`                                                                                                       | Chart controls and the state shared by the charts under it.                                                                                                                               |
| `RatingChart.tsx`                                                                                                      | The main chart.                                                                                                                                                                           |
| `IndicatorChart.tsx`                                                                                                   | The second chart under it.                                                                                                                                                                |
| `CompareChart.tsx`                                                                                                     | 1v1, 2v2 and 3v3 on one chart.                                                                                                                                                            |
| `ChartTooltip.tsx`                                                                                                     | The tooltip both charts share.                                                                                                                                                            |
| `Navigator.tsx`, `TierShare.tsx`                                                                                       | The overview strip and the tier share bar under the main chart.                                                                                                                           |
| `DayDrawer.tsx`                                                                                                        | The details of one day.                                                                                                                                                                   |
| `RecordsPanel.tsx`                                                                                                     | The five records.                                                                                                                                                                         |
| `AchievementsPanel.tsx`                                                                                                | The achievements cabinet.                                                                                                                                                                 |
| `BossPanel.tsx`, `CharacterPanel.tsx`, `QuestsPanel.tsx`, `ExperiencePanel.tsx`, `PlayerCard.tsx`, `ReadingsPanel.tsx` | The optional panels: boss fights, the character sheet, weekly quests, experience, the player card, market readings, splits, rivalry, pace, the season report card and the year in review. |
| `Heatmap.tsx`                                                                                                          | The calendar of daily changes.                                                                                                                                                            |
| `SeasonsPanel.tsx`                                                                                                     | Past seasons: `CareerArc.tsx`, `SeasonShelf.tsx` and `SeasonsTable.tsx`.                                                                                                                  |
| `PopulationPanel.tsx`                                                                                                  | Where you stand.                                                                                                                                                                          |
| `PlaystylePanel.tsx`                                                                                                   | Playstyle.                                                                                                                                                                                |
| `AllocationPanel.tsx`                                                                                                  | Where the time goes.                                                                                                                                                                      |
| `LifetimeTiles.tsx`                                                                                                    | Lifetime totals.                                                                                                                                                                          |
| `SessionReport.tsx`                                                                                                    | The session report card.                                                                                                                                                                  |
| `Ticker.tsx`                                                                                                           | The scrolling playlist ticker.                                                                                                                                                            |
| `ShortcutsSheet.tsx`                                                                                                   | The keyboard shortcuts dialog.                                                                                                                                                            |
| `RankBadge.tsx`, `BadgeGallery.tsx`                                                                                    | The rank badge, and a page showing every badge.                                                                                                                                           |
| `theme/`                                                                                                               | `Panel`, `Button`, `Choice` and `tokens.css`.                                                                                                                                             |

Logic, hooks and chart helpers (plain TypeScript, unit tested where there is arithmetic):

| File                                                                        | Responsibility                                                                                                                               |
| --------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------- |
| `useStatus.ts`                                                              | `useStatus` polls `/status`; `useNow` gives the time every 30 seconds for "3 h ago" text.                                                    |
| `useLoad.ts`                                                                | Runs a request per key and drops an answer that belongs to an older request.                                                                 |
| `statusLogic.ts`                                                            | The banner, its dismissal key, the "last synced" text, the automatic sync prompt.                                                            |
| `syncLogic.ts`                                                              | The text of each row of the sync list.                                                                                                       |
| `playlistLogic.ts`                                                          | The playlist in `?p=`, the default (3v3), the tab labels and the "More" list.                                                                |
| `tilesLogic.ts`                                                             | `buildTiles`: what each summary tile says.                                                                                                   |
| `gauge.ts`                                                                  | The geometry of the boost gauge.                                                                                                             |
| `countUp.ts`, `useCountUp.ts`                                               | The count-up of whole numbers.                                                                                                               |
| `chartData.ts`                                                              | Range arithmetic, moving-average lines, marker placement, indicator series, text summaries.                                                  |
| `calendarAxis.ts`, `chartRange.ts`                                          | The calendar axis and reading and setting a view in days.                                                                                    |
| `chartPrimitives.ts`                                                        | Plug-ins that draw on the chart: floor labels, glow, markers, ribbon, time histogram.                                                        |
| `eventData.ts`                                                              | The data for the event markers and the rank ribbon.                                                                                          |
| `linkCharts.ts`                                                             | Keeps the two charts on the same days.                                                                                                       |
| `crosshair.ts`                                                              | Where the crosshair goes and what the tooltip says.                                                                                          |
| `chartTheme.ts`                                                             | The token colours as literal strings for the charts.                                                                                         |
| `compareData.ts`                                                            | The lines and value rows of compare mode.                                                                                                    |
| `navigatorLogic.ts`, `timeAtRatingLogic.ts`                                 | The navigator's window arithmetic; the days in view for time at rating.                                                                      |
| `dayLogic.ts`                                                               | `dayDetails`: the numbers in the day drawer.                                                                                                 |
| `recordsLogic.ts`, `heatmapLogic.ts`                                        | The records list; the heatmap grid and colours.                                                                                              |
| `achievementsLogic.ts`                                                      | The title, requirement, status and badge of each achievement.                                                                                |
| `bossLogic.ts`, `characterLogic.ts`, `questsLogic.ts`, `experienceLogic.ts` | The words of each boss; the attribute names, class and bars of the character sheet; the words of each quest; the level line and season bars. |
| `cardLogic.ts`, `cardPaint.ts`                                              | What the player card shows, as plain data; the canvas drawing of it.                                                                         |
| `readingsLogic.ts`                                                          | The label, value and detail of each reading of the readings panels.                                                                          |
| `careerLogic.ts`, `seasonsLogic.ts`                                         | The career arc layout; the text of the season table and lifetime tiles.                                                                      |
| `populationLogic.ts`, `playstyleLogic.ts`                                   | The population curve; the radar and sparklines.                                                                                              |
| `allocationLogic.ts`, `reportLogic.ts`                                      | The allocation bars and line; the text of the session report.                                                                                |
| `tickerLogic.ts`                                                            | The ticker items.                                                                                                                            |
| `rankBadge.ts`                                                              | Which family, chevrons, pips and label a tier gets.                                                                                          |
| `shortcuts.ts`                                                              | Maps keys to actions.                                                                                                                        |
| `viewTransition.ts`                                                         | Runs a change inside a view transition where the browser has the API.                                                                        |
| `ambient.ts`                                                                | Reads, applies and stores the background-lights choice.                                                                                      |
| `lights.ts`                                                                 | The mood of the background lights, from the selected playlist's change over 7 days.                                                          |
| `extras.ts`, `useExtras.ts`                                                 | Which optional panels are shown: read, stored, and shared between the footer and the dashboard.                                              |
| `bookmarklet.generated.ts`                                                  | The built bookmarklet as a link target.                                                                                                      |

### Shell, banner and setup

- **Status.** `App` reads `/status` through `useStatus`: on load, every 10 minutes, and every 3 seconds while a sync is pending.
- **Banner.** `bannerFor` picks one message: an error first, then pending, then a warning (a file that was not imported, a sync that looks incomplete), then stale (the last sync is over 24 hours old). There is none in demo mode.
- **Dismissing.** A dismissed warning, pending or stale banner is remembered in `localStorage` by its kind, its text and the data revision. It stays hidden across reloads and shows again after the next sync or when the message changes. A dismissed error is cleared. Focus moves to the main region.
- **Automatic sync.** Once per page session, when the last sync is stale and none is pending, the page starts a sync itself.
- **Setup panel.** It is the page until the first sync has landed, and opens from the header afterwards. The bookmark link is set on the element directly, because React refuses `javascript:` URLs as a prop.
- **Sync list.** `SyncHistory` lists the newest syncs from `/syncs`: where each came from, what it brought, what is missing, and a mark when more than a day passed since the one before. Each row has a Report button; `App` hands the request (sync id, the button, a counter) to `Dashboard`.
- **Demo and unconfigured.** Demo mode shows a "Demo data" badge in place of the sync controls, and the server never reports demo data as stale. Without `ROCKET_PLAYER` the page tells the user to create `.env`.

### Dashboard

`Dashboard.tsx` reads `/dashboard` in one request per sync through `useLoad`, so a change of playlist needs no request.

- **Order on the page.** Session report, ticker, playlist tabs, hero and tiles, charts, records, achievements, calendar, seasons, then four panels outside the playlist's tab panel: Where you stand, Playstyle, Where the time goes and Lifetime. The optional panels sit among these, each where its entry under Optional panels says.
- **Playlist.** `PlaylistTabs` is a tablist for 1v1, 2v2 and 3v3 with arrow-key movement, plus a "More" select for other playlists that have data. The choice is kept in the address as `?p=<id>`; 3v3, the default, leaves it out.
- **State that survives a change of playlist.** The chart type, compare mode, the indicator choice, the Time at rating toggle and the seasons Table toggle live in `Dashboard`.
- **Keyboard shortcuts.** `1`, `2`, `3` select 1v1, 2v2, 3v3. `L`, `W`, `M` pick line, weekly or monthly candles and leave compare mode. `C` toggles compare. `?` or the Keys button opens the shortcuts list, a modal dialog that returns focus to what had it. Keys are ignored with a modifier, in text fields and while a dialog is open.

### Hero and tiles

- **Tiles.** `buildTiles` decides what each tile says. Periods count back from the date of the last point. A period the history does not cover is marked with a dagger. Fewer than two points show dashes for the changes.
- **Hero.** The first tile is shown as the hero: the rating at display size, the tier and division, the rank badge and the boost gauge. The six other tiles sit beside it. A change tile has an arrow and a coloured top edge, blue for up and orange for down.
- **Boost gauge.** A 270 degree arc, blue to boost yellow, showing `tierProgress`. Floors are estimated from the player's own history, so the arc is labelled "estimated" and is left out when either floor is unknown. Hovering it, or reading it with a screen reader, gives both floors.
- **Top X%.** 100 minus Tracker's percentile, rounded and never under 1. It is left out when Tracker gave none.
- **Streak chip.** The current run (`W3`, `L2`) from the latest sync, left out at zero or when Tracker gave none. The ticker carries the same chip.
- **Headline.** Along the foot of the hero, `headline` says in up to three sentences what stands out.
- **Count-up.** Whole numbers in the hero and the tiles count up from zero over 600 ms. Screen readers get the final value at once.

### Form guide

The hero shows the latest results of the playlist as a row of W and L pips, oldest first (`formGuide`, carried as `form` on each series of `/dashboard`).

- It walks back from the season's current match count through the stored match results and stops at the first match that is missing or has no result, so the row is an unbroken run up to the last match played.
- At most ten results; fewer than three are not shown. The row has one text alternative that reads the run and the record.

### Rating chart

`lightweight-charts` 5 draws the charts. `ChartPanel` holds the range and overlay state. `RatingChart` owns one chart instance for its whole life and rebuilds the series on it when the data or a toggle changes.

- **Modes.** Line, weekly candles or monthly candles. The line is an area series with a soft blue gradient and a blurred copy of the line behind it. Candles are blue for up and orange for down, with a histogram of active days in the bottom fifth of the pane.
- **Overlays.** 7 and 30 point moving averages, 20-point Bollinger bands (two standard deviations), tier floors and season markers work in every mode. In the candle modes an average or a band takes its last value inside each candle.
- **Tier floors.** Dashed lines in the tier family colour, each drawn over the season it holds for, so a floor steps where a season begins. The tier names of the season at the right edge are written on their lines, so the price axis keeps only its own ticks. A name moves left of any rank marker in its way.
- **Season markers.** An arrow and the season name on the first point on or after the day the season began.
- **Event markers** (the Events toggle, on by default). A blue triangle for a rank up, an orange one for a rank down, a yellow diamond for a new all-time high. Only changes of tier are drawn; the tooltip and the day drawer still list division moves. Markers are thinned so a busy stretch stays readable, appear once per candle and kind, and give way to a season marker close by.
- **Rank journey ribbon.** A thin band along the bottom of the plot, coloured by tier family over time.
- **Time at rating.** `ChartPanel` runs `timeAtRating` over the points in view and the chart draws one faint bar per 10-point band from the right edge of the plot. `TierShare` is a thin stacked bar under the navigator with the shares as text. Under 14 counted days neither is drawn and the toggle says "Needs 14 days".
- **Range buttons.** They only set the visible range, counted back from the last point in whole slots. The series always holds the full history.
- **Switching series.** New series are added before the old ones are removed, and the view is put back afterwards in days, because bar positions move when the series change.
- **Attribution.** The library's attribution logo stays on the main chart.

#### The calendar axis

- The time axis has a slot for every calendar day between the first and last point (every week or month in the candle modes). A slot without a point stays empty, so distance on the chart is time.
- `calendarAxis.ts` builds the slots and converts between the library's logical range, which counts slots, and days. Views are kept and compared in days, so a change of chart type keeps the days in view.
- Every reader and writer of a view goes through `chartRange.ts`. The library applies a new range on the next animation frame and answers with the old one until then. `currentRange` gives the range that was last set, and `watchRange` reports a range only once the chart shows it.
- Moving averages and bands count points, not days, and stop where more than 14 days have no point: the step across the gap is drawn transparent. The rating, drawdown and compare lines run straight across a gap.

#### Crosshair and tooltip

- Both charts share one crosshair and one tooltip. Each reports the day under the mouse to `ChartPanel`, which hands it to the other chart and to `ChartTooltip`; a guard stops the programmatic move from being reported back.
- Over a slot without a point the nearest point is read, the earlier one on a tie, and the crosshair is drawn there.
- The tooltip shows the date, rating, change from the previous point (from the open on a candle), the rank with a small badge and, on candles, the high and low.
- It sits beside the crosshair, on the side of the pane the rating line does not run through.

#### Compare mode

The Compare toggle, or the `C` key, swaps the main chart for `CompareChart`.

- The 1v1, 2v2 and 3v3 series share one chart, each in its own colour: blue, yellow and purple. Orange stays free because it means down everywhere else.
- Each line is the change in rating since the left edge of the view (`relative`), so every line crosses zero there. Moving the view re-bases the lines.
- A fixed row above the plot shows each line's change and rating on the day under the crosshair, or on the latest day, so nothing covers a line.
- The axis runs from the first day of any of the three to the last. The range buttons and the navigator stay; the indicator chart, overlays and event markers belong to one playlist and are left out.

### Indicator chart

`IndicatorChart` is a second chart instance with the same price-scale width as the main chart. It shows one of five series, chosen with `indicatorLine`:

| Series       | Drawn as                                                        |
| ------------ | --------------------------------------------------------------- |
| Drawdown     | An area under zero.                                             |
| Matches      | Bars: matches between syncs.                                    |
| Daily change | Bars in the up and down colours.                                |
| Percentile   | A line through sync points.                                     |
| Win rate     | A line over the last 30 days, with a faint dotted guide at 50%. |

- **Win rate.** At each sync point: the wins over the matches of the intervals ending in the 30 days up to it, as a whole percentage. It is left out under 20 matches and marked estimated when any interval in the window was; the tooltip adds the rate, its matches and "estimated".
- **Linking.** `linkCharts` keeps both charts on the same days, also when one has candles and the other days: panning or zooming either moves the other. The indicator chart has a slot for every day in every mode.
- **Sparse series.** Where a series has values for only some days, the shared crosshair takes its nearest one and is left out before the first and after the last.

### Navigator

`Navigator.tsx` is an overview strip of the whole series under the main chart, lined up with the plot. It is HTML and SVG rather than a second chart so it can sit exactly under the plot.

- Its window is the main chart's visible range. The range buttons, panning and zooming move it; moving or resizing the window sets the range on the main chart, which the indicator chart follows.
- Dragging the window slides it, dragging an edge resizes it (at least 7 days), and a click on the strip outside it centres the window there.
- It is one focus stop with the slider role. The arrow keys slide it by a tenth of its length, Shift with an arrow resizes it from the right edge, Home and End jump to the ends.
- Moving the window by hand leaves the range buttons with none pressed.

### Day drawer

`DayDrawer.tsx` opens from a click on either chart (snapped to the nearest point) and from a cell of the calendar.

- **Dialog.** It is a modal `<dialog>` as a side panel: the page behind it is inert, and Escape or a click on the backdrop closes it. Focus moves to its close button on open and back to the opener on close.
- **Stepping.** Previous day and next day, or the left and right arrow keys, step between the points of the series.
- **Rating.** The rating with its badge and rank, the change from the previous point, the gap in days, and the rank events of the day.
- **Matches.** The matches played since the previous sync point (when both points come from syncs in the same season) with the wins and losses among them and their source: from match results, from lifetime wins, or estimated. An estimated result adds the step per match ("about 9 points a match").
- **Lifetime.** The changes in goals, saves, assists, shots, wins and MVPs since the previous sync, each with its rate per counted match when the matches in between are known. They need a sync on the day and an earlier one.
- **Keyboard.** The chart canvas is not a control; the calendar opens the same drawer from its cells.

### Records

`RecordsPanel.tsx` lists the five results of `records`: best day, worst day, longest run of rising points, deepest drawdown with its recovery time, and highest rating.

- Each is a button that moves the main chart to that day. The view keeps its width and centres on the day, and the range buttons let go.
- The crosshair and tooltip are pinned on both charts until the pointer moves over one.

### Achievements

`AchievementsPanel.tsx` shows the marks of `achievements` for the selected playlist's series and the lifetime counts, with how many are earned.

- **Tiers.** One mark per tier family from the one the history starts in up to the highest reached, dated from the first day at or above it, and the next family above as the one still open.
- **Feats.** A gain of 30 in a day, five rising days running, 100 points within 30 days, a peak won back after a fall of 50, and 100 days with a point.
- **Lifetime.** Counts of wins, goals, assists, saves and MVPs. One already passed at the first sync is earned without a date.
- An earned tier or feat is a button that moves the chart to its day, as a record does. An open mark says how far along it is, in words as well as by its dimmed badge.

### Optional panels

Boss fights, the character sheet, weekly quests, experience, the player card, market readings, splits, rivalry, pace, the season report card, the year in review and the mood lights are shown unless switched off in the footer. `extras.ts` keeps the ids switched off in `localStorage` (the value `all` switches every one off) and is a small store: the footer writes it, and `Dashboard.tsx` reads it through `useExtras`, so a switch shows or hides its panel at once.

- **Boss fights.** `BossPanel.tsx` sits under the achievements and shows `bossFights` for the selected playlist: one boss per tier from the one above the first ranked point up to the one above the highest reached, highest first.
  - A boss falls on the first day a point sits in its tier or above, and stays fallen.
  - A failed attempt is a run of points in Division IV of the tier below that ended with a point lower down. A run that is still going at the latest point reads "At the gate now" and is not counted.
  - Tiers and divisions come from the points themselves, so nothing here is estimated. A boss with a day (its fall, or its latest failed attempt) moves the chart there.
- **Character sheet.** `CharacterPanel.tsx` sits under Playstyle and shows `characterSheet` over the same profile: goals, assists, saves, shots, MVPs and shooting % as Striker, Playmaker, Keeper, Volume, Clutch and Accuracy.
  - Each score is the last 30 days over the long run, times ten and rounded, held to 1 to 20: 10 is the usual rate and 20 is double.
  - The class joins the two strongest attributes ("Keeper-Striker"); equal ones keep the order above.
  - It needs what the radar's comparison needs: 20 clean days in all and 5 in the last 30. Below that the panel says how many there are.
- **Weekly quests.** `QuestsPanel.tsx` sits under the playlist's panels and shows `weeklyQuests` for the ISO week (Monday to Sunday) of the latest sync, and how many of the week before were done. Nothing about a quest is stored: each is worked out from the history, so any past week gives the same quests again.
  - **Rank.** Reach the tier above, in the playlist whose last ranked point before the week sat in the highest division. Done by a point in the week at that tier or above.
  - **Wins.** In the playlist with the most wins over the 28 days before the week, other than the rank quest's when another has wins: the weekly average of those days, rounded up to a multiple of 5 and at least 5. Wins are those of the series' results, counted or estimated, by the date of the later sync.
  - **Rate.** Beat a lifetime rate of the 30 days before the week: shooting % (goals over shots) or goals, saves or assists per match, turning with the week. A stat whose earlier rate is unknown is passed over. The week's rate runs from the last sync before the week to the latest in it, so it has no value before a sync in the week.
  - A week with no sync before it has no quests, and the panel says so.
- **Experience.** `ExperiencePanel.tsx` sits above the lifetime totals and reads the latest sync's overview.
  - **Level.** `levelOf` turns the lifetime wins into a level: level 1 begins at no wins, and going from level N to N + 1 takes 10 × N wins, so the levels begin at 0, 10, 30, 60, 100 and so on. The bar is the share of the current level done.
  - **Reward level.** The game's own season reward level is stated as Tracker gives it, when it does.
  - **Season.** `seasonProgress` gives each playlist with matches in the current season a bar from the last multiple of 50 to the next.
- **Player card.** `PlayerCard.tsx` sits above the calendar and shows the selected playlist as a trading card: the player's name, the latest rating with its rank badge, the class and six attributes of the character sheet, and the season's matches, wins and losses, and peak.
  - **One drawing.** `cardData` gathers the card as plain data and `paintCard` draws it on a canvas of 600 by 840 units at twice that in pixels, so the picture on the page and the saved file are the same. Canvas cannot read the design tokens, so `cardPaint.ts` repeats the colours it needs, and the card is painted again once its fonts have loaded.
  - **Save image.** The button turns the canvas into a PNG and hands it to the browser as a download named after the playlist id. Nothing leaves the computer.
  - **Words.** The canvas has the `img` role and a label that says everything on the card.
  - **Gaps.** Without a character sheet the attributes read "—" and there is no class. The wins and losses are those of the series' results since the day the season began, so they can add up to fewer than the matches played.
- **Market readings.** `MarketPanel` in `ReadingsPanel.tsx` sits under the achievements and reads the selected playlist's series as of its latest point.
  - **Momentum.** Wilder's relative strength index over the last 14 changes between days played: 70 or more reads as stretched after a run up, 30 or less as stretched after a slide. It needs 15 days played.
  - **Typical swing.** The mean size of a change over the last 30 days against the whole history: more than a quarter above reads "Wild", more than a fifth below "Calm". It needs 5 days played in those 30.
  - **Support and resistance.** The 10-point band with the most days of time at rating below the current rating's band, and the one with the most above.
- **Splits.** `SplitsPanel` in `ReadingsPanel.tsx` sits under the market readings and splits the selected playlist's changes between days played.
  - **Weekdays.** The average change by the weekday of the later day, for weekdays with at least 3 days played; the panel names the best and the worst, and needs two such weekdays.
  - **After a big day.** The average change of the next day played after a rise of 20 or more, and after a fall of 20 or more. Each needs 3 such days.
- **Rivalry.** `RivalryPanel` in `ReadingsPanel.tsx` sits under the weekly quests and is the same for every playlist. It sets 2v2 against 3v3.
  - **Gap.** `rivalry` takes the 2v2 rating minus the 3v3 rating on every day either has a point, each series carrying its latest rating forward: the gap at the latest day, 30 days before it, and at its widest. The panel shows the size and names the playlist ahead.
  - **Carrying the season.** The main playlist (1v1, 2v2, 3v3) whose rating has gained the most since the day the current season began.
- **Pace and projection.** `PacePanel` in `ReadingsPanel.tsx` sits under the splits and reads the selected playlist's series as of its latest point.
  - **Pace.** The rating change over the last 30 days, as a change a week. It needs a point 30 days back or earlier.
  - **In 4 weeks.** `fan` takes the change over every past stretch of 28 days that starts on a point and ends within the series; the panel adds the lower quartile, the median and the upper quartile to the current rating. It needs 10 such stretches. It is the player's own past laid forward, not a forecast of skill.
  - **Back to the peak.** Whole weeks to the series' highest rating at the pace, when the pace leads there.
- **Season report card.** `ReportCardPanel` in `ReadingsPanel.tsx` sits under the rivalry and is the same for every playlist. `reportCard` grades each playlist with a rating and matches in the current season, from the season results of the latest sync; the main playlists come first.
  - **Score.** 50 to start; a point for every 4 of rating gained or lost on the final rating of the season before, 30 at most either way and none without that season; a point for every 20 matches, 10 at most; 10 for standing within 10 of the season's peak, or 5 within 30. The result is held to 0 to 100.
  - **Grade.** A from 85, B from 70, C from 55, D from 40, E below. The panel's note states the rule, and the season is still running, so the grade moves with every sync.
- **Year in review.** `YearPanel` in `ReadingsPanel.tsx` sits under the pace and reads `yearReview`: the 365 days up to the selected playlist's latest point.
  - **Change.** The latest rating minus the rating going into the year, or the first of the year when the series began in it.
  - **Months.** A change between two days played counts in the month of the later day. The best month is the one that gained the most, the worst the one that lost the most; a year with no month up, or none down, says so.
  - **Longest rise.** The longest run of days played that each ended above the one before.
  - **Tiers reached.** The tiers entered in the year that were above every tier before it.
- **Mood lights.** Not a panel: `lights.ts` gives the selected playlist's change over the 7 days up to its latest point as a mood, and `Dashboard.tsx` writes it to `data-mood` on the root (`up`, `down`, or no attribute when level or switched off). `index.css` turns the blue background light up and the orange one down after a week up, and the opposite after a week down. Only the strength of the two colours changes, so the lights keep their layers and their motion.

### Calendar

`Heatmap.tsx` is an SVG of pointy-top hexagons in a honeycomb: a column per week (Monday first) and a row per weekday, one cell for each of the 365 days ending at the last point.

- **Colour.** A day with a point is blue when the rating rose since the previous point and orange when it fell. Opacity grows with the size of the change against the 90th percentile of all changes (never below 8 points), and the legend names the point value of full colour. A day with no point is an empty outline; the first point is a neutral cell.
- **Keyboard.** The grid has the grid role and one tab stop. The arrow keys move a week sideways or a day up and down; Home and End jump to the first and last day.
- **Opening a day.** Enter, Space or a click opens the day drawer for a day with a point, and focus returns to the cell when the drawer closes.
- **Readout.** A line under the grid reads the day under the pointer or focus.

### Seasons

`SeasonsPanel.tsx` shows the selected playlist's past seasons from the season results in `/dashboard`.

- **Career arc.** `CareerArc.tsx` (SVG) draws every season oldest first: the final rating as a line with a dot in the tier family's colour, the season peak as a faint line, and matches as bars below. The current season is marked "so far". A missing rating breaks the line, and with fewer than two rated seasons there is no chart. It is one image with a text alternative.
- **Shelf.** `SeasonShelf.tsx` is a horizontal, scroll-snapped row of cards, newest first: badge, final rating, change on the season before, rank, peak and matches. Arrow buttons in the panel header scroll it, and the row is a keyboard stop so the arrow keys scroll it too.
- **Table.** The Table toggle swaps the shelf for `SeasonsTable.tsx`, a plain table with a caption and column and row headers, for screen readers and dense reading.

### Where you stand

`PopulationPanel.tsx` shows the selected playlist's `Population` from `/dashboard`, and is left out when there is none.

- A hand-drawn SVG puts the ladder's tiers and divisions evenly across and players up the side. The area is split into one band per tier in its tier colour, with the family names under their tiers.
- A blue marker with a dashed drop line stands at the player's tier and division. Earlier places are faint dots on the latest curve, older ones fainter.
- Above the curve: the share of players below the player, beside Tracker's percentile as `Top X%`. Under it: the total, the date and the number of earlier places.

### Playstyle

`PlaystylePanel.tsx` runs `playstyle` over the `clean` intervals of `/dashboard` as of the latest sync date.

- Below 20 clean intervals it shows one line with the count so far.
- **Radar.** One spoke per stat, clockwise from the top. The outer ring is twice the long run and a dashed ring marks the long run. The recent polygon is filled blue when 5 or more intervals are recent.
- **Table.** Each rate for the long run and the last 30 days with the change between them, and the median split's rating change per match above and at or below the median (a dash when a side has fewer than 10).
- **Sparklines.** One per rate: the 30-day rolling rate from the first clean interval to the latest sync, each with its own y range, the long run as a dashed guide and the last value beside its name.
- A line under the panel states the limit: lifetime totals cover every mode.

### Where the time goes

`AllocationPanel.tsx` covers every ranked playlist, whichever tab is selected.

- A season select (the current season first, marked, then every season with ranked matches) picks the season for `allocation`.
- Each playlist is a table row with its share bar in its compare colour and a change bar that grows left or right from the middle; the largest change fills half the track.
- With fewer than two playlists played, one line of text replaces the table.

### Lifetime

`LifetimeTiles.tsx` shows the latest lifetime totals with goals per shot.

- Under each count is its rate per counted match over the last 30 days, with an arrow against the 30 days before. Nothing is shown without a sync that far back.
- Missing numbers show as a dash, and large numbers have thousands separators.

### Session report

`SessionReport.tsx` is a card above the ticker, with its text from `reportView`.

- It shows the `report` of `/dashboard` (the latest sync) unless that sync's id is stored as dismissed in `localStorage`. Closing it stores the id, so the card returns only with a newer sync.
- A Report button in the sync list fetches `GET /report?sync=<id>` and shows that report in the card, with focus on its heading. Closing it gives focus back to the button; closing the latest sync's report this way also dismisses it.
- A sync with no report says so in the card.
- Escape closes the card while focus is in it or on nothing, and leaves an open dialog to close first.

### Ticker

`Ticker.tsx` sits above the playlist tabs: every playlist with data as `3V3 1,021 ▲ 12` (rating and change since the previous point), scrolling like a market ticker. An item selects its playlist.

- It loops two identical halves with a CSS animation. The second half is hidden from assistive technology and the Tab key.
- It stops while the pointer is over it, while anything in it has focus, and with its pause button.
- Under `prefers-reduced-motion` it does not move: it is a plain row that scrolls by hand, with no pause button.
- Items read as "3V3 1,058 up 6" to a screen reader.

### Rank badges

`RankBadge` draws a rank as original SVG: a hexagon shield with a two-stop gradient in the tier family's colour, one to three chevrons for I to III, a star for Supersonic Legend, a dash for unranked, and four pips under the shield lit up to the division.

- It comes in three sizes (`sm`, `md`, `lg`).
- It is an image with a text alternative such as "Diamond III, Division II", or hidden from screen readers where the same rank is written next to it.
- `/?gallery=badges` shows all 23 tiers and the four divisions on one page.

### Theme and background lights

The app is dark only. See [ADR 3](adr/0003-visual-identity.md) for the originality rules.

- **Tokens.** `src/ui/theme/tokens.css` holds the design tokens as CSS custom properties: surfaces, text, blue for up, orange for down, boost yellow, tier family colours, the skew angle and the corner cut. `src/index.css` holds the page styles on top of them, and `chartTheme.ts` repeats the colours as literal strings for the charts.
- **Components.** `Panel` draws a panel with its top-left and bottom-right corners cut. `Button` (also used for tabs) and `Choice` (a radio button or checkbox drawn as a chip) are parallelograms whose labels are skewed back upright.
- **Fonts.** Barlow Condensed and Inter come from Fontsource packages and are bundled; nothing is requested from a font host.
- **Background.** The dark surface carries a faint hexagon pattern (one inline SVG) and the arena lights: two soft glows, blue at the top left and orange at the bottom right, that slowly breathe, and a faint slanted beam that crosses the window about every 40 seconds.
- **Cost.** Only `opacity` and `transform` are animated, on three fixed layers behind the opaque panels, so nothing is repainted and no text sits on moving light.
- **Switch.** The footer's Background lights switch stops the lights. `ambient.ts` marks the page with `data-ambient="off"` and remembers the choice in `localStorage`; the lights are on by default.

### Accessibility and motion

- **Load-in.** On the first load the panels fade and rise in page order, 40 ms apart. `main.tsx` puts `data-intro` on the page and takes it off after 2.5 seconds, so a later change of playlist does not replay it.
- **Change of playlist.** Where the browser has the View Transitions API, the change runs inside a view transition: the old picture and the new one cross-fade over 220 ms, and a change during the fade skips to the newer one. Without the API the change is instant.
- **Reduced motion.** Under `prefers-reduced-motion: reduce` there is no load-in, view transition, count-up, drawer slide, ticker movement or background animation. A global rule in `index.css` turns every animation and transition off as a backstop.
- **Motion that starts by itself.** Two things move without being asked, and each has a control: the ticker (hover, focus or its pause button) and the background lights (the footer switch).
- **No layout shift.** The dashboard area reserves a screen of height before its data arrives, the ticker keeps its height while empty, the background lights are fixed to the window, and the display fonts are preloaded in `index.html`.
- **Charts.** The chart containers are `figure` elements with a text summary as their name; a chart that holds the library's attribution link cannot be an `img`. The day drawer is reachable from the calendar by keyboard.
- **Focus.** Dialogs (the day drawer, the shortcuts list) return focus to what opened them, and a dismissed banner moves focus to the main region.
