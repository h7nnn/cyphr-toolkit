<div align="center">

<img src="public/wireframe.webp" alt="CYPHR Graticule wireframe bat logo" width="160" />

<h1>CYPHR Graticule</h1>

<p><strong>Local-first W.D. Gann Research Atlas (Edition 2.0.1)</strong></p>

<p>
  <a href="https://cyphrlabs.net"><kbd>WEBSITE: cyphrlabs.net</kbd></a>&nbsp;
  <a href="/h7nnn/cyphr-toolkit/releases/tag/v2.0.1"><kbd>RELEASE: v2.0.1</kbd></a>&nbsp;
  <a href="/h7nnn/cyphr-toolkit/actions/workflows/ci.yml"><kbd>CI &amp; SECURITY: ci.yml</kbd></a>&nbsp;
  <a href="/h7nnn/cyphr-toolkit/actions/workflows/codeql.yml"><kbd>CODEQL: codeql.yml</kbd></a>&nbsp;
  <a href="LICENSE"><kbd>LICENSE: MIT</kbd></a>
</p>

<p>
  <a href="#quick-start">Quick Start</a> ·
  <a href="#what-is-inside">What's Inside</a> ·
  <a href="#walkthrough">Walkthrough</a> ·
  <a href="#build--test">Build &amp; Test</a> ·
  <a href="#security">Security</a> ·
  <a href="#changelog">Changelog</a>
</p>

</div>

---

CYPHR Graticule is a local-first research desk for W.D. Gann market geometry. Instead of static screenshots or black-box indicators, it opens directly onto an inspectable market tape where you can step bar by bar with the replay cursor and watch price drawings, observed closes, and five linked research records update together.

Under the hood, the Method index ships 53 executable instruments across six families, paired with a Sourcebook that connects historical reference material to the exact mathematical conventions each instrument implements. Everything runs locally in your browser with no external data dependencies.

---

## Quick Start

You can run CYPHR Graticule either as a self-contained single HTML file or as an installable local web app.

### Option 1: Single-file offline edition

Open `CYPHR-GRATICULE.html` from the release archive (or `release/CYPHR-GRATICULE.html` after building) in a modern Chromium browser. It bundles its fonts, calculation workers, source notes, and offline research tools in one file. Use a portable study JSON to save your work or move studies across browsers and devices.

### Option 2: Installable web app

From the unpacked archive or repository root, start the included loopback server:

```sh
node scripts/serve.mjs
```

Open `127.0.0.1:4173` in your browser. Once the footer shows **Available offline**, your browser has cached the app. Stick to the same origin and browser profile when returning to saved studies. For HTTPS hosting, publish only `dist/` and return `404` for missing paths (hash navigation works at both root and subdirectories, and the source archive should stay outside the site directory).

---

## What is inside

| Workspace / Component | Purpose | Key Details |
| :--- | :--- | :--- |
| **Gann Intelligence** | As-of market tape & replay desk | Live OHLC spread with explicit scales, replay cursor, and five synchronized research records |
| **Method Index** | Searchable instrument directory | 53 executable instruments across six families, URL-preserved filters, and inspectable inputs/outputs |
| **Sourcebook** | Historical attribution & specs | Links original Gann material to exact implementation choices, examples, and pending attributions |
| **Evidence Lab** | Independent synthetic testing | Paired window comparisons with deterministic verdicts (e.g., `Insufficient data` when thresholds are unmet) |
| **Import Data** | Local CSV & JSON ingestion | Validates UTF-8 CSV (`timestamp,open,high,low,close` + optional `volume`) and JSON up to 32 MiB / 100,000 bars |
| **Plate & Export** | Publication & portable studies | Exports CSV, 3840 x 2160 PNG, print/PDF, and checksummed study JSON verified on reopen |
| **Command Palette** | Fast keyboard navigation | Open with `Ctrl K` or `Cmd K` (for example: `sq9 23450 +90` or `fan 23450 u=2.5 bars=24`) |

---

## Walkthrough

<details>
<summary><strong>1. Reading a market tape</strong></summary>

