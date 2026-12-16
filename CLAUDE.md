# rocket

@AGENTS.md

- Any change to `src/core`, features, dependencies or standards updates the matching doc in the same change.
- Significant decisions get an ADR in `docs/adr`.
- Run `npm run check` before declaring work done. For anything visible, also look at it in the preview.

## Session routine

The routine and the plan layout come from the maintainer's workspace guidance, which is kept outside this repository and loads automatically in their sessions. Only what is particular to this project is listed.

- Check command: `npm run check`. Dev skill: `rocket-dev`.
- Plan: `dev/plan.md`. The spec is `dev/design.md`.

## Public text

- Nothing that waits on the maintainer is ever committed: no "waiting on the person", "held for the person", "to confirm", open questions, pending decisions or review points in code comments, docs, ADRs, the changelog or test names. Such notes live in `dev/`, or are reworded as a plain fact.
