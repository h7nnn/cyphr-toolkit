# Architecture

CYPHR Graticule (`h7nnn/cyphr-toolkit`) is built as a local-first, zero-backend static application. Every calculation, tape replay, CSV/JSON normalization pass, and export runs directly inside the user's browser with zero network calls to external market proxies.

## System Data Flow

```mermaid
flowchart LR
  A[User CSV / Study JSON / Seeded Tape] --> B[UTF-8 Validator & Normalizer<br/>max 32 MiB · 100k bars]
  B --> C[Local Web Worker<br/>decimal.js 10.6.0 Engine]
  C --> D[As-of Intelligence Desk<br/>53 Instruments & Sourcebook]
  D --> E[Exports<br/>CSV · 3840x2160 PNG · PDF · Checksummed JSON]
  C -. Cross-checked by .-> F[Python Mathematical Oracle<br/>scripts/oracle.py]
```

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

- **No floating-point drift:** Price detents, Square of Nine projections, and angle fans use `decimal.js` and are cross-checked against `scripts/oracle.py`.
- **No lookahead bias:** Physical study slices truncate the embedded dataset at the selected replay cutoff bar so downstream findings only see past observations.
- **Static security boundary:** Production headers in `vercel.json` enforce `default-src 'none'; script-src 'self'; frame-ancestors 'none'`, HSTS, `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, COOP, and CORP. Stored research fields are encoded before rendering.
