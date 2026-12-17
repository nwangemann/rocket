# 2. SQLite for storage

- Status: accepted
- Date: 2026-12-16

## Context

rocket stores a few thousand rows for one player on one computer, and must start with one command. A client-server database such as Postgres would add a second process and a container to a single-user app.

## Decision

Use SQLite through Node's built-in `node:sqlite`, with one file at `data/rocket.db` (and `data/demo.db` for demo data). Schema changes are SQL files in `migrations/`, applied in name order at server start and recorded in `schema_migrations`.

The raw payloads of every sync are also kept as files under `data/raw/`. They are the source of truth: `npm run rebuild` drops the database and replays them in order.

## Consequences

- No Docker, no server process and no extra dependency for storage; a backup is one archive of the database and the raw files (`npm run backup`).
- One process writes at a time, which suits a single local user.
- Postgres features are not available. Nothing here needs them: the queries are lookups by playlist and date.
- `node:sqlite` is part of Node 24, so the minimum Node version matters.
