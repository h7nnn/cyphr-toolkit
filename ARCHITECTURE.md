# Architecture

CYPHR Toolkit is a local-first static application. Chart, CSV normalization, study replay, analysis and exports run in the browser. The separate Live route requests Kraken and Deriv directly under the production content security policy. Provider outages leave the feed status visible. The synthetic lesson is a separate data source.

## System Data Flow

```mermaid
flowchart LR
  A[CSV or study JSON] --> B[Validation and UTC normalization]
  B --> C[IndexedDB studies]
  C --> D[Archive replay and evidence workers]
  C --> E[Chart adapter up to 720 bars]
  F[Kraken or Deriv] --> G[Validated closed candles]
  G --> H[Core Seven reading through cursor]
  E --> H
  I[Explicit synthetic lesson] --> H
  H --> J[Decimal coordinates and SVG candles]
  H --> K[Close concentration and WebGL2 or Canvas]
  H --> L[Calculation inspector and tool tables]
```

The camera and rendering buffers have no role in price calculations. Read the [surface model](docs/close-field.md), [independent arithmetic checks](docs/verification-seven.md) and [market contracts](docs/live-markets.md). Archive replay runs in a worker for studies of 2,048 bars or more when available. The chart keeps a bounded window and recomputes the mesh only when its observations change.

## Dual Build Pipeline

Running `npm run build` executes five sequential verification and packaging steps:

1. `node scripts/release-files.mjs --check-public`: Verifies public assets before bundling.
2. `tsc --noEmit`: Enforces strict TypeScript compilation across the codebase.
3. `vite build`: Produces the installable static web app in `dist/`.
4. `node scripts/offline.mjs`: Wires offline caching for the installable build.
5. `node scripts/standalone.mjs`: Packages fonts, workers, logo assets, and tools into the self-contained single-file `release/CYPHR-GRATICULE.html`.

## Repository Map

| Path | Responsibility |
| :--- | :--- |
| `src/` | Core TypeScript application, 53 Gann instruments, web worker engine, and UI views |
| `adapters/` | Data adapters and migration bridges (including 37 Atelier destination routes) |
| `public/` | Static assets (`wireframe.webp`, headers, and installable web assets) |
| `scripts/` | Build pipeline (`offline.mjs`, `standalone.mjs`), local loopback server (`serve.mjs`), Python oracle (`oracle.py`), and Playwright verification (`browser.mjs`, `atlas-browser.mjs`) |
| `tests/` | Unit and integration test suites executed via `tsx --test` |
| `docs/` | Primary-source research notes, evidence protocol, security audit, and release verification logs |
| `.github/` | CI workflows (`ci.yml`, `codeql.yml`), Dependabot, `CODEOWNERS`, release notes config, and issue/PR templates |

## Core Invariants

- **Decimal prices** — Price detents, Square of Nine projections, and angle fans use `decimal.js` and are cross-checked against `scripts/oracle.py`.
- **Replay cutoffs** — Physical study slices truncate the embedded dataset at the selected replay cutoff bar so downstream findings only see past observations.
- **Static security boundary:** Production headers in `vercel.json` enforce `default-src 'none'; script-src 'self'; frame-ancestors 'none'`, HSTS, `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, COOP, and CORP. Stored research fields are encoded before rendering.
