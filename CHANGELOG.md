# Changelog

All notable changes to CYPHR Graticule (`cyphr-toolkit`) will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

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
