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

## Testing

Vitest for unit tests next to the code, Playwright for browser tests against the production build. See [development](development.md).
