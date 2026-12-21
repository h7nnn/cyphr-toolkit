# CYPHR Graticule
## Meridian · Edition 4.0.0

[Live chart](https://cyphrlabs.net/) · [Interactive BTC lesson](https://cyphrlabs.net/#/demo) · [Quick start](START-HERE.md) · [Calculation and design guide](docs/core-seven.md) · [Master build prompt v8](CYPHR-Master-Prompt-v8.md)

**Relief** opens on a black chart. Follow the white line through the closing prices. The electric mint tag shows the selected tool’s result. Select it for the arithmetic. The ridges use smoothed copies of the visible closes and carry no additional market observations.

Point to a close to inspect it. Tap to rewind or move the slider one candle at a time. **Candles** shows the full range of each bar. **Instrument** opens the brushed silver dial. All three views share the same replay cursor. Drag the dial to adjust a setting, click it for the value table or choose **Explode** to inspect its four parts. [Design and verification](docs/meridian.md)

Try the synthetic BTC lesson. **Square of 9** reads **69,169.00**. Four tools meet there, with two sharing one formula. The candle high fell short by **6.50**. Press **5** for Gann Angles and advance one bar. The fan moves to **69,181.50**. Press **4** to check the unchanged root step.

Use **1–7** to choose a tool, **/** for Ask CYPHR and **?** for the quick tour. **Combine** saves a set of chart tools. **Studies** opens the research archive. Optional language, speech and image features depend on the browser. All measurements are available through direct controls.

The **Market research** section below the chart has its own labelled cutoff. The Live desk opens in Auto. **Choose anchor** selects any loaded, completed candle, its OHLC field and the direction of the fan. **Restore Auto** hands that timeframe back to the closing-swing rule. The close brief, anchor history, time and price calendar, scale comparison, price-zone map and blind replay are available on the same desk.

Market tape opens on BTC/USD at 15 minutes and remembers the last chosen market. Choose Open gold for XAU/USD or use the market selector for crypto and major FX. Deriv supplies gold quotes and Kraken supplies exchange trades. Both connections are public and keyless. The timeframe map calculates six independent anchors. The desk selects the latest confirmed closing pivot, calibrates the fan and runs the 53-method register on completed bars. Each report records the source, UTC cutoff and paired direction checks. Gold also offers a held-out Square of Nine touch test and replayable setup exports. Open **Replay** for bar-by-bar study of a saved dataset.

## Open the toolkit

**Deploy ZIP.** Upload the deploy ZIP to Cloudflare Pages Direct Upload or extract its contents into your HTTPS static site's publish directory. The archive has `index.html` at its root. There is no build step or feed credential to configure. Market tape runs while its tab is visible. If the provider is unavailable, the desk labels any saved candles and retries on reconnection. [Feed conventions and research rules](docs/live-markets.md)

**Single file.** Open `CYPHR-GRATICULE.html` from the release archive in a current Chromium browser. It includes its fonts, calculation workers, source notes and offline research tools. The equivalent build output is `release/CYPHR-GRATICULE.html`. Open `CYPHR-Preview.html` to start directly on the synthetic BTC lesson. Use a portable study JSON to keep a copy of work or transfer it between files, browser profiles or devices. Local file storage behavior varies by browser.

**Local preview from source.** From the source checkout after building, run the following command and open the printed local address. The included Node.js server serves the built files from `dist/` on loopback.

```sh
node scripts/serve.mjs
```

Open `http://127.0.0.1:4173/`. Once the footer reads **Available offline**, the browser has cached the app. Use the same origin and browser profile to return to saved studies. For HTTPS hosting, publish only `dist/` and return 404 for missing paths. Hash navigation works at the root or a subdirectory. Keep the source archive outside the site directory.

## Export cards

For the lesson and Kraken markets, the camera saves a 3840 × 2160 plate of the selected candle and calculation. Choose **Candles** or **Contours** to set the chart on that plate. In Live’s research section, **Export card** uses the market report’s cutoff. From **Exports**, choose **Preview card** for the active study. Choose square or landscape, then save the PNG or print the same layout to PDF. The chart, reading and cutoff are frozen together when you open the preview. Table-based methods use labelled rows. Kraken report JSON includes the closed-candle dataset. For gold, Export setup card diagrams the rule and Save setup JSON records the cutoff for reloading from Deriv. Raw broker data stays in memory.

## Security patch and identity

The square spiral identifies Meridian in the masthead, install icons and Core Seven plates. The saved-study card format retains the wireframe bat introduced in edition 2.0.1. The standalone edition embeds both marks. The hosted and standalone versions validate local files and encode stored research fields before rendering. Import supports UTF-8 CSV and supported JSON records up to 32 MiB and 100,000 bars.

For a site still running Atelier 18.2, the original rules and notification services require attention. The complete findings include exact source locations, applied remedies and the actions that require a provider or hosting account. [14-item security audit](docs/security-audit.md) · [Atelier containment instructions](adapters/atelier-containment/README.md)

## Read a tape

1. Open **Replay**. The first study contains 64 simulated weekday bars beginning at 23,450 points. Its date, source, quote unit and observation count are visible. These bars are a seeded teaching dataset.
2. Move **Replay cursor** or use its previous and next buttons. Open a row in **Observation ledger** for the arithmetic, input observations, timing and historical reference. The fan uses the displayed range divided by elapsed observed bars. Its angle on a screen depends on both axis scales.
3. Use **Save a ... study through this bar** inside an available finding. The app saves a new study whose embedded dataset physically ends at the selected bar. Return to **Studies** to reopen the original tape. **Download research prompt** exports a Markdown dossier for the selected cutoff.
4. Open **Methods** to find an instrument by a term such as *three point*, *volume*, *anniversary* or an Atelier label. A family filter and search can be used together. The index preserves its filter in the URL. Every method has inputs, an inspectable result and a source record.
5. Choose **Import data** to supply a CSV with `timestamp,open,high,low,close` and optional `volume`. Review timezone, symbol, quote unit, timeframe, adjustment status and the normalization report. Open **Replay** on the imported study.

## Reproduce a construction

- In **Square of Nine**, the 23,450 anchor gives 23,603.38 at +90°. The next detent gives 23,641.81 at +112.5°. The drawing, highlighted neighbor, inspector and exports use the same calculation.
- In **Angle fan**, 2.50 points per bar gives 23,510.00 at bar 24. Set the scale to 5.00 to obtain 23,570.00.
- In **Evidence**, the independent synthetic experiment has 24 four-bar windows. Its method touches eight windows and its fixed matched twin touches nine. The paired difference is −4.2 percentage points and the verdict is **Insufficient data**.
- **Exports** supports CSV, a 3840 × 2160 PNG, print/PDF and a checksummed study JSON. Reopening a portable study verifies its integrity and recomputes the raw output.
- Open the command palette with **Ctrl K** or **⌘ K**. For example, `sq9 23450 +90` and `fan 23450 u=2.5 bars=24` open the corresponding instrument with those values.

## What changed in edition 2.0

- Added the as-of research desk, physical study slices and downloadable research briefs. Changed the opening layout to an architectural spread with live OHLC and explicit chart scales. The cover and method diagrams are drawn from data. The light, dark, high-contrast and system appearances are local preferences.
- Added historical half-week, weekly and monthly high-low charts, a three-point reversal chart, old-extreme retests, closing credits/debits, relative strength, volume and range, campaign comparison and an annual seasonal-extremes register. The half-week is an option in the period-chart instrument.
- Added a searchable full-page method directory and a research library with edition-specific references, implementation choices, observed examples and pending attributions.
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
npm run test:live
npm run test:gold
npm run test:seven
npm run test:meridian
npm run reference
node scripts/atlas-performance.mjs
node scripts/demo.mjs
```

For longer tapes, the Intelligence desk computes observations and geometry in a local worker and keeps the latest requested cutoff. The browser proof exercises a 10,000-bar import, rapid cursor changes and a missing-volume case.

The production build writes installable assets to `dist/` and the self-contained edition to `release/`. Proof files include desktop and phone captures, a replay dossier, a point-in-time study JSON and the two browser reports.

## Research records

[Research and design master prompt](CYPHR-Atlas-Master-Prompt-v2.md) · [Primary-source reading notes](docs/atlas-research.md) · [Chart and retest conventions](docs/research-price.md) · [Tape and seasonality studies](docs/research-tape.md) · [Evidence protocol](docs/evidence.md) · [Original module parity](docs/catalog-parity.md) · [Migration guide](docs/migration.md) · [Fonts and drawings](docs/assets.md) · [Release verification and mobile measurements](docs/atlas-validation.md) · [Browser verification](docs/verification.md)

Historical sources support different levels of attribution. The Sourcebook marks printed charts, accessible edition text, compiled lessons, contents-only references and unresolved variants. The bundled comparisons describe their own inputs and study windows. Browser acceptance covers the tested Chromium build. Exchange holiday calendars, licensed live prices and field performance require separate data or measurement.