1. Open **Intelligence**. The initial study loads 64 simulated weekday bars starting at `23,450` points, displaying date, source, quote unit, and observation count.
2. Move the **Replay cursor** (or use its Previous / Next buttons). Open any row in **Observation ledger** to inspect the arithmetic, input observations, timing, and historical reference. Note that the angle fan uses the displayed range divided by elapsed observed bars, so its visual angle depends on both axis scales.
3. Switch the study appearance or toggle the **Research prompt** to explore a Markdown dossier for the selected date.
4. Open **Methods** to filter by terms such as `three point`, `volume`, `anniversary`, or an Atelier label. Family filters and search compose cleanly and persist in the URL.
5. Choose **Import data** to load a CSV with `timestamp,open,high,low,close` (and optional `volume`). Review the timezone, symbol, quote unit, adjustment status, and normalization report, then open **Intelligence** on your imported study.

</details>

<details>
<summary><strong>2. Reproducing constructions</strong></summary>

- **Square of Nine:** An anchor of `23,450` yields `23,603.38` at `+90 deg`, and the next detent yields `23,641.81` at `+112.5 deg`. The drawing, highlighted neighbor, inspector, and exports all share the same calculation.
- **Angle fan:** `2.50` points per bar reaches `23,510.00` at bar 24. Changing the scale to `5.00` updates the value to `23,570.00`.
- **Evidence:** The independent synthetic experiment evaluates 24 four-bar windows. Its method touches eight windows and its fixed matched twin touches nine, yielding a paired difference of `-4.2` percentage points and a verdict of **Insufficient data**.
- **Plate:** Exports CSV, `3840 x 2160` PNG, print/PDF, and a checksummed study JSON. Reopening a portable study verifies its checksum and recomputes raw outputs.
- **Command palette:** Press `Ctrl K` or `Cmd K` and run commands such as `sq9 23450 +90` or `fan 23450 u=2.5 bars=24` to jump straight to an instrument with those parameters.

</details>

<details>
<summary><strong>3. What changed in Edition 2.0 & 2.0.1</strong></summary>

**Edition 2.0.1**
- Resolved all CodeQL high-severity sanitization findings and hardened Content Security Policy (CSP) and HSTS headers.
- Updated visual identity to use the wireframe-bat logo across the masthead, install icons, and exported plates (served separately in the installable build and embedded in the standalone HTML edition).
- Enforced strict input validation and output encoding for stored research fields, supporting UTF-8 CSV and JSON imports up to `32 MiB` and `100,000` bars.

**Edition 2.0**
- Introduced the as-of research desk, physical study slices, downloadable research briefs, and an architectural opening spread with live OHLC and explicit chart scales.
- Expanded the suite to 53 executable instruments, adding historical half-week, weekly, and monthly high-low charts, a three-point reversal chart, old-extreme retests, closing credits/debits, relative strength, volume and range, campaign comparison, and an annual seasonal-extremes register.
- Added the full-page searchable Method directory, Sourcebook library, and the single-file offline distribution (`release/CYPHR-GRATICULE.html`) while keeping the portable study format, local migration bridge, and 37 original Atelier destinations compatible.

</details>

---

## Build & Test

Install dependencies, build both the web app and standalone release bundle, and run the verification and test suites:

```sh
npm ci
npm run build
npm run verify
npm run test
```

- `npm run build` outputs the installable web app to `dist/` and the single-file offline bundle to `release/CYPHR-GRATICULE.html`.
- `npm run verify` runs build integrity and project verification checks.
- `npm run test` executes the automated test suite.

---

## Security

CYPHR Graticule validates local files before parsing and encodes stored research fields before rendering. If you are migrating from an older Atelier 18.2 deployment, review the containment and remediation notes:

- [Security Policy](SECURITY.md)
- [14-Item Security Audit](docs/security-audit.md)
- [Atelier Containment Instructions](adapters/atelier-containment/README.md)

---

## Changelog

See [CHANGELOG.md](CHANGELOG.md) for the full release history, including Edition 2.0 and Edition 2.0.1 details.

### Additional Documentation & Project Links

- **Architecture & Methods:** [Architecture](docs/architecture.md) · [Methods](docs/methods.md) · [Source Map](docs/source-map.md) · [Evidence](docs/evidence.md)
- **Community & Governance:** [Contributing](CONTRIBUTING.md) · [Code of Conduct](CODE_OF_CONDUCT.md) · [License (MIT)](LICENSE)
