# 3. Visual identity: dark only, original artwork

- Status: accepted
- Date: 2026-12-16

## Context

The dashboard is about a car-football game. A neon-arena look suits it, but the game's own marks, ranks and art belong to its publisher, and the ratings come from a third-party site.

## Decision

- The app has one theme, dark. The glow, the blue and orange team colours and the cut-corner panels do not survive a light theme, so none is built.
- The look is evocative only. It uses generic ideas: blue against orange, hexagons, neon glow, slanted panels, a boost-style gauge.
- Everything drawn is original SVG made for this project: the logo mark, rank badges, patterns. Fonts are open-licence (OFL) and self-hosted: Barlow Condensed for display, Inter for text, both from Fontsource.
- Never used: the game's logo, rank icons, fonts or art, any screenshot or image from the game, and anything from Tracker Network, including the `iconUrl` fields in its responses. Rank names such as "Diamond III" appear as plain text.
- The README and the page footer say that this is an unofficial fan project, not affiliated with or endorsed by Psyonix, Epic Games or Tracker Network.
- Blue means up and orange means down, everywhere. Every colour pair used for text reaches WCAG AA, and a test checks the token values.
- Colours live in `src/ui/theme/tokens.css`. The charts need literal colour strings, so `src/ui/chartTheme.ts` repeats them and a test keeps the two in step.

## Consequences

- No light-theme work, and no per-user theming.
- Anyone can check the originality rule by searching for image and font files and for `iconUrl` in `src/ui`.
- Blue and orange stay apart for colour-blind viewers, which green and red would not.
