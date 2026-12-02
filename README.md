<div align="center">
  <a href="https://cyphrlabs.net">
    <img src="./public/wireframe.webp" alt="CYPHR Graticule Wireframe Bat" width="240" />
  </a>

  <h1>CYPHR GRATICULE</h1>
  <p><strong>Local-first W.D. Gann Research Atlas (Edition 2.0.1)</strong></p>
  <p>Inspectable market geometry, 53 executable instruments, decimal-exact arithmetic, and zero black-box math.</p>

  <p>
    <a href="https://cyphrlabs.net"><img src="https://img.shields.io/badge/LAUNCH_APP-CYPHRLABS.NET-090B10?style=for-the-badge&logo=vercel&logoColor=F8FAFC" alt="Live App" /></a>
    <a href="https://github.com/h7nnn/cyphr-toolkit/releases/tag/v2.0.1"><img src="https://img.shields.io/badge/RELEASE-v2.0.1-111318?style=for-the-badge&logo=github&logoColor=E2E8F0" alt="Release v2.0.1" /></a>
    <a href="https://github.com/h7nnn/cyphr-toolkit/actions/workflows/ci.yml"><img src="https://img.shields.io/github/actions/workflow/status/h7nnn/cyphr-toolkit/ci.yml?branch=main&style=for-the-badge&label=CI&color=181B22" alt="CI Status" /></a>
    <a href="https://github.com/h7nnn/cyphr-toolkit/actions/workflows/codeql.yml"><img src="https://img.shields.io/github/actions/workflow/status/h7nnn/cyphr-toolkit/codeql.yml?branch=main&style=for-the-badge&label=CODEQL&color=181B22" alt="CodeQL Status" /></a>
    <a href="./LICENSE"><img src="https://img.shields.io/badge/LICENSE-MIT-090B10?style=for-the-badge" alt="MIT License" /></a>
  </p>

  <p>
    <a href="#open-the-toolkit">Quick Start</a> ·
    <a href="#what-is-inside">What's Inside</a> ·
    <a href="#architecture-at-a-glance">Architecture</a> ·
    <a href="#walkthrough-and-verification">Walkthrough</a> ·
    <a href="#research-and-documentation-index">Research Docs</a> ·
    <a href="#build-and-verify">Build &amp; Verify</a>
  </p>
</div>

---

**CYPHR Graticule** opens straight onto an inspectable market tape. Move the replay cursor to any bar, and the price drawing, observed close, and five research records update together with zero hidden lookahead.

The Method index ships with **53 executable instruments** across six families, paired with an attributed **Sourcebook** that ties each formula back to the historical text it came from.

## What is inside

| Area | What it actually does |
| :--- | :--- |
| **Gann Intelligence** | As-of replay desk with live OHLC, explicit chart scales, physical point-in-time study slices, and one-click Markdown research dossiers. |
| **53 Instruments** | Square of Nine, angle fans, half-week/weekly/monthly high-low charts, three-point reversals, old-extreme retests, seasonal extremes, and campaign comparisons. |
| **Exact Math** | Built on `decimal.js` and checked against a Python mathematical oracle (`test:oracle`) so detents, angles, and exports agree down to the decimal. |
| **Offline & Portable** | Ships both as an installable web app (`dist/`) and a single self-contained `CYPHR-GRATICULE.html` file with checksummed study JSON and `3840 x 2160` PNG plate exports. |
| **Hardened Static Build** | Zero serverless handlers, strict CSP (`default-src 'none'; script-src 'self'`), HSTS, validated UTF-8 CSV/JSON imports (up to 32 MiB and 100,000 bars), and passing CodeQL scans. |

## Architecture at a glance

```mermaid
flowchart LR
  A[CSV / Study JSON / Seeded Tape] --> B[UTF-8 Validation & Normalization]
  B --> C[Local Web Worker + decimal.js]
  C --> D[As-of Desk · 53 Instruments · Sourcebook]
  D --> E[CSV · 3840x2160 PNG · PDF · Checksummed JSON]
  C -. Verified by .-> F[Python Oracle · scripts/oracle.py]
```

For full build pipeline details, directory layout, and security invariants, read [ARCHITECTURE.md](./ARCHITECTURE.md).

## Open the toolkit

