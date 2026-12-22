# Rocket

A local dashboard for one Rocket League player. It keeps a daily rating history for each playlist and reads it the way a market chart reads a price: change over a week, a month, a quarter and a year, candles, moving averages, drawdown from the peak, records, seasons, and where you stand among all players. The look is an arena at night: blue against orange, hexagons and neon.

It runs on your own computer and nothing leaves it. It holds no data about anyone until you sync your own, and a built-in demo player shows what it looks like.

![The dashboard for the demo player: the report of the latest sync, a ticker of every playlist, the current rating with its rank badge, boost gauge and form guide, change tiles, a headline, the rating chart with events and a navigator, the indicator chart, records, achievements, a calendar of every day, a career chart over a shelf of past seasons, where the player stands among all players, playstyle, where the season's matches went, and lifetime totals with rates per match](docs/images/dashboard.png)

![The three main playlists compared on one chart, as change in rating since the start of the visible range, with a row above the plot giving each value on the day under the pointer](docs/images/compare.png)

![Weekly candles with an active-days histogram and a 30 point moving average, for the demo player's 2v2 playlist](docs/images/candles.png)

![The day panel: one day's rating, rank, change, matches with wins and losses, and lifetime changes with rates per match, opened from the calendar](docs/images/drawer.png)

![Where you stand: the demo 2v2 playlist's players by tier and division as a curve in tier colours, the player's place marked on it with faint dots for earlier syncs, and the share of players below beside Tracker's own figure](docs/images/population.png)

![Playstyle: a radar of goals, assists, saves, shots, MVPs and shooting % per match, the last 30 days against the long run, with a table of the rates and a trend line for each](docs/images/playstyle.png)

## What it shows

Up is blue and down is orange everywhere.

**At a glance**

- **Session report.** After each sync, a card says what changed since the sync before: per playlist the rating change, matches, wins and losses, rank change and streak, and the lifetime counts that moved. Close it and it stays closed until the next sync; the sync list in the setup panel reopens the report of any sync.
- **Ticker.** Every playlist with its rating, latest change and current streak. Click one to select it. It stops when you point at it and has a pause button.
- **Playlist tabs.** 1v1, 2v2 and 3v3, and a menu for the other playlists that have data. The choice is kept in the address (`?p=11` for 2v2).
- **Current rating.** The rating at display size with its rank badge, your place among players (`Top 4%`), the current winning or losing streak, and a short headline on what stands out. A boost-style gauge shows how far the rating sits between its tier and the next; it is an estimate from your own history.
- **Form guide.** The last ten results as a row of W and L pips under the rank, when Tracker listed them.
- **Change tiles.** Change over 7, 30, 90 and 365 days, drawdown from the highest point, and the all-time peak. A dagger marks a change counted from the first point because the history is shorter than the period.

**Charts**

- **Rating chart.** A line, weekly candles or monthly candles over 1 month to all time, with a navigator strip that sets the range by dragging.
  - Overlays: 7 and 30 point moving averages, Bollinger bands, tier floors (the rating at which each rank begins), season markers, and markers for rank up, rank down and a new high.
  - A band along the bottom is coloured by tier over time.
  - Time at rating draws how many days the rating spent in each 10-point band, with the share of days in each tier under the chart. It needs 14 days in view.
- **Compare.** 1v1, 2v2 and 3v3 on one chart, as change since the start of the visible range.
- **Indicator chart.** A choice of drawdown, matches played, daily change, percentile, or win rate over the last 30 days. It follows the rating chart's range and shares its crosshair.
- **Day panel.** Click a point or a calendar cell for that day's rating, rank, change, matches with wins and losses, and lifetime changes per match. Wins and losses come from the match results Tracker lists, from your lifetime wins when only one playlist was played, or are estimated from the rating change; the panel says which.

**History**

- **Records.** Best and worst day, longest rise, deepest drawdown with the time it took to recover, and the highest rating. Each moves the chart to its day.
- **Achievements.** Marks earned once, each with the day it was first earned: every tier reached, feats such as 100 points in a month or a peak won back, and lifetime counts. The ones still open say how far along they are.
- **Calendar.** One hexagon per day for the last 12 months, coloured by that day's change.
- **Seasons.** A career chart of every season's final rating, peak and matches, over a shelf of season cards. A switch gives the plain table.

**Profile**

- **Where you stand.** How many players sit in each tier and division of the selected ranked playlist, your place among them, and the share of players below you. Faint dots show where you stood at earlier syncs.
- **Playstyle.** Goals, assists, saves, shots and MVPs per match and shooting %, the last 30 days against the long run on a radar, and how the rating moved on days each stat was high. Lifetime totals cover every mode, so it reads only days when one ranked playlist was played, and needs 20 of them.
- **Where the time goes.** For any season, each ranked playlist's share of the matches beside its rating change.
- **Lifetime totals.** Wins, goals, assists, saves, shots, MVPs and goals per shot, each with its rate per match over the last 30 days.

**Optional panels**

Ten more panels and the mood lights can each be switched off at the foot of the page. The choice is remembered. The pictures here leave them out.

- **Character sheet.** Your playstyle as six attributes from 1 to 20 (Striker, Playmaker, Keeper, Volume, Clutch, Accuracy), the last 30 days against your own long run, with a class named after the two strongest.
- **Weekly quests.** Up to three goals for the week, Monday to Sunday, set from what you did in the weeks before: a tier to reach, a number of wins, and a rate to beat such as your shooting %. They are checked at every sync, with a line on how the week before went.
- **Experience.** Your lifetime wins as a level, where each level takes 10 more wins than the one before, and each playlist's matches this season towards the next 50.
- **Player card.** The selected playlist as a trading card: your name, rating and rank badge, the six attributes and the season's record. Save image downloads it as a picture to share.
- **Market readings.** The selected playlist read like a price chart: momentum (how stretched the latest run is), the typical size of a day's move, and the ratings where you have spent the most days below and above where you are now.
- **Splits.** Your best and worst weekday by average rating change, and how the next day played tends to go after a day of +20 or of −20.
- **Rivalry.** 2v2 against 3v3: the gap between the two ratings now, 30 days before and at its widest, and which of the three main playlists has gained the most this season.
- **Pace and projection.** Your rating change a week over the last 30 days, the range your own past four-week stretches would put you in four weeks from now, and about how long the way back to your peak is at that pace. A projection from your past, not a promise.
- **Season report card.** A grade from A to E for each playlist you have played this season, from the rating gained on the season before, the matches played and how near you stand to the season's peak. The panel states the scoring rule.
- **Year in review.** The last twelve months of the selected playlist: the rating change, your best and worst month, your longest run of rising days, the tiers you reached for the first time and the days you played.
- **Mood lights.** The background lights lean blue when the selected playlist ended the last 7 days up, and orange when it ended them down.

A day runs until 4 in the morning, so a session that goes past midnight counts to the evening it started. Days without a played match have no point but keep their place on the charts; nothing is filled in.

### Keyboard and motion

Everything works from the keyboard. `1`, `2` and `3` pick 1v1, 2v2 and 3v3; `L`, `W` and `M` show the chart as a line, weekly candles or monthly candles; `C` compares; `?` lists the keys. The calendar moves with the arrow keys, and Escape closes panels.

The background lights move slowly behind the panels; the switch in the page footer stops them. With the system's reduced-motion setting on, the page does not animate at all.

## Run it

You need Node 24 or newer. Rocket is built and used on macOS.

```bash
npm install
cp .env.example .env   # then put your platform and player name in it
npm start              # opens http://127.0.0.1:3100
```

The first start takes a little longer, because it builds the page. If Rocket is already running, `npm start` just opens it again. Ctrl-C in the terminal stops it.

To look around without syncing anything, run the demo player instead: `npm run demo`. It uses the same address, so stop one before you start the other.

### Sync your ratings

Rocket itself requests nothing from Tracker Network. You open your own profile in your browser and click a bookmark there; it reads your profile and hands it to Rocket.

1. Once: open Setup in the app and drag the **Rocket Sync** link to your bookmarks bar.
2. Click **Sync** in the app. Your Tracker profile opens in the browser.
3. Click the **Rocket Sync** bookmark on that page. The dashboard updates by itself.

If the bookmark cannot reach the app, it saves a file to your downloads folder, and the app imports it the next time you click Sync or start it. Import file in the setup panel takes a file kept anywhere else. While the app is open it asks for a sync when the last one is more than 24 hours old.

A message across the top says when a sync is waiting, is out of date or came back incomplete. Dismiss hides it until the next sync.

### If something does not work

- **The bookmark does nothing.** It works only on your own Tracker profile page, with Rocket running. If the app says the bookmark is out of date, drag the link from Setup again.
- **"This profile is not the configured player".** The bookmark was clicked on another player's page; `.env` names the one player Rocket keeps.
- **The page does not open.** Something else is using port 3100. Stop it, or set `ROCKET_API_PORT` in `.env`; the bookmark then saves a file for each sync instead of sending it.

## Privacy and data

- Everything is stored in the `data` folder beside the app (or the folder `ROCKET_DATA_DIR` names): one SQLite database and a copy of each response as it arrived. Nothing is sent anywhere.
- The server answers only on this computer, and only to its own page and to the bookmark on Tracker's site.
- The bookmark reads your own Tracker profile in your own browser, using the session you already have there.
- Choices such as a closed report, a dismissed message or the background lights switch are kept in the browser's local storage.
- To remove everything, stop Rocket and delete the `data` folder.

Ratings and match totals shown for a real player come from Tracker Network (rocketleague.tracker.network); see [data sources](docs/data-sources.md). This is an unofficial fan project, not affiliated with or endorsed by Psyonix, Epic Games or Tracker Network. Rocket League is a trademark of Psyonix LLC; its ranks appear only as plain text names. The look (badges, icons, patterns) is original artwork and the fonts are open-licence.

## Known limits

- One player, on one computer. There is no lookup of other players.
- Dark only, and built for a desktop-sized window. It has not yet been tried on a phone.
- On systems other than macOS the Sync button cannot open the browser, and the backup has not been tried.
- **Where you stand** shows for the demo player only: the bookmark does not yet collect the player counts it needs.
- Tracker Network does not serve every past season. A season it refuses stays missing from the Seasons panel, and Rocket asks for it again once a week.
- Tier floors and the gauge use published rank cutoffs, which can lag a change in the game. A rank is kept for a while below its floor, so the gauge can read 0% just after a promotion.
- Ranked 4v4 Quads has no published cutoffs: its floors and gauge, like some wins and losses, are estimates from your own history, and are labelled as such.

## Back up and restore

`npm run backup` saves everything Rocket has stored as one archive in `~/Rocket backups`, named by date and time. It works while Rocket is running, checks the archive before it keeps it, and never replaces or deletes an older one. To keep the archives somewhere else, set `ROCKET_BACKUP_DIR` in `.env`. Your `.env` file itself is not in the archive.

To restore, stop Rocket with Ctrl-C, move the current data folder out of the way and unpack the archive into a new, empty one:

```bash
mv data ~/"Rocket data before restore"   # skip this if there is no data folder
mkdir data
tar -xzf ~/"Rocket backups/rocket-2026-12-16-184005.tar.gz" -C data
npm start
```

If you set `ROCKET_DATA_DIR`, use that folder in place of `data`. Do not unpack over existing data: files of the old database would mix with the restored one.

## How it is made

Vite, React and TypeScript for the page; a small Node server with SQLite for storage; TradingView's [Lightweight Charts](https://www.tradingview.com/) for the charts, with its attribution logo shown on the chart. The maths (candles, averages, drawdown, records, estimates) is plain TypeScript with no framework in it.

## Docs

- [Architecture](docs/architecture.md)
- [Data sources](docs/data-sources.md)
- [Development](docs/development.md)
- [Standards](docs/standards.md)
- [Dependencies](docs/dependencies.md)
- [Decision records](docs/adr)
- [Changelog](CHANGELOG.md)
- [How it is built](docs/ai-workflow.md)

## Licence

MIT. See [LICENSE](LICENSE). Third-party notices are in [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).
