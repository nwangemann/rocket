# Development

How to check and work on rocket. To run it, see the [README](../README.md#run-it).

## Check it

```bash
npm run check      # types, lint, formatting, unit tests, docs
npm run test:e2e   # production build in headless Chromium
```

The Husky pre-commit hook runs `npm run check`, and commitlint enforces Conventional Commits. A GitHub Actions workflow (`.github/workflows/check.yml`) runs the same checks and the browser tests for anyone who hosts the repository.

`check` also reads the README and fails on development detail there: that belongs in this file.

## Ports

| Use                          | Port |
| ---------------------------- | ---- |
| Vite dev server              | 5180 |
| Build preview and Playwright | 4190 |
| API server                   | 3100 |

## Tests never touch Tracker Network

Unit and browser tests use the synthetic files in `fixtures/` and generated demo data only. Nothing in the test suite or the scripts contacts tracker.gg or tracker.network.

## Configuration

Copy `.env.example` to `.env` (git-ignored) and set the platform and player name.
