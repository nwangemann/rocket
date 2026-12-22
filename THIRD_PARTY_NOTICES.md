# Third-party notices

## Lightweight Charts

The charts are drawn with Lightweight Charts, version 5, copyright TradingView, Inc., used under the Apache License 2.0. The library's licence asks for a link to TradingView on the page that uses it: the charts keep the library's attribution logo on, which links to <https://www.tradingview.com/>.

- Source and licence: <https://github.com/tradingview/lightweight-charts>
- The package includes parts of tslib (Microsoft Corporation, BSD Zero Clause License).
- It depends on fancy-canvas 2 (copyright TradingView, Inc., MIT License), which is part of the built app.

## Rank cutoffs

The table of rank cutoffs in `src/core/tracker/ladder.ts` is copied from the MMR chart published by OmniStats, <https://omnistats.org/mmr-chart> (© 2026 OmniStats). Rocket League and its rank names belong to Psyonix and Epic Games. This project is not affiliated with any of them.

## Fonts

The page is set in two open-licence fonts, installed from the Fontsource packages and served from the app itself (no request to a font host). Both are under the SIL Open Font License 1.1.

- **Barlow Condensed** (`@fontsource/barlow-condensed`), copyright The Barlow Project Authors, <https://github.com/jpt/barlow>.
- **Inter** (`@fontsource/inter`), copyright The Inter Project Authors, <https://github.com/rsms/inter>.

## Test tooling

The browser tests run the axe accessibility engine (`@axe-core/playwright`, with `axe-core`, copyright Deque Systems, Inc., Mozilla Public License 2.0). It is a development dependency: nothing from it is part of the built app.