- **Use it live:** Open [cyphrlabs.net](https://cyphrlabs.net) in any modern browser.
- **Single-file offline build:** Open `CYPHR-GRATICULE.html` from the release archive (or `release/CYPHR-GRATICULE.html` after a local build) in Chromium. It bundles its fonts, calculation workers, source notes, and tools in one file. Use portable study JSON to move work between browsers or devices.
- **Local installable web app:** Unpack the archive, run `node scripts/serve.mjs`, and open `http://127.0.0.1:4173/`. Once the footer says **Available offline**, the app is cached locally. For HTTPS hosting, publish only `dist/` and return 404 for missing paths.

## Walkthrough and verification

<details>
<summary><strong>1. Read a tape &amp; import your own CSV</strong></summary>

1. Open **Intelligence**. The starter study has 64 simulated weekday bars beginning at 23,450 points so you can test every tool immediately.
2. Move the **Replay cursor** (or step bar by bar) and open any row in the **Observation ledger** to inspect the arithmetic, inputs, timing, and source reference.
3. Click **Save a ... study through this bar** to cut a physical slice that ends at that exact cutoff, or **Download research prompt** to export a Markdown brief.
4. Open **Methods** to filter all 53 instruments by family or keyword (*three point*, *volume*, *anniversary*, or an Atelier label).
5. Choose **Import data** to load your own CSV (`timestamp,open,high,low,close`, optional `volume`) and inspect the normalization report before opening it on the desk.

</details>

<details>
<summary><strong>2. Reproduce exact constructions (quick math checks)</strong></summary>

- **Square of Nine:** Anchor `23,450` gives `23,603.38` at `+90°` and `23,641.81` at `+112.5°` across the drawing, inspector, and exports.
- **Angle fan:** `2.50` points per bar gives `23,510.00` at bar 24; switching scale to `5.00` gives `23,570.00`.
- **Evidence:** The bundled synthetic experiment runs 24 four-bar windows (8 method touches vs 9 matched-twin touches, `-4.2` percentage points, verdict: **Insufficient data**).
- **Command palette (`Ctrl K` / `Cmd K`):** Type `sq9 23450 +90` or `fan 23450 u=2.5 bars=24` to jump straight into an instrument pre-loaded with those values.
- **Plate exports:** Export CSV, `3840 x 2160` PNG, print/PDF, or checksummed study JSON that verifies integrity and recomputes raw output on reopen.

</details>

<details>
<summary><strong>3. What changed in Edition 2.0 &amp; 2.0.1</strong></summary>

- Built the as-of research desk, physical study slices, downloadable Markdown briefs, and data-drawn cover/method diagrams with light, dark, high-contrast, and system themes.
- Added half-week, weekly, and monthly high-low charts, three-point reversals, old-extreme retests, closing credits/debits, relative strength, volume and range, campaign comparison, and an annual seasonal-extremes register.
- Added the full-page Method directory, edition-specific Sourcebook, offline single-file HTML build, and local migration bridge for 37 original Atelier destinations.
- **Edition 2.0.1 security patch:** Removed legacy Atelier 18.2 serverless handlers, resolved all CodeQL alerts, hardened headers in `vercel.json`, and embedded the wireframe-bat identity across both builds. See [SECURITY.md](./SECURITY.md) for containment details.

</details>

## Research and documentation index

| Document | Focus |
| :--- | :--- |
| [ARCHITECTURE.md](./ARCHITECTURE.md) | System data flow, dual build pipeline, directory layout, and security invariants |
| [docs/sourcebook.md](./docs/sourcebook.md) | Primary-source attribution tiers and historical bibliography |
| [docs/atlas-research.md](./docs/atlas-research.md) | Atlas research design and analytical methodology |
| [docs/research-price.md](./docs/research-price.md) | Price geometry, chart scaling, and retest conventions |
| [docs/research-tape.md](./docs/research-tape.md) | Tape replay and seasonal-extremes study protocols |
| [docs/evidence.md](./docs/evidence.md) | Matched-twin experiment and evidence evaluation rules |
| [docs/catalog-parity.md](./docs/catalog-parity.md) | 53-instrument catalog and Atelier module parity |
| [docs/migration.md](./docs/migration.md) & [ledger](./docs/migration-ledger.md) | Local migration guide and 37-destination parity ledger |
| [docs/security-audit.md](./docs/security-audit.md) | 14-item security audit, applied fixes, and containment steps |
| [docs/verification.md](./docs/verification.md) & [atlas-validation.md](./docs/atlas-validation.md) | Release verification, mobile measurements, and browser checks |
| [docs/assets.md](./docs/assets.md) | Typography, generated plates, and visual asset inventory |

## Build and verify

Requires **Node.js 22.12+ or 24** (see `.nvmrc`), **npm**, and **Python 3** (plus Chromium at `/usr/bin/chromium` or `CHROMIUM_PATH` for browser tests, Poppler for PDF checks, and FFmpeg for walkthroughs).

```bash
npm ci
npm run build
npm run test:oracle
npm test
npm run test:e2e
npm run test:atlas
node scripts/atlas-performance.mjs
node scripts/demo.mjs
```

Longer tapes compute observations and geometry in a local web worker while keeping the latest requested cutoff. The browser suite exercises a 10,000-bar import, rapid cursor scrubbing, and missing-volume edge cases.

## Contributing, Support, Citation & License

- **Contribute:** Read [CONTRIBUTING.md](./CONTRIBUTING.md) and our [Code of Conduct](./CODE_OF_CONDUCT.md).
- **Get help:** See [SUPPORT.md](./SUPPORT.md) for bug reports, instrument proposals, and maintainer contact.
- **Security:** Report vulnerabilities privately per [SECURITY.md](./SECURITY.md).
- **Release history:** Track changes in [CHANGELOG.md](./CHANGELOG.md).
- **Cite this work:** Use GitHub's **Cite this repository** button in the sidebar or [`CITATION.cff`](./CITATION.cff).
- **License:** Released under the [MIT License](./LICENSE).
