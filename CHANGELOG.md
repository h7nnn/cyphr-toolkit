# Changelog

All notable changes to CYPHR Graticule (`cyphr-toolkit`) will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [4.1.1] - 2026-12-27

- Pinned workflow dependencies and put CodeQL, browser export checks and distribution verification behind the required merge status.
- Added provider credential regression checks, version and header validation, and unit tests to the Vercel build.
- Restricted release publication to validated packages from the successful main revision. Added an administrator tool for version-tag protection and release immutability.

## [4.1.0] - 2026-12-27

- Added Atelier and Noir export cards with calculation tables, charts, three image formats, optional signatures, clipboard copy and single-page print. Exports now shows the actual study card.
- Combined the close-density Chart and local CSV replay with the optional Meridian instruments. The supplied wireframe emblem appears in the app, exports and install icons.
- Corrected cutoff handling, scale and tick boundaries and paired research checks. Older ledgers remain available for reproduction. See the engineering checkpoint for independent coverage and limits.

## [4.0.0] - 2026-12-21

### Added
- Relief, an interactive price chart with a fixed white SVG close trace, an electric mint measurement and a WebGL 2 surface shaped by visible closes. A canvas fallback preserves the chart without WebGL 2.
- A brushed silver instrument with seven faces, a four-part exploded view, keyboard adjustment and a graduated planar fallback.
- A Contours chart of the close and trailing moving averages, with volume and data gaps retained.
- A 3840 × 2160 print layout sharing the on-screen graduations and scale. Master prompt v8 and the updated offline lesson.

### Changed
- Live and the synthetic lesson open on Relief. Instrument and Candles follow its replay cursor. Market research keeps its own cutoff.
- Applied the black and electric mint palette and Tomorrow typography across the chart and research pages. Retained the seven modules, 53-method directory, local storage, feeds and export boundaries.
- Corrected custom day stepping, Fan Box orientation, master number markings, keyboard return paths and historical replay labels.

## [3.0.0] - 2026-12-20

### Added
- A chart with seven linked instruments, per-candle replay, manual inputs, pin comparisons, exact calculation traces and editable saved combinations.
- A reproducible synthetic 4H lesson, 4K study plates, local chart commands, optional on-device speech and image reading, and in-page Kraken level watches.
- Master prompt v7, a quick tour, a worked reference generator for all 53 market studies and new unit, independent arithmetic and browser checks.

### Changed
- Restored the Atelier Numerology tool, including two letter maps, batch comparisons and CSV. Symbolic results never enter the market register or evidence tests. Archived private names remain redacted.
- Updated the default dark appearance with the existing wireframe emblem and mint controls. The full Atlas research screens, legacy links, prior evidence records and setup-only gold exports remain accessible.

## [2.4.0] - 2026-12-09

### Added
- Live desk opens in Auto with **Choose anchor** (any loaded, completed candle, its OHLC field, and fan direction) and **Restore Auto** to return to the closing-swing rule.
- Close brief, anchor history, time and price calendar, scale comparison, price-zone map, and blind replay on the Live desk.
- Public keyless live market feeds: Deriv gold (`XAU/USD`) quotes and Kraken exchange trades (defaulting to `BTC/USD` 15m and remembering the last chosen market).
- Six-timeframe independent anchor map, held-out Square of Nine touch test, and replayable setup JSON/card exports for gold.
- Bar-by-bar replay on the Intelligence screen, plus UTC cutoff and paired direction checks across reports.

### Changed
- Upgraded CYPHR Graticule Atlas to Edition 2.4.0 (`96092ef`).
- Expanded static `vercel.json` CSP `connect-src` to allow `https://api.kraken.com`, `wss://ws.kraken.com`, and `wss://api.derivws.com` alongside `worker-src 'self'`, `manifest-src 'self'`, and hardened HSTS/COOP/CORP headers.

## [2.1.0] - 2026-12-02

### Changed
- Published Atlas 2.1.0 live deploy archive (`CYPHR-Atlas-2.1.0-LIVE-DEPLOY.zip`).

## [2.0.1] - 2026-12-01

### Security
- Resolved all CodeQL high-severity sanitization findings (`f88d9ff`).
- Hardened Content Security Policy (CSP) and HTTP Strict Transport Security (HSTS) headers.

### Changed
- Deployed CYPHR Graticule Atlas 2.0.1 (`74ceb63`).

## [2.0.0] - 2026-12-01

### Added
- Expanded mathematical and geometric analysis suite to 53 executable instruments.
- Added as-of research desk workflow for deterministic historical study replay.
- Added single-file offline distribution build (`release/CYPHR-GRATICULE.html`) with full offline parity.

## [1.0.0] - 2026-11-05

### Added
- Initial open-source release of CYPHR Graticule (`93fc89d`).
