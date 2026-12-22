---
name: rocket-dev
description: Run, check and preview the rocket web app. Use before running any npm or npx command in this repo, and when the preview misbehaves.
---

# Working on rocket

## Shared know-how

Load the `web-stack` skill first (a user-level skill, kept outside this repository). This file holds only what is particular to rocket.

## Commands

- `npm run check`: types, lint, formatting, unit tests and docs. Required before finishing.
- `npm run test:e2e`: builds, serves the demo on port 4190 and runs the Playwright browser tests. Stop `rocket-build` first: it uses the same port.
- `ROCKET_OPEN=0 npm start`: the real app on port 3100, with the real data. A request to run, start or open rocket means this, never the demo. Start it with the `rocket-app` preview entry. Without `ROCKET_OPEN=0` a start opens the default browser.
- `ROCKET_OPEN=0 ROCKET_API_PORT=4190 npm run demo`: the built app with demo data, in one process. Demo data exists to keep the account out of public material (screenshots, a shared demo) and to feed the tests; it is not the default way to run the app.
- `npx prettier --write <files>`: fixes formatting failures.

## Ports

The app (page and API) 3100, build preview and Playwright 4190, Vite dev 5180 with its demo API on 3190. The repo's `.claude/launch.json` defines `rocket-app` (the real app with the real data, the answer to "run rocket"), and `rocket-web` (Vite, hot reload) and `rocket-build` (the built app), which both run demo data.

## Rules that bite

- Never contact tracker.gg or tracker.network (no curl, fetch, or browser automation). Use `fixtures/` and demo data.
- Nothing real in committed files: fixtures and demo data use `DemoPlayer`.
- The server reads `dist/` at start and does not watch `server/`: restart it after a build or a server change.
- A start of the real app imports and moves files from the real downloads folder. That is what a requested run should do. For anything else (tests, experiments, trying a change to the importer or the database) use `ROCKET_DEMO=1`, or point `ROCKET_DATA_DIR` and `ROCKET_DOWNLOADS` at scratch folders. The same goes for `npm run backup` with `ROCKET_DATA_DIR` and `ROCKET_BACKUP_DIR`.
- Raise `DEMO_DATA_VERSION` in `server/seed.ts` with any change to the demo generator or the tables it seeds: an existing `data/demo.db` is reseeded only when its `user_version` differs.
- `server/` and `src/core` run under Node directly: erasable syntax only, relative `.ts` imports, no `@/` alias.
