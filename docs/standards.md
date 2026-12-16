# Standards

- Strict TypeScript with `noUncheckedIndexedAccess` and `exactOptionalPropertyTypes`.
- Components PascalCase, modules camelCase, named exports.
- `src/core` stays free of React and DOM imports. Code in `src/core` and `server/` is run by Node directly: erasable syntax only, relative imports with `.ts` extensions.
- Dates are `YYYY-MM-DD` strings handled with UTC arithmetic; times are ISO 8601 UTC text.
- Nothing is interpolated: a day without a data point is absent.
- The app is dark only.
- No real player data or handle in the repository. Fixtures and demo data use `DemoPlayer`.
- Every data source is listed in `docs/data-sources.md`, every dependency in `docs/dependencies.md` (`npm run docs:check` enforces this).
- Conventional Commits. `npm run check` must pass before every commit.
