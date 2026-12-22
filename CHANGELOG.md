# Changelog

## Unreleased

### Changed

- Tier floors and the gauge use the published rank cutoffs of each playlist (the OmniStats MMR chart) in place of an estimate from the rating history. Ranked 4v4 Quads, which has no published cutoffs, keeps the estimate, now worked out season by season and from Tracker's points to the divisions on either side of the rating.
- The demo player is ranked on the same cutoffs.
- With demo data the session report stays closed, so the page opens on the current rating.
- Season markers sit on the day a season began, read from the rating history and the season results, also for seasons that ended before the first sync.
- The tier share under the chart counts each day in the tier it was ranked in.

### Removed

- The Boss fights panel.

## 0.1.0 - 2026-12-17

The first version.

### Dashboard

- A hero with the current rating, rank badge, place among players (`Top X%`), current streak, a boost gauge for progress through the tier and a headline on what stands out.
- Tiles for change over 7, 30, 90 and 365 days, drawdown from the peak and the all-time peak.
- Playlist tabs for 1v1, 2v2 and 3v3 with a menu for the others, kept in the address, and a ticker of every playlist.
- A session report after each sync: per playlist the rating change, matches, wins and losses, rank change and streak, and the lifetime counts that moved. It can be reopened for any past sync.
- A form guide in the hero: the last ten results as W and L pips.
- Achievements: tiers reached, feats and lifetime counts, each with the day it was first earned, and the open ones with their progress.
- Eleven optional panels, each with a switch in the footer:
  - Boss fights: each tier with the day it fell and the failed attempts before.
  - A character sheet: the playstyle as six attributes from 1 to 20 and a class.
  - Weekly quests: a tier to reach, wins to collect and a rate to beat, set from the weeks before.
  - Experience: lifetime wins as a level, and the season's matches towards the next 50.
  - A player card: the playlist as a trading card that saves as a picture.
  - Market readings: momentum, typical swing, support and resistance.
  - Splits: the best and worst weekday, and the day after a big day.
  - Rivalry: the gap between 2v2 and 3v3, and the playlist carrying the season.
  - Pace: the change a week, a range four weeks on and the way back to the peak.
  - A season report card: a grade per playlist with its scoring rule.
  - A year in review: the change, the best and worst month, the longest rise and the tiers reached.
- Mood lights, also with a switch: the background lights lean blue after a week up and orange after a week down.
- Records (best and worst day, longest rise, deepest drawdown and recovery, highest rating), each of which moves the chart to its day.
- A calendar of the last 12 months, one hexagon per day, coloured by the day's change.
- Seasons as a career chart over a shelf of cards, with a plain table behind a switch.
- Where you stand: the playlist's players by tier and division, the player's place among them and at earlier syncs, and the share of players below. It shows for the demo player only: the bookmark does not collect the player counts.
- Playstyle: per-match rates and shooting %, the last 30 days against the long run, read from days when one ranked playlist was played.
- Where the time goes: each ranked playlist's share of a season's matches beside its rating change.
- Lifetime totals with a rate per match over the last 30 days.

### Charts

- A rating chart as a line, weekly candles or monthly candles, with range buttons and a navigator strip that sets the range by mouse or keyboard.
- Overlays: 7 and 30 point moving averages, Bollinger bands, tier floors, season markers, rank and new-high markers, a tier ribbon and time at rating.
- A calendar time axis: every day, week or month keeps its place, also without a point. Averages and bands stop across gaps of more than 14 days.
- Compare mode: 1v1, 2v2 and 3v3 as change since the start of the visible range.
- An indicator chart with drawdown, matches, daily change, percentile or 30-day win rate, sharing one crosshair and tooltip with the rating chart.
- A day panel for any point: rating, rank, change, matches with wins and losses, and lifetime changes per match.

### Sync and storage

- The Rocket Sync bookmark collects the profile, history, recent matches and past seasons in the player's own browser and sends them to the local server. When it cannot reach the server it saves a file, which is imported from the downloads folder.
- An automatic prompt to sync when the last one is over 24 hours old, and a list of past syncs with what each brought.
- Messages for a pending, out-of-date or incomplete sync, each with a Dismiss button that hides it until the next sync.
- SQLite storage with a gzipped copy of every response, from which the database can be rebuilt. A rebuild that fails leaves the database as it was.
- Wins and losses between syncs: counted from match results, read from lifetime wins when one playlist was played, or estimated from the rating change.
- A day runs until 04:00, so play after midnight counts to the evening before.
- A past season Tracker does not serve is asked for again once a week and warned about once.
- `npm start` runs one process that serves the page and the API on `127.0.0.1` and opens the browser. `npm run backup` writes a checked archive of everything stored.
- The server refuses requests addressed to another host name and changes asked for by other sites, and accepts only numbered season and playlist keys in a sync.

### Demo

- A seeded demo player on the way up: a steady climb, a slump and a surge to new highs across 400 days, thirteen seasons, match results, population curves and lifetime totals. `npm run demo` shows it without any sync.

### Look, accessibility and motion

- A dark arena theme: blue for up and orange for down, cut-corner panels, original rank badges and self-hosted open-licence fonts.
- Background lights that breathe slowly and a faint beam that crosses the window, with a switch in the footer.
- Everything works from the keyboard, with shortcuts for playlist, chart type and compare. Charts have text alternatives, and an automated scan of the main views finds no accessibility violations.
- A load-in sequence, a cross-fade between playlists and count-up numbers, all off under the system's reduced-motion setting. The page does not shift while it loads.
