# CYPHR Atlas 2.4.0

## Open or deploy

Open `release/CYPHR-GRATICULE.html` for the standalone toolkit, or upload `release/CYPHR-Atlas-2.4.0-DEPLOY.zip` directly to Cloudflare Pages. The same deployable site is unpacked in `dist/`. Use HTTPS for installation and offline caching. The local app fetches public Kraken and Deriv data while its market tab is visible and online.

## Choose an anchor

Select a market and interval. Auto updates Gann levels from completed candles. The close brief explains changes, and selecting a swing highlights the candles used to confirm it.

Choose **Choose anchor** to use any loaded candle. Select its UTC opening time, price field and fan direction, then press **Use this anchor**. **Restore Auto** returns that market and timeframe to automatic selection. The automatic score and six-timeframe table retain the mechanical rule for comparison.

Gold setup files contain the replay instructions and UTC times. Reopening a setup requests the available broker history. Kraken study and review files can carry their observed candles.

## Work with the source

The project uses TypeScript, Vite and npm. The release was built with Node.js 24.22.3. From the folder containing `package.json`, run the following commands.

```sh
npm ci
npm run build
npm test
npm run test:oracle
```

`npm run dev` starts the development app. The Python arithmetic checks use Python 3. The browser suites use Chromium and support a `CHROMIUM_PATH` environment variable. Run `npm run test:live`, `npm run test:gold`, `npm run test:atlas` and `npm run test:e2e` to exercise the principal journeys. The live and gold suites use repeatable fixtures by default. Set `CYPHR_LIVE_NETWORK=1` to exercise the public venues.

## Inside the archive

- `src/` contains the UI, anchor engine, calculations, replay and export logic.
- `public/` contains the logo, local fonts, licenses and hosting headers.
- `scripts/` and `tests/` contain the build process, independent arithmetic checks, regression fixtures and browser journeys.
- `docs/` contains the sourcebook, Gann research, feed conventions, migration notes and historical security review.
- `proof/` contains verification records and research examples. `proof/edition-2.4/` contains the checks and examples for this release.
- `adapters/` contains the host adapters and separately scoped Atelier migration materials.
- `CYPHR-Atlas-Master-Prompt-v2.md` contains the research and design master prompt.
- `SHA256SUMS.txt` lists SHA-256 checksums for the packaged files.

See [the application guide](README.md) and [the market conventions](docs/live-markets.md) for details.
