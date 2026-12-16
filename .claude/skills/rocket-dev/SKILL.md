---
name: rocket-dev
description: Run, check and preview the rocket web app. Use before running any npm or npx command in this repo, and when the preview misbehaves.
---

# Working on rocket

## Shared know-how

Load the `web-stack` skill first (a user-level skill, kept outside this repository). This file holds only what is particular to rocket.

## Commands

- `npm run check`: types, lint, formatting, unit tests and docs. Required before finishing.
- `npm run test:e2e`: builds, serves on port 4190 and runs the Playwright browser tests.
- `npx prettier --write <files>`: fixes formatting failures.

## Ports

Vite dev 5180, build preview and Playwright 4190, API 3100. The repo's `.claude/launch.json` defines `rocket-web` and `rocket-build`.

## Rules that bite

- Never contact tracker.gg or tracker.network (no curl, fetch, or browser automation). Use `fixtures/` and demo data.
- Nothing real in committed files: fixtures and demo data use `DemoPlayer`.
- `server/` and `src/core` run under Node directly: erasable syntax only, relative `.ts` imports, no `@/` alias.
