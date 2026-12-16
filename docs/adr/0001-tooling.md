# 1. Tooling

- Status: accepted
- Date: 2026-12-16

## Context

rocket is a local browser app with a small server. It needs a fast dev server, strict types and a check that runs before every commit.

## Decision

- Vite 8 with the React TypeScript template, Node 24, npm.
- TypeScript 7 in strict mode with `noUncheckedIndexedAccess` and `exactOptionalPropertyTypes`.
- oxlint instead of ESLint, and Prettier for formatting.
- Vitest for unit tests, Playwright for browser tests against the production build.
- Husky runs `npm run check` before each commit; commitlint enforces Conventional Commits.
- MIT licence.

## Consequences

The same tooling as the sibling web projects, so what is learned in one carries to the others.
