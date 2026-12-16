# Rocket

A local dashboard for one Rocket League player. It keeps a daily rating history for each playlist and charts it the way a market chart works: change over 7, 30, 90 and 365 days, weekly and monthly candles, moving averages, bands, drawdown from peak and a table of past seasons.

It runs on your own computer and nothing leaves it. It holds no data about anyone until you sync your own, and a built-in demo player shows what it looks like.

## Status

Early. The project is being built; the dashboard is not usable yet.

## How it gets data

Tracker Network refuses scripts, so data is collected in your own browser: you click Sync in the app, then click a bookmark on the Tracker page that opens. The bookmark sends your ratings to the app on your computer. See [data sources](docs/data-sources.md).

## Stack

Vite, React and TypeScript for the page; a small Node server with SQLite for storage; TradingView's `lightweight-charts` for the charts.

## Run it

You need Node 24 or newer.

```bash
npm install
npm run dev
```

## Docs

- [Development](docs/development.md)
- [Architecture](docs/architecture.md)
- [Standards](docs/standards.md)
- [Data sources](docs/data-sources.md)
- [Dependencies](docs/dependencies.md)
- [How it is built](docs/ai-workflow.md)

## Licence

MIT. See [LICENSE](LICENSE).
