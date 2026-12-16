# Rocket

A local dashboard for one Rocket League player. It keeps a daily rating history for each playlist and charts it the way a market chart works: change over 7, 30, 90 and 365 days, weekly and monthly candles, moving averages, bands, drawdown from peak and a table of past seasons.

It runs on your own computer and nothing leaves it. It holds no data about anyone until you sync your own, and a built-in demo player shows what it looks like.

![The dashboard for the demo player: summary tiles, a rating line chart with tier floors and season markers, a drawdown chart, the seasons table and lifetime totals](docs/images/dashboard.png)

![Weekly candles with an active-days histogram and a 30 point moving average, for the demo player's 2v2 playlist](docs/images/candles.png)

## What it shows

- **Playlist tabs** for 1v1, 2v2 and 3v3, and a menu for the other playlists that have data. The choice is kept in the address (`?p=11` for 2v2).
- **Summary tiles**: current rating and rank, change over 7, 30, 90 and 365 days, drawdown from the highest point, and the all-time peak. A dagger marks a change that counts from the first point because the history is shorter than the period.
- **Rating chart** with range buttons (1M, 3M, 6M, 1Y, All), line, weekly candles or monthly candles, 7 and 30 point moving averages, Bollinger bands, tier floors (the lowest rating seen in each tier, estimated from your own history) and season markers. Candles come with a histogram of active days.
- **Drawdown chart** under it: how far the rating is below its highest point so far. It follows the main chart's time range.
- **Seasons table** for the selected playlist and **lifetime totals** (wins, goals, assists, saves, shots, MVPs, goals per shot).

Days without a played match have no point; nothing is filled in. "Active days" means days with a point, not calendar days. Everything works from the keyboard: arrow keys move between playlist tabs, and the range buttons, chart types and toggles are ordinary buttons, radio buttons and checkboxes.

## Status

The dashboard works with the demo player. Syncing your own ratings needs the bookmark described below, which has not yet been tried on the live Tracker Network site, so the first real sync may need adjustments.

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
npm start              # http://localhost:5180
```

To look around without syncing anything, run the demo player instead: `npm run demo`.

To sync, drag the Rocket Sync link from the app's setup panel to your bookmarks bar, click Sync in the app, then click the bookmark on the Tracker page that opens. If the bookmark cannot reach the app, it saves a file that the app's Import file control takes. The app also asks for a sync when the last one is more than 24 hours old and it is open.

## Docs

- [Development](docs/development.md)
- [Architecture](docs/architecture.md)
- [Standards](docs/standards.md)
- [Data sources](docs/data-sources.md)
- [Dependencies](docs/dependencies.md)
- [How it is built](docs/ai-workflow.md)

## Licence

MIT. See [LICENSE](LICENSE). Third-party notices are in [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).
