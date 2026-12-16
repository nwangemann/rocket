# Architecture

One package: a Vite and React page, and a small Node server that stores data in SQLite.

## Layers

- `src/core/`: pure TypeScript with no React, DOM or Node imports. It runs in the browser and under Node directly.
- `src/ui/`: React components.
- `server/`: the API and database, run as TypeScript by Node 24 (erasable syntax only, relative imports with `.ts` extensions, no `@/` alias).
- `src/collector/`: the bookmarklet source, browser code that imports nothing from outside its folder.
- `migrations/`: SQL applied in name order at server start.
- `fixtures/tracker/`: synthetic response shapes for `DemoPlayer`, used by tests.

## Core modules

- `src/core/tracker/constants.ts`: playlist, tier and division names, and `seasonLabel`.
- `src/core/tracker/types.ts`: the row types, one per database table.
- `src/core/tracker/parse.ts`: `parseProfile`, `parseHistory` and `parseSeasonSegments`, from unknown JSON to typed rows.
- `src/core/analytics/`: pure functions over a daily series (`DailyPoint[]`, in `types.ts`), one file each. Dates are `YYYY-MM-DD` strings with UTC arithmetic only (`dates.ts`).
  - `periodDelta(points, days | 'all', asOf)`: change over a period, with a `partial` flag when the series starts too late.
  - `candles(points, 'week' | 'month')`: ISO-week or calendar-month candles with active-day counts.
  - `sma(points, n)`, `ema(points, n)`, `bollinger(points, n, k)`: moving averages and bands, aligned with the points.
  - `drawdown(points)`: per-point distance below the running peak, and a summary.
  - `tierFloors(points)`: the lowest rating seen in each tier.
  - `tierProgress(rating, tierId, floors)`: 0 to 1 between this tier's floor and the next tier's, or null when either is unknown.
  - `dailyChanges(points)`: `{ date, change, gapDays }` for every point after the first.
  - `relative(points, fromDate)`: `{ date, value }` for each point from `fromDate`, as its rating minus the rating of the first point at or after `fromDate` (compare mode).
  - `records(points)`: best and worst day, longest run of rising points, deepest drawdown with its recovery, and the highest rating with its first date (ties go to the earlier day).
  - `rankEvents(points)`: `{ date, kind: 'up' | 'down' | 'high', tierId, divisionId }` for each change of `tierId * 4 + divisionId` from the previous point, and for each rating above every earlier rating (not for the first point).

## Database

