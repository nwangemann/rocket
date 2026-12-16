# Data sources

## Tracker Network

Rating history comes from Tracker Network's Rocket League profile for the player named in `.env`. Tracker Network sits behind bot protection and refuses scripts, so the project does not request it from Node or from an automated browser. A bookmarklet runs in the player's own browser on their own Tracker page and sends the responses to the local server. The response shapes the code reads are in `fixtures/tracker/`, with synthetic values.

The app is not affiliated with or endorsed by Tracker Network or Psyonix.

## Demo data

The demo player `DemoPlayer` is generated from a seed. It is not real data.
