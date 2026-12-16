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
