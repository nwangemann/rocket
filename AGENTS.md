rocket is a local dashboard for one Rocket League player: it keeps a daily rating history per playlist in SQLite and charts it with market-style charts. Built with Vite, React 19, TypeScript 7 and a small Fastify server on Node 24.

## Library APIs

Do not code against a library from memory: read the installed package's types in `node_modules` first, then the docs for the installed version (`lightweight-charts` and Fastify have changed between major versions).

## Rules

- Use npm. Node 24+.
- Never contact tracker.gg or tracker.network in any way: no curl, no fetch, no scripts, no automated or headless browser. They refuse automation and the project does not work round that. Tests use `fixtures/` and demo data only.
- Nothing real in committed files: no player handle, player id or real ratings. Fixtures and demo data use `DemoPlayer`. `data/` and `dev/` are git-ignored; `.env` is never committed and `.env.example` holds placeholders.
- `src/core` is pure TypeScript: no React, DOM or Node imports. `src/core` and `server/` are run by Node directly as TypeScript: erasable syntax only, relative imports with `.ts` extensions, no `@/` alias.
- The app is dark only. No light theme.
- Layers: `src/core` (pure), `server/` (API and database), `src/collector/` (bookmarklet, imports nothing from outside its folder), `src/ui/` (React).
- Every data source goes in `docs/data-sources.md`, every dependency in `docs/dependencies.md`, every bundled asset in `THIRD_PARTY_NOTICES.md`.
- **Browser support:** Baseline Widely available features without fallbacks; newer features only with feature detection.
- `README.md` is the front page, for visitors and users only: what the project is, what it does, how to use and run it, data credits, known limits in a user's words, docs links, licence. Checks, tests, CI, release steps, upkeep scripts, debug flags, repository layout, and anything about agents, plans or how something was verified go in `docs/development.md`, never in the README. `docs:check` enforces it: fix the README, do not loosen the check.
