# CYPHR Graticule
## Gann Research Atlas · Edition 2.0.1
Gann Intelligence opens on an inspectable tape. Move the replay cursor to read the market data available at that bar. The price drawing, observed close and five research records update together. The Method index contains 53 executable instruments across six families. Sourcebook links the historical material to the conventions the instruments actually implement.

## Open the toolkit

**Single file.** Open `CYPHR-GRATICULE.html` from the release archive in a current Chromium browser. It includes its fonts, calculation workers, source notes and offline research tools. The equivalent build output is `release/CYPHR-GRATICULE.html`. Use a portable study JSON to keep a copy of work or transfer it between files, browser profiles or devices. Local file storage behavior varies by browser.

**Installable web app.** From the unpacked archive, run the following command and open the printed local address. The included Node.js server serves the built files from `dist/` on loopback.

```sh
node scripts/serve.mjs
```

Open `http://127.0.0.1:4173/`. Once the footer reads **Available offline**, the browser has cached the app. Use the same origin and browser profile to return to saved studies. For HTTPS hosting, publish only `dist/` and return 404 for missing paths. Hash navigation works at the root or a subdirectory. Keep the source archive outside the site directory.

## Security patch and identity

Edition 2.0.1 uses the supplied wireframe-bat reference in the masthead, install icons and exported plates. The installable build serves the logo separately and the standalone edition embeds the same image. Both editions validate local files and encode stored research fields before rendering. Import supports UTF-8 CSV and supported JSON records up to 32 MiB and 100,000 bars.

For a site still running Atelier 18.2, the original rules and notification services require attention. The complete findings include exact source locations, applied remedies and the actions that require a provider or hosting account. [14-item security audit](docs/security-audit.md) · [Atelier containment instructions](adapters/atelier-containment/README.md)

## Read a tape

1. Open **Intelligence**. The first study contains 64 simulated weekday bars beginning at 23,450 points. Its date, source, quote unit and observation count are visible. These bars are a seeded teaching dataset.
2. Move **Replay cursor** or use its previous and next buttons. Open a row in **Observation ledger** for the arithmetic, input observations, timing and historical reference. The fan uses the displayed range divided by elapsed observed bars. Its angle on a screen depends on both axis scales.
3. Use **Save a ... study through this bar** inside an available finding. The app saves a new study whose embedded dataset physically ends at the selected bar. Return to **Studies** to reopen the original tape. **Download research prompt** exports a Markdown dossier for the selected cutoff.
4. Open **Methods** to find an instrument by a term such as *three point*, *volume*, *anniversary* or an Atelier label. A family filter and search can be used together. The index preserves its filter in the URL. Every method has inputs, an inspectable result and a source record.
5. Choose **Import data** to supply a CSV with `timestamp,open,high,low,close` and optional `volume`. Review timezone, symbol, quote unit, timeframe, adjustment status and the normalization report. Open **Intelligence** on the imported study.

## Reproduce a construction

- In **Square of Nine**, the 23,450 anchor gives 23,603.38 at +90°. The next detent gives 23,641.81 at +112.5°. The drawing, highlighted neighbor, inspector and exports use the same calculation.
- In **Angle fan**, 2.50 points per bar gives 23,510.00 at bar 24. Set the scale to 5.00 to obtain 23,570.00.
- In **Evidence**, the independent synthetic experiment has 24 four-bar windows. Its method touches eight windows and its fixed matched twin touches nine. The paired difference is −4.2 percentage points and the verdict is **Insufficient data**.
- **Plate** supports CSV, a 3840 × 2160 PNG, print/PDF and a checksummed study JSON. Reopening a portable study verifies its integrity and recomputes the raw output.
- Open the command palette with **Ctrl K** or **⌘ K**. For example, `sq9 23450 +90` and `fan 23450 u=2.5 bars=24` open the corresponding instrument with those values.

## What changed in edition 2.0

- Added the as-of research desk, physical study slices and downloadable research briefs. Changed the opening layout to an architectural spread with live OHLC and explicit chart scales. The cover and method diagrams are drawn from data. The light, dark, high-contrast and system appearances are local preferences.
- Added historical half-week, weekly and monthly high-low charts, a three-point reversal chart, old-extreme retests, closing credits/debits, relative strength, volume and range, campaign comparison and an annual seasonal-extremes register. The half-week is an option in the period-chart instrument.
- Added a searchable full-page method directory and a research library with edition-specific references. implementation choices, observed examples and pending attributions.
- Added an offline single-file distribution. The portable study format, local migration bridge and 37 original Atelier destinations continue to work.

## Build and verify

Use Node.js 22.12+ or 24, npm and Python 3. The browser suites use Chromium at `/usr/bin/chromium` or `CHROMIUM_PATH`. PDF verification also uses Poppler utilities. The walkthrough uses FFmpeg.

```sh
npm ci
npm run build
npm run test:oracle
npm test
npm run test:e2e
npm run test:atlas
node scripts/atlas-performance.mjs
node scripts/demo.mjs
```

For longer tapes, the Intelligence desk computes observations and geometry in a local worker and keeps the latest requested cutoff. The browser proof exercises a 10,000-bar import, rapid cursor changes and a missing-volume case.

The production build writes installable assets to `dist/` and the self-contained edition to `release/`. Proof files include desktop and phone captures, a replay dossier, a point-in-time study JSON and the two browser reports.

## Research records

[Research and design master prompt](CYPHR-Atlas-Master-Prompt-v2.md) · [Primary-source reading notes](docs/atlas-research.md) · [Chart and retest conventions](docs/research-price.md) · [Tape and seasonality studies](docs/research-tape.md) · [Evidence protocol](docs/evidence.md) · [Original module parity](docs/catalog-parity.md) · [Migration guide](docs/migration.md) · [Fonts and drawings](docs/assets.md) · [Release verification and mobile measurements](docs/atlas-validation.md) · [Browser verification](docs/verification.md) · [Atlas interaction checks](proof/atlas-verification.json)

Historical sources support different levels of attribution. The Sourcebook marks printed charts, accessible edition text, compiled lessons, contents-only references and unresolved variants. The bundled comparisons describe their own inputs and study windows. Browser acceptance covers the tested Chromium build. Exchange holiday calendars, licensed live prices and field performance require separate data or measurement.

## Contributing & Security

See [CONTRIBUTING.md](./CONTRIBUTING.md) for prerequisites and verification steps, [SECURITY.md](./SECURITY.md) for vulnerability reporting, [CHANGELOG.md](./CHANGELOG.md) for release history, and [LICENSE](./LICENSE) for the MIT License.
