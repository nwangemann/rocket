# Development

How to check and work on rocket. To run it, see the [README](../README.md#run-it).

## Check it

```bash
npm run check      # types, lint, formatting, unit tests, docs, the built bookmarklet
npm run test:e2e   # production build in headless Chromium, including an accessibility scan (axe) of the main views and a layout-shift check of the load
```

The Husky pre-commit hook runs `npm run check`, and commitlint enforces Conventional Commits. A GitHub Actions workflow (`.github/workflows/check.yml`) runs the same checks and the browser tests on every push to `main` and every pull request.

`check` also reads the README and fails on development detail there: that belongs in this file.

## Ports

| Use                                        | Port |
| ------------------------------------------ | ---- |
| Rocket (page and API)                      | 3100 |
| Browser tests and build preview, demo mode | 4190 |
| Vite dev server                            | 5180 |
| API behind the Vite preview, demo mode     | 3190 |

`ROCKET_API_PORT` moves the API port of any command; the bookmark always sends to 3100.

## Tests never touch Tracker Network

Unit and browser tests use the synthetic files in `fixtures/` and generated demo data only. Nothing in the test suite or the scripts contacts tracker.gg or tracker.network.

## Configuration

Copy `.env.example` to `.env` (git-ignored) and set the platform and player name.

| Setting             | Default            | What it does                                                        |
| ------------------- | ------------------ | ------------------------------------------------------------------- |
| `ROCKET_PLATFORM`   | `epic`             | The platform segment of the player's Tracker profile address        |
| `ROCKET_PLAYER`     | none               | The one player Rocket keeps                                         |
| `ROCKET_API_PORT`   | 3100               | The port of the page and the API. The bookmark always sends to 3100 |
| `ROCKET_DATA_DIR`   | `data/`            | Where the databases, raw files and imported files are kept          |
| `ROCKET_DOWNLOADS`  | `~/Downloads`      | Where saved sync files are looked for                               |
| `ROCKET_BACKUP_DIR` | `~/Rocket backups` | Where `npm run backup` puts its archives                            |
| `ROCKET_OPEN`       | on                 | `0` stops a start from opening the page in the browser              |

In all folder settings `~/` and paths relative to the project work.

## Running

```bash
npm start          # the built page and the API in one process on 127.0.0.1:3100, real data in data/rocket.db
npm run demo       # the same with ROCKET_DEMO=1: data/demo.db, no sync controls
npm run dev        # the API and Vite (5180) together, with hot reload, real data
npm run dev:demo   # the same with demo data
npm run api        # the API alone
npm run seed:demo  # recreates data/demo.db from the seeded generator
npm run rebuild    # drops data/rocket.db and replays data/raw/ in order
npm run backup     # writes a checked archive of the database, raw/ and imported/ to ~/Rocket backups
```

A start first asks the port who is there, by the shape of `GET /api/status`, before it builds, opens the database or looks in the downloads folder:

| On the port                                                  | `npm start` and `npm run demo`        |
| ------------------------------------------------------------ | ------------------------------------- |
| Nothing                                                      | Build if needed, serve, open the page |
| Rocket in the same mode                                      | Open that one and exit                |
| Rocket in the other mode (demo or real)                      | Stop with a message                   |
| Rocket's API without the page (`npm run dev`, `npm run api`) | Stop with a message                   |
| Another program                                              | Stop with a message                   |

`npm run dev` and `npm run api` stop with a message on any port that is taken.

The page is built when `dist/index.html` is missing or older than anything the build reads: `src/`, `public/`, `index.html`, the Vite and TypeScript configs, `package.json`, the lockfile or the installed packages (`server/build.ts`). The server reads `dist/` into memory at start, so a new build shows after a restart.

`npm run backup` ends with exit code 1 and a reason when there is no database, in demo mode, or when the archive does not pass its check, and then leaves no archive. How it works is in [architecture](architecture.md#server), how to restore in the [README](../README.md#back-up-and-restore). To try it, point `ROCKET_DATA_DIR` and `ROCKET_BACKUP_DIR` at scratch folders.

In development Vite proxies `/api` to the API port (`ROCKET_API_PORT`, read from the environment, then `.env`). The browser tests make a fresh build and run `npm run demo` on port 4190; they do not start while something else is using that port.

## API

All routes are under `/api` and answer JSON, an unknown one with a 404. Every other path is a file of the built page (`npm start`, `npm run demo`) or a 404. The server listens on 127.0.0.1 only and takes bodies up to 10 MB. Errors are `{ "error": "<message>" }`. A request whose `Host` is not this machine, or a change asked for by a page of another site, gets a 403; Tracker's origin may post to `/ingest` only.

| Route                              | Does                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| ---------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `GET /status`                      | Demo flag, configured player, last sync, `revision` (greatest sync id, so the page reloads after any import), `stale` (no sync in 24 hours), `pending` (started in the last 5 minutes), `warnings` about the latest sync, `importProblem` (why a saved sync file was not imported)                                                                                                                                                                                                                                                                                                   |
| `POST /sync/start`                 | Marks a sync pending and opens the player's Tracker profile in the default browser. 409 in demo mode or without a player                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| `GET /sync/plan?currentSeason=<n>` | Past seasons not yet stored and not failed in the last 7 days, and the oldest accepted collector version                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| `POST /ingest`                     | A bookmarklet payload. 400 malformed, 409 no player configured, 413 too large, 422 wrong player, 426 old collector                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| `POST /import`                     | The same handler for a downloaded payload file, dated by its `collectedAt`; `duplicate: true` when it is stored already                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| `GET /dashboard`                   | Everything the page draws: `overview` (latest snapshot per playlist, lifetime totals, all-time peaks, season results), `lifetime` (counts of every sync, oldest first), `series` (daily points, season markers, wins and losses, step and form guide of 1v1, 2v2, 3v3 and every other playlist with data), `report` (the latest sync against the one before it, or null), `clean` (the clean intervals of the ranked playlists, for the playstyle profile) and `populations` (the latest distribution of each ranked playlist with one, the player's place in it and earlier places) |
| `GET /report?sync=<id>`            | The session report of that sync against the good sync before it; null for the first or a failed sync, 404 for an unknown id                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| `GET /syncs`                       | The newest 60 syncs: what each brought, its warnings, and `gapDays` since the sync before                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |

Only `/sync/plan` and `/ingest` answer CORS, for `https://rocketleague.tracker.network` alone (preflight included). Every other route is same-origin. The browser is opened through an injected function, so tests never open one; demo mode never reaches it.

## Demo data

`src/core/demo/generate.ts` produces rows for every table for `DemoPlayer` from a seed. The player it describes is on the way up:

- **Span.** 400 days ending 2026-12-15, ranked on the ladders in `src/core/tracker/ladder.ts` (casual, which has none, on the 3v3 one).
- **Days.** About one day in five is a rest day. On every other day one playlist is the day's focus (2v2 most often, then 3v3, 1v1 and casual) and each other playlist joins one time in five, so days with a single playlist are common, as the playstyle profile needs.
- **Ratings.** Each match moves the rating 3 to 9 points; a win is likelier the further the rating sits below a trend line. The trend rises steadily, dips in a slump two thirds of the way through and surges over the last 60 days, so the series ends at or near all-time highs. 3v3 slips back a little in the last week, which leaves it just under its peak and most of the way to the next tier.
- **Seasons.** About 90 days each across the daily series, and their results follow it (final rating is the series value at the season's end, peak its maximum in that season). Thirteen seasons of results in all: the earlier ones climb gradually into the start of the series, and the current season's row equals the latest snapshot. All-time peaks are included.
- **Syncs.** The last 135 days (two seasons) also have sync rows; earlier days have Tracker history only, so both sources show in the series. The last 30 syncs carry a population distribution, and every snapshot's percentile is read from the same curve.

`npm run demo` seeds `data/demo.db` when the file is missing, has no sync, or was seeded by an older generator (`DEMO_DATA_VERSION` in `server/seed.ts`). The same data feeds the browser tests and the README screenshots.

## The bookmarklet

The collector's source is `src/collector/` (`collector.ts` holds the logic and takes everything from an injected environment; `main.ts` wires it to the page). `npm run bookmarklet` bundles it into one minified script with Vite and writes the `javascript:` link to `src/ui/bookmarklet.generated.ts`, with the API address `http://127.0.0.1:3100/api` fixed in. The file is committed, and `npm run check` fails (`bookmarklet:check`) when it no longer matches the source: run `npm run bookmarklet` and commit the result. Raising `COLLECTOR_VERSION` together with the server's `MIN_COLLECTOR_VERSION` makes old bookmarks show "Update the Rocket Sync bookmark from the app."

The collector tests use a fake `fetch`; nothing in the test suite contacts Tracker Network.

## README screenshots

The pictures in `docs/images/` are taken from `npm run demo` with headless Chromium in a window 1440 px wide, using the Playwright already installed, once the fonts have loaded and the load-in has finished. They show demo data only, with the optional panels switched off (`rocket.extras.off` set to `all` in `localStorage` before the page loads); retake them when the look of the dashboard changes.

| Picture          | Shows                                                                                                    |
| ---------------- | -------------------------------------------------------------------------------------------------------- |
| `dashboard.png`  | The full page as it opens (3v3, 3M, line)                                                                |
| `compare.png`    | The top of the chart panel: compare mode, 6M, the pointer on a day when all three playlists have a point |
| `candles.png`    | The chart panel: 2v2, 3M, weekly candles, MA 30 on                                                       |
| `drawer.png`     | A window 1000 px high, scrolled to the records, with the day panel open on the last day                  |
| `population.png` | The Where you stand panel, 2v2                                                                           |
| `playstyle.png`  | The Playstyle panel                                                                                      |
