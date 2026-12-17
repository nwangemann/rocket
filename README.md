# Rocket

A local dashboard for one Rocket League player. It keeps a daily rating history for each playlist and explores it the way a market chart works: change over 7, 30, 90 and 365 days, weekly and monthly candles, moving averages, bands, drawdown from peak, rank events, a calendar of every day, records, and a table of past seasons. The look is an arena at night: blue against orange, hexagons and neon.

It runs on your own computer and nothing leaves it. It holds no data about anyone until you sync your own, and a built-in demo player shows what it looks like.

![The dashboard for the demo player: the report of the latest sync, a ticker of every playlist, the current rating with its rank badge and boost gauge, change tiles, a headline, the rating chart with events and a navigator, the indicator chart, records, a calendar of every day, a career chart over a shelf of past seasons, where the player stands among all players, playstyle, where the season's matches went, and lifetime totals with rates per match](docs/images/dashboard.png)

![The three main playlists compared on one chart, as change in rating since the start of the visible range, with a row above the plot giving each value on the day under the pointer](docs/images/compare.png)

![Weekly candles with an active-days histogram and a 30 point moving average, for the demo player's 2v2 playlist](docs/images/candles.png)

![The day panel: one day's rating, rank, change, matches with wins and losses, and lifetime changes with rates per match, opened from the calendar](docs/images/drawer.png)

![Where you stand: the demo 2v2 playlist's players by tier and division as a curve in tier colours, the player's place marked on it with faint dots for earlier syncs, and the share of players below beside Tracker's own figure](docs/images/population.png)

## What it shows

- **Session report** above the ticker after each sync: per playlist the rating change, matches, wins and losses, rank change and streak, and the lifetime counts that moved with their rate per match. Close it, or press Escape, and it stays closed until the next sync; the Report button on each row of the setup panel's sync list opens the report of that sync.
- **Ticker** of every playlist with its rating and latest change; click one to select it. It stops when you point at it or focus it, and has a pause button.
- **Playlist tabs** for 1v1, 2v2 and 3v3, and a menu for the other playlists that have data. The choice is kept in the address (`?p=11` for 2v2).
- **Current rating** at display size with a rank badge, where it stands among players, the current winning or losing streak, a boost-style gauge for how far the rating sits between its tier and the next (an estimate) and a short headline on what stands out, and tiles for change over 7, 30, 90 and 365 days, drawdown from the highest point, and the all-time peak. Up is blue and down is orange everywhere. A dagger marks a change that counts from the first point because the history is shorter than the period.
- **Rating chart** with range buttons (1M, 3M, 6M, 1Y, All), line, weekly candles or monthly candles, 7 and 30 point moving averages, Bollinger bands, tier floors (the lowest rating seen in each tier, estimated from your own history), season markers, rank-up, rank-down and new-high markers, and a band along the bottom coloured by tier over time. A navigator strip under it sets the visible range by dragging. Time at rating (on by default) draws how many days the rating spent in each 10-point band at the right edge of the chart, with the share of days in each tier under it; it needs 14 days in view.
- **Compare** (button or the C key) overlays 1v1, 2v2 and 3v3 as change since the start of the visible range.
- **Indicator chart** under it: a choice of drawdown (how far the rating is below its highest point so far), matches played between syncs, daily rating change, percentile, or win rate over the last 30 days (partly estimated, see the day panel). It follows the main chart's range and shares one crosshair and tooltip with it. A choice with nothing to show says "Needs syncs".
- **Day panel**: click a point or a calendar cell for that day's rating, rank, change, matches with wins and losses, and lifetime changes (also per match), with previous and next day. Wins and losses come from the match results Tracker lists, from your lifetime wins when only one playlist was played since the sync before, or otherwise are estimated from the rating change; the panel says which.
- **Records**: best and worst day, longest rise, deepest drawdown and how long recovery took, highest rating. Each moves the chart to its day.
- **Calendar**: one hexagon per day for the last 12 months, coloured by that day's change.
- **Seasons** as a career chart (final rating, peak and matches of every season) over a shelf of cards for the selected playlist (a Table switch gives the plain table) and **lifetime totals** (wins, goals, assists, saves, shots, MVPs, goals per shot), each count with its rate per match over the last 30 days.
- **Where you stand**: how many players sit in each tier and division of the selected ranked playlist, where you are among them, and the share of players below you beside Tracker's own figure. Faint dots show where you stood at earlier syncs. It appears once a sync has brought these counts.
- **Playstyle**: goals, assists, saves, shots and MVPs per match and shooting %, the last 30 days against the long run on a radar, and how the rating moved on days each stat was high. Lifetime totals cover every mode, so it reads only days when one ranked playlist was played, and needs 20 of them.
- **Where the time goes**, above the lifetime totals: for the current season or any past one, each ranked playlist's share of the matches beside its rating change over the season and per match.

A day runs until 4 in the morning, so a session that goes past midnight counts to the evening it started. Days without a played match have no point but keep their place on the charts; nothing is filled in. "Active days" means days with a point, not calendar days.

### Keyboard

Everything works from the keyboard. `1`, `2` and `3` pick 1v1, 2v2 and 3v3; `L`, `W` and `M` show the chart as a line, weekly candles or monthly candles; `C` compares; `?` lists the keys. The calendar moves with the arrow keys, and Escape closes panels. Motion respects the system's reduced-motion setting: with it on, the page does not animate and the ticker stays still.

## Status

The dashboard works with the demo player. It is dark only and built for a desktop-sized window; it has not yet been tried on a phone. Syncing your own ratings needs the bookmark described below. Tracker Network does not serve every past season to the page: a season it refuses stays missing from the Seasons panel, and Rocket asks for it again once a week.

## How it gets data

Tracker Network refuses scripts, so data is collected in your own browser: you click Sync in the app, then click a bookmark on the Tracker page that opens. The bookmark sends your ratings to the app on your computer. See [data sources](docs/data-sources.md).

Ratings and match totals shown for a real player come from Tracker Network (rocketleague.tracker.network). This is an unofficial fan project, not affiliated with or endorsed by Psyonix, Epic Games or Tracker Network. Rocket League is their trademark; its ranks appear only as plain text names. The look (badges, icons, patterns) is original artwork and the fonts are open-licence.

## Stack

Vite, React and TypeScript for the page; a small Node server with SQLite for storage; TradingView's [Lightweight Charts](https://www.tradingview.com/) for the charts, with its attribution logo shown on the chart.

## Run it

You need Node 24 or newer.

```bash
npm install
cp .env.example .env   # then put your platform and player name in it
npm start              # opens http://127.0.0.1:3100
```

The first start takes a little longer, because it builds the page. If Rocket is already running, `npm start` just opens it again. Ctrl-C in the terminal stops it.

To look around without syncing anything, run the demo player instead: `npm run demo`. It uses the same address, so stop one before you start the other.

To sync, drag the Rocket Sync link from the app's setup panel to your bookmarks bar, click Sync in the app, then click the bookmark on the Tracker page that opens. If the bookmark cannot reach the app, it saves a file to your downloads, which the app imports by itself the next time you click Sync or start it; Import file in the setup panel takes a file kept anywhere else. The app also asks for a sync when the last one is more than 24 hours old and it is open.

## Back up and restore

`npm run backup` saves everything Rocket has stored (the database, the synced files and the imported files) as one archive in `~/Rocket backups`, named by date and time. It works while Rocket is running, checks the archive before it keeps it, and never replaces or deletes an older one. To keep the archives somewhere else, set `ROCKET_BACKUP_DIR` in `.env`. Your `.env` file itself is not in the archive.

To restore, stop Rocket with Ctrl-C, move the current data folder out of the way and unpack the archive into a new, empty one:

```bash
mv data ~/"Rocket data before restore"   # skip this if there is no data folder
mkdir data
tar -xzf ~/"Rocket backups/rocket-2026-12-16-184005.tar.gz" -C data
npm start
```

If you set `ROCKET_DATA_DIR`, use that folder in place of `data`. Do not unpack over existing data: files of the old database would mix with the restored one.

## Docs

- [Development](docs/development.md)
- [Architecture](docs/architecture.md)
- [Standards](docs/standards.md)
- [Data sources](docs/data-sources.md)
- [Dependencies](docs/dependencies.md)
- [How it is built](docs/ai-workflow.md)

## Licence

MIT. See [LICENSE](LICENSE). Third-party notices are in [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).