SQLite through `node:sqlite` ([ADR 2](adr/0002-sqlite.md)). `migrations/001_init.sql` creates six tables: `sync` (one row per sync), `snapshot` (one row per playlist per sync), `lifetime` (one per sync), `history_point` (Tracker's daily history, upserted), `season_result` (season-end numbers, upserted) and `all_time_peak` (replaced each sync). Times are ISO 8601 UTC text and dates are `YYYY-MM-DD`.

- `server/db.ts`: `openDb(path)` opens a file or `:memory:`, turns on foreign keys and applies pending migrations; `transaction(db, work)`.
- `server/ingest.ts`: `ingest(db, payload, via, rawRoot, options)` checks the body (400 on a malformed one) and the player (422 when the profile's handle is not the configured one), writes the raw payload files (`server/raw.ts`), then stores everything in one transaction. A season that came back empty is stored as one `season_result` row with playlist id -1, so it is not requested again.
- `server/raw.ts`: `writeRaw` and `readRaw` for the raw folders, one per sync, named after the receive time with `:` as `-` (a second sync of the same millisecond gets `_2`). Files are gzipped compact JSON; plain `.json` is read too. An unchanged history is kept once and referred to by folder name, so a raw folder may need an earlier one.
- `server/series.ts`: `dailySeries(db, playlistId)` builds the daily series: Tracker's history points, with the last sync of each local date laid over them (the sync point wins) and null ratings left out; `seasonMarkers(db)` gives the first local date each season was seen in a sync.

## Testing

Vitest for unit tests next to the code, Playwright for browser tests against the production build. See [development](development.md).

## Server

`server/config.ts` reads `.env` and the demo flag. `server/routes.ts` builds the Fastify app (`buildApp`) from injected dependencies: the database, the config, a clock and the function that opens a browser. `server/overview.ts` holds the read queries for `/status`, `/overview` and `/lifetime` and the missing-season query for `/sync/plan`; `server/series.ts` builds the daily series. `server/rebuild.ts` replays the raw folders into a fresh database. The response types are in `src/core/api/types.ts`, shared with the UI.

The demo generator is in `src/core/demo/generate.ts` (pure); `server/seed.ts` writes its rows into the database.

## Collector

`src/collector/` is the bookmarklet and imports nothing from outside its folder. `collect(env)` reads the profile, history and sessions from the open Tracker page, asks `/sync/plan` which past seasons are missing (collecting none when the server cannot be reached), reads those 300 ms apart, and POSTs the payload to `/ingest`. A failed season or history request is stored as `{ "error": … }`; a failed profile stops the sync. When the POST fails, the same payload is saved as `rocket-sync-<time>.json` for the Import file control. A 426 answer gives the update message.

## Interface shell

`src/api.ts` holds the typed fetch helpers. `src/ui/App.tsx` reads `/status` through `useStatus` (on load, every 10 minutes, and every 3 seconds while a sync is pending) and renders the header, the banner and the setup panel. What the banner says, the "last synced" text and the once-per-page automatic sync prompt are pure functions in `src/ui/statusLogic.ts`. Demo mode shows a "Demo data" badge in place of the sync controls. Without `ROCKET_PLAYER` the page tells the user to create `.env`. The bookmark link is set on the element directly, because React refuses `javascript:` URLs as a prop.

## Dashboard

`src/ui/Dashboard.tsx` reads `/overview` and `/series?playlist=<id>` through `useLoad` (which drops an answer that belongs to an older request) and shows the playlist tabs and the summary tiles. `PlaylistTabs` is a tablist for 1v1, 2v2 and 3v3 with arrow-key movement, plus a "More" select for other playlists that have data; the choice is kept in the address as `?p=<id>` (3v3, the default, leaves it out). What each tile says is a pure function, `buildTiles` in `src/ui/tilesLogic.ts`: periods count back from the date of the last point, a period the history does not cover is marked with a dagger, and fewer than two points show dashes for the changes.

## Charts

`lightweight-charts` 5 draws the rating chart. `ChartPanel` holds the range, mode (line, weekly candles, monthly candles) and overlay state; `RatingChart` owns one chart instance for its whole life (created on mount, removed on unmount). When the data or a toggle changes it rebuilds the series on that instance: the rating line, optional 7 and 30 point moving averages, tier floors as dashed price lines in the tier family colour, with the tier name written on the line (a small plug-in in `chartPrimitives.ts`, so the price axis keeps only its own ticks; floors are estimated from the player's own history), and season markers placed on the first point on or after the date the season was first seen. The range buttons only set the visible time range from the last point; the series always holds the full history. The library's attribution logo stays on. What the chart is given (range arithmetic, moving-average lines, marker placement, the text alternative) is in `src/ui/chartData.ts`, with unit tests.

In candle modes the main series is the candles with a histogram of active days in the bottom fifth of the pane; the moving averages, the 20-point Bollinger bands (two standard deviations), the tier floors and the season markers work in every mode. The new series are added before the old ones are removed, and the visible time range is put back afterwards, because bar positions move when the series change. `DrawdownChart` draws the distance below the running peak as an area under zero in a second chart instance with the same price-scale width; `linkCharts` keeps the two time axes on one range (panning or zooming either moves the other) with a guard against the two updating each other forever. Only the main chart carries the attribution logo.

The main chart in line mode is an area series (a soft blue gradient under the line) with a blurred copy of the line drawn behind it by the same plug-in file. Candles are blue for up and orange for down. Both charts share one crosshair and one tooltip: each reports the day under the mouse to `ChartPanel`, which hands it to the other chart (`setCrosshairPosition`, with a guard so the programmatic move is not reported back) and to `ChartTooltip`. The tooltip shows the date, rating, change from the previous point (from the open on a candle), the rank with a small badge and, on candles, the high and low. It sits beside the crosshair, on the side of the pane the rating line does not run through. Two more plug-ins draw on the main series. Event markers (the Events toggle, on by default) come from `rankEvents` in `src/core/analytics`: a blue triangle for a rank up, an orange one for a rank down, and a yellow diamond for a new all-time high in the series; `rankEvents` reports every change of `tierId * 4 + divisionId` from the previous point, but only changes of tier are drawn (`tierChangeEvents`); the tooltip and the day drawer still list division moves. Season starts are drawn by their own plug-in (an arrow and the season name, the name kept inside the plot), and no event mark is drawn within 44 pixels of one. A kind is thinned to one marker per 16 pixels so a busy stretch stays readable, and on candles each kind appears once per candle. The rank journey ribbon is a 6 pixel band along the bottom of the plot, coloured by tier family over time (runs come from `ribbonRuns`). Both work in every chart mode; the data they draw is built in `src/ui/eventData.ts`. The navigator (`Navigator.tsx`) is an overview strip of the whole series under the main chart, lined up with the plot (the price scale's width is left empty on its right). Its window is the main chart's visible time range: it listens to the chart's range changes, so the range buttons, panning and zooming move it, and moving or resizing the window sets the range on the main chart, which the drawdown chart follows. Dragging the window slides it, dragging an edge resizes it (at least 7 days), and a click on the strip outside it centres the window there. It is one focus stop with the slider role: the arrow keys slide it by a tenth of its length, shift with an arrow resizes it from the right edge, Home and End jump to the ends. Moving the window by hand leaves the range buttons with none pressed. The positions are calendar days from the first point; the arithmetic is in `navigatorLogic.ts`, with unit tests. It is HTML and SVG rather than a second chart so it can sit exactly under the plot.

Compare mode (the Compare toggle, or the `C` key) swaps the main chart for `CompareChart.tsx`: the 1v1, 2v2 and 3v3 series on one chart, each in its own line colour (blue, yellow and purple; orange stays free because it means down everywhere else), as change in rating since the left edge of the view, so every line crosses zero there. Moving the view (range buttons, panning, the navigator) re-bases the lines; points before the left edge stay, below or above zero. The base comes from `relative` in `src/core/analytics`, and the data and tooltip rows are built in `src/ui/compareData.ts`. The other playlists are fetched once with `/series` and the chart keeps the range buttons and the navigator; the drawdown chart, overlays and event markers belong to one playlist and are left out while comparing. `src/ui/shortcuts.ts` maps keys to actions and ignores keys meant for text fields.

The ticker (`Ticker.tsx`, data in `tickerLogic.ts`) sits above the playlist tabs: every playlist with data as `3V3 1,021 ▲ 12` (rating and change since the previous point), scrolling like a market ticker; an item selects its playlist. It loops two identical halves with a CSS animation and the second half is hidden from assistive technology and the Tab key. It stops while the pointer is over it, while anything in it has focus, and with its pause button. Under `prefers-reduced-motion` it does not move: it is a plain row that scrolls by hand, with no pause button. The records panel (`RecordsPanel.tsx`, `recordsLogic.ts`) lists the five results of `records` in `src/core/analytics` (best and worst day, longest run of rising points, deepest drawdown with its recovery time, highest rating); each is a button that moves the main chart to that day: the view keeps its width and centres on the day, the range buttons let go, and the crosshair and tooltip are pinned on both charts until the pointer moves over one.

The seasons panel (`SeasonsPanel.tsx`) shows the selected playlist's past seasons as a horizontal shelf of cards (`SeasonShelf.tsx`: badge, final rating, change on the season before, rank, peak, matches; newest first, scroll-snapped, with arrow buttons, and the row is a keyboard stop so the arrow keys scroll it). The Table toggle swaps the shelf for the plain table (`SeasonsTable.tsx`), kept for screen readers and dense reading. Keyboard shortcuts are mapped in `src/ui/shortcuts.ts` and handled by `Dashboard.tsx`: `1`, `2`, `3` select 1v1, 2v2, 3v3; `L`, `W`, `M` pick line, weekly or monthly candles (and leave compare mode); `C` toggles compare; `?` opens the shortcuts list (`ShortcutsSheet.tsx`, a modal dialog that returns focus to what had it), which a Keys button also opens. Keys are ignored with a modifier, in text fields and while a dialog is open. The chart type, compare mode and the Table toggle live in `Dashboard.tsx`, so they survive a change of playlist.

The day drawer (`DayDrawer.tsx`) opens from a click on either chart (`subscribeClick`, snapped to the nearest point). It is a modal `<dialog>` as a side panel: the page behind it is inert, Escape or a click on the backdrop closes it, focus moves to its close button on open and goes back to the chart on close (the chart area takes focus programmatically). Previous day and next day, or the left and right arrow keys, step between the points of the series. It shows the rating with its badge and rank, the change from the previous point and the gap in days, rank events of the day, the matches played since the previous sync point (when both points come from syncs in the same season), and the lifetime changes (goals, saves, assists, shots, wins, MVPs) since the previous sync, which need a sync on the day and an earlier one. The numbers come from `dayDetails` in `src/ui/dayLogic.ts`, `dailyChanges` in `src/core/analytics` and `GET /lifetime`, with unit tests. For keyboard use the chart canvas itself is not a control; the calendar heatmap opens the same drawer from its cells.

The calendar heatmap (`Heatmap.tsx`, arithmetic in `heatmapLogic.ts`, unit tested) is an SVG of pointy-top hexagons in a honeycomb: a column per week (Monday first) and a row per weekday, one cell for each of the 365 days ending at the last point. A day with a point is blue when the rating rose since the previous point and orange when it fell, with opacity from 0.22 to 1 by the size of the change against the 90th percentile of all the changes (never below 8 points); a day with no point is an empty outline, and the first point is a neutral cell. The legend names the point value of full colour. The grid has the grid role with row and gridcell roles and one tab stop (the last day, then the last focused cell); the arrow keys move a week sideways or a day up and down, Home and End jump to the first and last day, Enter or Space or a click opens the day drawer for a day with a point, and focus returns to the cell when the drawer closes. A line under the grid reads the day under the pointer or focus.

Where the crosshair goes and what the tooltip says are plain functions in `src/ui/crosshair.ts`, with unit tests.

## Seasons and lifetime

`SeasonsTable` shows the selected playlist's rows of `/overview`'s season results, newest first, as a table with a caption and column and row headers; `LifetimeTiles` shows the latest lifetime totals with goals per shot. The text of both (missing numbers as a dash, thousands separators, the goal rate) is produced by pure functions in `src/ui/seasonsLogic.ts`.

## Theme

`src/ui/theme/tokens.css` holds the design tokens as CSS custom properties (surfaces, text, blue for up, orange for down, boost yellow, tier family colours, the skew angle, the corner cut) and `src/index.css` the page styles on top of them. The page background is the dark surface with a faint hexagon pattern (one inline SVG) and two soft glows. `Panel` draws a panel with its top-left and bottom-right corners cut: an outer element carries the hover glow and an inner frame carries the clip-path and the 1px border. `Button` (also used for tabs) and `Choice` (a radio button or checkbox drawn as a chip) are parallelograms whose labels are skewed back upright. The two fonts, Barlow Condensed and Inter, come from Fontsource packages and are bundled; nothing is requested from a font host. `src/ui/chartTheme.ts` repeats the token colours as literal strings for the charts. See ADR 3 for the originality rules.

## Rank badges

`RankBadge` draws a rank as original SVG: a hexagon shield with a two-stop gradient in the tier family's colour, one to three chevrons for I to III, a star for Supersonic Legend, a dash for unranked, and four pips under the shield lit up to the division. It comes in three sizes (`sm`, `md`, `lg`) and is an image with a text alternative such as "Diamond III, Division II", or hidden from screen readers where the same rank is written next to it (the tiles and the seasons table). Which family, chevrons and pips a tier gets, and its label, are pure functions in `src/ui/rankBadge.ts`. `/?gallery=badges` shows all 23 tiers and the four divisions for review.

## Hero and tiles

The first tile is shown as a hero (`Hero.tsx`): the rating at display size, the tier and division, the rank badge and the boost gauge. The gauge (`BoostGauge.tsx`, geometry in `gauge.ts`) is a 270 degree arc, blue to boost yellow, showing `tierProgress`: how far the rating sits between its tier's estimated floor and the next tier's. Floors are estimated from the player's own history, so the arc is left out when either floor is unknown. The six other tiles sit beside the hero; a change tile has an arrow and a coloured top edge, blue for up and orange for down. Whole numbers in the hero and the tiles count up from zero over 600 ms (`countUp.ts`, `useCountUp.ts`); the text for screen readers is the final value, and with `prefers-reduced-motion: reduce` the value shows at once and the gauge and tile transitions are off.

### Motion, transitions and loading

- **Load-in.** On the first load the ticker, playlist bar, hero, tiles, chart, records, calendar, seasons and lifetime tiles fade and rise 8 px in that order, 40 ms apart (`rise` in `src/index.css`). `main.tsx` puts `data-intro` on the page and takes it off after 2.5 seconds, so a later change of playlist does not replay it.
- **Change of playlist.** Where the browser has the View Transitions API (`viewTransition.ts`), `Dashboard.tsx` runs the change inside a view transition: the old picture stays until the new playlist's data is on the page (at most 1.5 seconds), then the two cross-fade over 220 ms. Without the API, the change is instant.
- **Reduced motion.** Under `prefers-reduced-motion: reduce` there is no load-in, no view transition, no count-up, no drawer slide and the ticker does not move (a global rule in `index.css` turns every animation and transition off as a backstop). The only thing that runs without being asked is the ticker, which stops on hover, on focus and with its pause button.
- **No layout shift.** The page does not move while it loads: the dashboard area reserves a screen of height before its data arrives, the ticker keeps its height while empty, the two background glows are fixed to the window, and the display fonts are preloaded (`index.html`).
- **Accessibility.** The chart containers are `figure` elements with a text summary as their name (a chart that holds the library's attribution link cannot be an `img`). Ticker items read as "3V3 1,058 up 6".
