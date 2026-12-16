# Development

How to check and work on rocket. To run it, see the [README](../README.md#run-it).

## Check it

```bash
npm run check      # types, lint, formatting, unit tests, docs
npm run test:e2e   # production build in headless Chromium, including an accessibility scan (axe) of the main views and a layout-shift check of the load
```

The Husky pre-commit hook runs `npm run check`, and commitlint enforces Conventional Commits. A GitHub Actions workflow (`.github/workflows/check.yml`) runs the same checks and the browser tests for anyone who hosts the repository.

`check` also reads the README and fails on development detail there: that belongs in this file.

## Ports

| Use                          | Port |
| ---------------------------- | ---- |
| Vite dev server              | 5180 |
| Build preview and Playwright | 4190 |
| API server                   | 3100 |
| API server in browser tests  | 3190 |

## Tests never touch Tracker Network

Unit and browser tests use the synthetic files in `fixtures/` and generated demo data only. Nothing in the test suite or the scripts contacts tracker.gg or tracker.network.

## Configuration

Copy `.env.example` to `.env` (git-ignored) and set the platform and player name. Optional settings: `ROCKET_API_PORT` (3100), `ROCKET_DATA_DIR`, which moves the whole `data/` folder (databases, raw files and imported files), and `ROCKET_DOWNLOADS`, the folder where saved sync files are looked for (`~/Downloads`). In both folders `~/` and paths relative to the project work.

## Running

```bash
npm start          # API (127.0.0.1:3100) and Vite (5180) together, real data in data/rocket.db
npm run demo       # the same with ROCKET_DEMO=1: data/demo.db, no sync controls
npm run seed:demo  # recreates data/demo.db from the seeded generator
npm run rebuild    # drops data/rocket.db and replays data/raw/ in order
```

Vite proxies `/api` to the API port (`ROCKET_API_PORT`, read from the environment, then `.env`). The browser tests start the API in demo mode on port 3190 and a Vite preview on 4190 that proxies to it.

## API

All routes are under `/api` and answer JSON. The server listens on 127.0.0.1 only and takes bodies up to 10 MB. Errors are `{ "error": "<message>" }`.

| Route                              | Does                                                                                                                                                                                                                                                                               |
| ---------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `GET /status`                      | Demo flag, configured player, last sync, `revision` (greatest sync id, so the page reloads after any import), `stale` (no sync in 24 hours), `pending` (started in the last 5 minutes), `warnings` about the latest sync, `importProblem` (why a saved sync file was not imported) |
| `POST /sync/start`                 | Marks a sync pending and opens the player's Tracker profile in the default browser. 409 in demo mode or without a player                                                                                                                                                           |
| `GET /sync/plan?currentSeason=<n>` | Past seasons not yet stored, and the oldest accepted collector version                                                                                                                                                                                                             |
| `POST /ingest`                     | A bookmarklet payload. 400 malformed, 409 no player configured, 413 too large, 422 wrong player, 426 old collector                                                                                                                                                                 |
| `POST /import`                     | The same handler for a downloaded payload file, dated by its `collectedAt`; `duplicate: true` when it is stored already                                                                                                                                                            |
| `GET /series?playlist=<id>`        | The daily series and season markers of one playlist                                                                                                                                                                                                                                |
| `GET /overview`                    | Latest snapshot per playlist, lifetime totals, all-time peaks, season results                                                                                                                                                                                                      |
| `GET /syncs`                       | The newest 60 syncs: what each brought, its warnings, and `gapDays` since the sync before                                                                                                                                                                                          |
| `GET /lifetime`                    | Lifetime counts of every sync, oldest first, for the day drawer                                                                                                                                                                                                                    |

Only `/sync/plan` and `/ingest` answer CORS, for `https://rocketleague.tracker.network` alone (preflight included). Every other route is same-origin. The browser is opened through an injected function, so tests never open one; demo mode never reaches it.

## Demo data

`src/core/demo/generate.ts` produces rows for every table for `DemoPlayer` from a seed: 400 days ending 2026-12-15, about 60% of days active per playlist (1v1, 2v2, 3v3, casual), a random walk of 3 to 9 rating points per match, pulled gently towards a rising trend, and a synthetic ladder (tier `t` starts at `100 + 60 t`, four divisions each). Seasons last about 90 days across the daily series, and their results follow it (final rating is the series value at the season's end, peak its maximum in that season); thirteen seasons of results in all, the earlier ones climbing gradually into the start of the series, a row for the current season that equals the latest snapshot, and the all-time peaks are included. The last 135 days (two seasons) also have sync rows; earlier days have Tracker history only, so both sources show in the series. `npm run demo` seeds `data/demo.db` when the file is missing or has no sync; the same data feeds the browser tests and README screenshots.

## The bookmarklet

The collector's source is `src/collector/` (`collector.ts` holds the logic and takes everything from an injected environment; `main.ts` wires it to the page). `npm run bookmarklet` bundles it into one minified script with Vite and writes the `javascript:` link to `src/ui/bookmarklet.generated.ts`, with the API address `http://127.0.0.1:3100/api` fixed in. The file is committed, and `npm run check` fails (`bookmarklet:check`) when it no longer matches the source: run `npm run bookmarklet` and commit the result. Raising `COLLECTOR_VERSION` together with the server's `MIN_COLLECTOR_VERSION` makes old bookmarks show "Update the Rocket Sync bookmark from the app."

The collector tests use a fake `fetch`; nothing in the test suite contacts Tracker Network.

## README screenshots

The pictures in `docs/images/` are taken from `npm run demo` with headless Chromium at 1440 px wide, full page, using the Playwright already installed. They show demo data only; retake them when the look of the dashboard changes.
