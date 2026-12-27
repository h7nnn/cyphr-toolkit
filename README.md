# CYPHR Graticule
## CYPHR Toolkit 4.1 · Export cards

[Live chart](https://cyphrlabs.net/) · [Interactive BTC lesson](https://cyphrlabs.net/#/demo) · [Quick start](START-HERE.md) · [Calculation and design guide](docs/core-seven.md) · [Master build prompt v8](CYPHR-Master-Prompt-v8.md)

**Chart** opens a close-density surface on the active local CSV study or a labelled synthetic BTC lesson. Drag to rotate, pin a sample and choose **Replay here** to recalculate through that close. Switch to **Candles** for the price axis, wick tests and fan geometry. Open **Live** for market data.

[Surface guide and formula](docs/close-field.md) · [Calculation checks](docs/verification-seven.md) · [Audit and compare experiments](docs/evidence.md#compare-a-saved-run-with-the-current-rules) · [Method origins](docs/method-provenance.md) · [Competitive research](docs/competitive-research.md)

Seven instruments share one reading. Use **1–7** to move from Golden Node through Numerology, **/** to ask for a drawing and **?** for the quick tour. Rewind the chart to see what was known at each close. Inspect a calculation with **Explain**. **Table** and the dial reveal the full set of values. Use the bell to watch Kraken levels while the current Live desk is visible. Optional on-device language, speech and image features depend on the browser. Every measurement is also available through direct controls.

Try the lesson. Start with **04 Square of 9**. Four tools meet at 69,169.00, but two use the same formula. The high missed that level by 6.50. Press **5** and advance one bar to see just the fan move to 69,181.50. These are synthetic teaching bars.

On Live the research desk remains available below the chart. Its independent report displays its own market cutoff. Use **Combine** next to Ask CYPHR to combine chart tools. The navigation bar’s **Studies** opens the broader research archive.

The Live desk opens in Auto. **Choose anchor** selects any loaded, completed candle, its OHLC field and the direction of the fan. **Restore Auto** hands that timeframe back to the closing-swing rule. The close brief, anchor history, time and price calendar, scale comparison, price-zone map and blind replay are available on the same desk.

Market tape opens on BTC/USD at 15 minutes and remembers the last chosen market. Choose Open gold for XAU/USD or use the market selector for crypto and major FX. Deriv supplies gold quotes and Kraken supplies exchange trades. Both connections are public and keyless. The timeframe map calculates six independent anchors. The desk selects the latest confirmed closing pivot, calibrates the fan and runs the 53-method register on completed bars. Each report records the source, UTC cutoff and paired direction checks. Gold also offers a held-out Square of Nine touch test and replayable setup exports. The Intelligence screen supports bar-by-bar replay.

## Open the toolkit

**Deploy ZIP.** Upload the deploy ZIP to Cloudflare Pages Direct Upload or extract its contents into your HTTPS static site's publish directory. The archive has `index.html` at its root. There is no build step or feed credential to configure. Market tape runs while its tab is visible. If the provider is unavailable, the desk labels any saved candles and retries on reconnection. [Feed conventions and research rules](docs/live-markets.md)

**Single file.** Open `CYPHR-GRATICULE.html` from the release archive in a current Chromium browser. It includes its fonts, calculation workers, source notes and offline research tools. The equivalent build output is `release/CYPHR-GRATICULE.html`. Use a portable study JSON to keep a copy of work or transfer it between files, browser profiles or devices. Local file storage behavior varies by browser.

**Local preview from source.** From the source checkout after building, run the following command and open the printed local address. The included Node.js server serves the built files from `dist/` on loopback.

```sh
node scripts/serve.mjs
```

Open `http://127.0.0.1:4173/`. Once the footer reads **Available offline**, the browser has cached the app. Use the same origin and browser profile to return to saved studies. For HTTPS hosting, publish only `dist/` and return 404 for missing paths. Hash navigation works at the root or a subdirectory. Keep the source archive outside the site directory.

**Settings → Meridian instruments** opens the [Meridian view](https://cyphrlabs.net/#/meridian) with Relief, Contours and the articulated instrument. Chart opens the close-density study by default.

## Export cards

Use the Chart camera to share a calculated table or the candle chart. Choose Atelier or Noir, landscape, square or portrait and an optional signature. Export the displayed page to PNG, clipboard or print. [Sizes, rounding, sources and replay behavior](docs/export-cards.md)

From Live, choose **Export card** for a snapshot of the last completed candle. From **Exports**, choose **Preview card** for the active study. The chart, reading and cutoff are frozen together when you open the preview. Table-based methods use labelled rows. Kraken report JSON includes the closed-candle dataset. For gold, Export setup card diagrams the rule and Save setup JSON records the cutoff for reloading from Deriv. Raw broker data stays in memory.

## Security patch and identity

Edition 2.0.1 uses the supplied wireframe-bat reference in the masthead, install icons and exported plates. The installable build serves the logo separately and the standalone edition embeds the same image. Both editions validate local files and encode stored research fields before rendering. Import supports UTF-8 CSV and supported JSON records up to 32 MiB and 100,000 bars.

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
- **Plate** supports CSV, a 3840 × 2160 PNG, print/PDF and a checksummed study JSON. Reopening a portable study verifies its integrity and recomputes the raw output.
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
npm run test:surface
npm run test:meridian
npm run test:cards
npm run benchmark:surface
npm run benchmark:evidence
npm run reference
node scripts/atlas-performance.mjs
node scripts/demo.mjs
```

For longer tapes, the Intelligence desk computes observations and geometry in a local worker and keeps the latest requested cutoff. The browser proof exercises a 10,000-bar import, rapid cursor changes and a missing-volume case.

The production build writes installable assets to `dist/` and the self-contained edition to `release/`. Proof files include desktop and phone captures, a replay dossier, a point-in-time study JSON and the two browser reports.

## Research records

[Research and design master prompt](CYPHR-Atlas-Master-Prompt-v2.md) · [Primary-source reading notes](docs/atlas-research.md) · [Chart and retest conventions](docs/research-price.md) · [Tape and seasonality studies](docs/research-tape.md) · [Evidence protocol](docs/evidence.md) · [Original module parity](docs/catalog-parity.md) · [Migration guide](docs/migration.md) · [Fonts and drawings](docs/assets.md) · [Release verification and mobile measurements](docs/atlas-validation.md) · [Browser verification](docs/verification.md)

Historical sources support different levels of attribution. The Sourcebook marks printed charts, accessible edition text, compiled lessons, contents-only references and unresolved variants. The bundled comparisons describe their own inputs and study windows. Browser acceptance covers the tested Chromium build. Exchange holiday calendars, licensed live prices and field performance require separate data or measurement.
