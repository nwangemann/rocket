# Changelog

## Unreleased

- Project scaffold: Vite, React and TypeScript, checks, rank and playlist constants.
- Parsers for the profile, history and season responses.
- Series maths: period change, candles, moving averages, Bollinger bands, drawdown and tier floors.
- SQLite storage and ingest of a sync, with the daily series read back from it.
- Local API: status, sync start and plan, ingest, import, series and overview, with demo mode and a rebuild from the stored raw files.
- Seeded demo data for a synthetic player.
- The Rocket Sync bookmarklet and its build.
- App shell: header with sync controls and last-sync time, banner for pending, stale and failed syncs, setup panel with the bookmark link and file import, automatic prompt when the last sync is over 24 hours old.
- Playlist tabs (1v1, 2v2, 3v3 and a select for the others) and summary tiles: current rating, 7-day, 30-day, 90-day and 1-year change, drawdown from peak and all-time peak.
- Rating line chart with range buttons (1M, 3M, 6M, 1Y, All), 7 and 30 point moving averages, tier-floor lines and season markers.
- Weekly and monthly candles with an active-days histogram, Bollinger bands, and a drawdown chart that shares the main chart's time range.
- Seasons table for the selected playlist, lifetime totals, keyboard and screen-reader pass on tabs, range buttons, chart types and toggles, README with demo screenshots.
- Chart skin: gradient area and glow under the rating line, tier floors in tier colours, and one shared crosshair and tooltip across the rating and drawdown charts.
- Rank events (up, down, new high) and a rank journey ribbon on the rating chart, with an Events toggle.
- Navigator strip under the rating chart: a draggable, resizable window that sets the visible range, follows the range buttons and works from the keyboard.
- Day drawer: click a point on either chart for that day's rating, rank, change, matches and lifetime changes, with previous and next day, Escape and focus return. New `GET /lifetime` route.
- Calendar heatmap: one hexagonal cell per day for the last 12 months, coloured by the day's change, with a legend, keyboard movement and a click or Enter that opens the day drawer.
- Compare mode: 1v1, 2v2 and 3v3 on one chart as change since the left edge of the view, from a button or the C key.
- Records panel (best and worst day, longest rise, deepest drawdown and recovery, highest rating) that moves the chart to each day, and a ticker of every playlist with its latest change.
- Season shelf (cards with a Table toggle for the plain table) and keyboard shortcuts for playlist, chart type, compare and a list of keys.
- Rank markers show tier changes only; season labels stay inside the plot; background glows no longer show an edge; demo seasons last about 90 days.
- Load-in sequence, cross-fade between playlists, reduced-motion handling, a layout-shift free load and an accessibility scan with no violations.
- Raw files are gzipped, an unchanged history is stored once, two syncs in the same millisecond keep separate folders, and `ROCKET_DATA_DIR` moves the data folder.
- A day now runs until 04:00, so play after midnight counts to the evening before.
- An imported file counts for the day it was collected, a file imported twice is recognised, and an older file never replaces newer data.
- A sync that came back thin or partly failed says so in a banner: no ratings, a shortened history, missing lifetime totals or failed requests. New `GET /syncs` route.
- A sync file the bookmark saved to `~/Downloads` (or `ROCKET_DOWNLOADS`) is imported at start and while a sync is pending, then moved to `data/imported/`. A file that cannot be imported stays, and a banner says why.
- When Rocket refuses a sync, the bookmark shows the reason and saves no file.
- The setup panel lists past syncs: when, what each brought, what was missing, and gaps of more than a day.
- The page reads its data in one request, `GET /dashboard` (in place of `/series`, `/overview` and `/lifetime`), and changes playlist without another. Changing playlist quickly no longer reports an error.
- The charts have a calendar time axis: every day, week or month has its place, also without a point, and the pointer reads the nearest point there. Moving averages and bands stop where more than 14 days have no point. The navigator is exact to the day in every chart type.
- `npm start` and `npm run demo` run one process on `http://127.0.0.1:3100`: the server also serves the built page, builds it first when it is out of date, and opens it in the browser (`ROCKET_OPEN=0` stops that). A second start opens the Rocket that is already running, and says so when the port is taken by another program or by the other mode. `npm run dev` and `npm run dev:demo` run the server with Vite for development.
- `npm run backup` writes the database, the raw files and the imported files to one archive in `~/Rocket backups` (or `ROCKET_BACKUP_DIR`), also while Rocket is running. It checks the archive by unpacking it, and never replaces or deletes an older one.
- The hero shows where the rating stands among players (`Top X%`) and the current run of wins or losses, which the ticker shows too.
- A headline in the hero says what stands out, such as a new highest rating or the 30-day change.
- The day drawer leaves matches unknown when a new season began since the previous sync, even if the new count is higher.
