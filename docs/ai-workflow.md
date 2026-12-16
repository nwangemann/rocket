# How rocket is built with an AI agent

rocket is written by an AI coding agent (Claude Code), steered by a person.

- [`CLAUDE.md`](../CLAUDE.md) and [`AGENTS.md`](../AGENTS.md) hold the house rules: where code goes, what must stay pure, and that `npm run check` passes before work is called done.
- [The `rocket-dev` skill](../.claude/skills/rocket-dev/SKILL.md) says how to run, check and preview the app.
- [Architecture decision records](adr/) keep decisions, so a later session reads them instead of re-deciding.
- The roadmap is a list of session-sized steps kept as working notes outside the repository. A session works through them in order: one step, the checks, a commit, then the next.
- The pre-commit hook runs `npm run check`, so a commit that fails the checks does not land.

The agent checks its own work with unit tests, the Playwright browser tests and its own browser preview. The README screenshots are taken from the demo data with a scripted browser. What only a person can judge, such as how the charts feel with real data, is listed separately and done last.
