# Moving an Atelier study to GRATICULE

A GRATICULE visit on the original browser origin reads compatible v18.2 records into an IndexedDB transaction. The existing localStorage entries stay in place. Overview lists recovered history and watchlist records. A replay action is available when the history string contains enough input to reconstruct the numerical study.

## Portable local backup

Browser storage belongs to its origin. For GRATICULE installed on a different origin, the original Atelier tab must produce the backup. The original History export makes a PNG. Use the supplied bridge for JSON.

1. Open the original v18.2 site in the browser profile that contains your studies.
2. Open the supplied **atelier-bridge.js** file as text. It is in the GRATICULE static build, or under **public** in the source. Review its small list of permitted storage keys.
3. In developer tools for the original Atelier tab, open **Sources → Snippets** in Chromium, create a snippet, paste the bridge text, and run it. The local download is named **cyphr-atelier-local-backup.json**.
4. In GRATICULE Overview, import the JSON and review the counts before saving. Open a recovered record or retain its archived summary. A repeat import of the same file reuses the same record identities.

The bridge runs in the old tab and generates a local Blob download. The permit list, record shape checks, and redaction run before the file is created. A newly served copy of the old site has its own storage and is suitable for testing with synthetic records.

## What the archive kept

| Storage key | Meaning | Migration |
|---|---|---|
| cy_h | Up to 50 records with module alias, input/output display strings, and epoch milliseconds | Preserve timestamps and duplicate actions. Recover values from the archived field grammar. Keep incomplete, uncertain, and unknown records as summaries. |
| cy_wl | Symbol, manual price, last observation, and a timestamp or availability flag | Preserve both prices. Mark a cached observation stale. Preserve the unavailable-feed state and its cached value. |
| cy_adv | Advanced-panel preference | Map explicit 0 or 1 to a Boolean. |
| cy_theme | Atelier or Noir workspace | Map to light or dark. |
| cy_tdays | Historic weekday toggle | Map to explicit weekdays or civil days. Each old calculation lacks its own saved setting. |
| cyExTheme | Atelier or Noir export preference | Preserve the selected appearance. |
| cyExHandle | Optional export signature | Keep a short plain-text handle. Credential-like text is filtered. |
| cy_tdk | Provider configuration | Omit this storage key from reads, backups, and imports. An online integration requires fresh configuration. |

Malformed list members are reported individually. An unreadable collection is reported while valid collections continue. Capture keeps the original localStorage intact, including data the new app cannot interpret. Input and summary text are treated as text, with authorization material, credential-shaped strings, executable markup, and URLs removed. A retired record retains its timestamp and destination notice. The original supplied ZIP remains the authoritative artifact.

Historical replay uses the raw numeric inputs retained by v18.2 where recoverable. For example, the Golden Node record includes the timeframe factor and open. Vibration stores a display-rounded anchor, so it is labeled as a summary with a recovered multiplier. The half-range record omits its optional dates. A six-level audit omits timeframe and tolerance. A projection omits its count basis. Reusing the current preference to fill in those missing facts could change the original result.

## Public comparison and numerical changes

The uploaded ZIP hashes to **b5f9586480438aad2cfbbff04d9c7ec5515721bdfcd9b8bde6cb4110bb3481dd** and contains a 204,903-byte HTML file. On 29 November 2026 the public root returned a 204,788-byte HTML document with SHA-256 **532538e4a477dca93731864831fdd4296d6aa8cf5be839211586dd53fc7f646b**. Both declare 37 IDs and the v18.2 title. The only changed line is 762, the feed-key initialization. The archive carries a bundled fallback. If CYPHR controls that credential, rotate it through the provider account. [Owner’s public root](https://cyphrlabs.net/)

The archive routes with go(module) and .pg sections. Its history shortcut opens a panel and does not restore the old form. GRATICULE uses registry aliases and recorded fields. The original backtest panel is the six-level touch audit. The old history alias backtest points to the projection ledger when the record contains projection evidence. The node-backtest alias points to the touch audit. Ambiguous records retain their summary.

| Construction | Archived behavior | GRATICULE treatment |
|---|---|---|
| Continuous rotation and divisor grids | Vibration clamps a negative root to zero. Hexagon and Square of 12 floor lower prices at 0.0001. Square of 5 squares the signed lower intermediate. | Keep archived replay conventions. New studies expose the zero boundary and a typed domain failure below it. |
| Legacy root steps and angle table | Seven integer root steps. A separate ratio table multiplies a base price without elapsed time. | Legacy destinations retain their identity. The measured spiral and calibrated fan use their own data-space conventions. |
| House ladder and derived panels | gnLevels feeds Golden Node, the live-price indication, module scanners, alerts and the six-level audit. The quick ladder, mixed grid and scanners also recalculate related levels. The watchlist invokes Golden Node with the last or manual price. | Use the shared pure methods and preserve the house factors, level identity, and local observed-price interpretation. |
| Confluence and Terrain | calcCnf, calcGrid and heatSources repeat formula branches. The archive’s heat grouping uses a running centre and caps its display. | Version archived calculations and inspect the full set of contributing levels. Modern Terrain counts each formula family once in a bounded price span. |
| Dates, close pivots and measurements | Weekday counting knows weekends. Close pivots inspect two later closes. Projection produces future date/level rows. The range audit scores six non-anchor levels in one supplied interval. | Distinguish calendar coverage and pivot confirmation. Keep projection and range audit descriptive. Walk-forward experiments use a separate event ledger. |
| Print and history images | Export captures rendered tables. A calendar basis, exact raw price or seed may be missing from saved history. | New Plate exports derive from the current study and carry the reproduction record. Archive summaries stay labeled. |

The 37 observed source-function results and fixture inputs are in the [migration ledger](migration-ledger.md).

## Run the archival checks

From the new project, supply a path to the owner’s original ZIP. Python Playwright and Chromium are needed for the browser comparison. The loopback server uses the Python standard library.

    python3 scripts/baseline.py /path/to/cyphr-toolkit-atelier-v18.2.zip
    python3 scripts/baseline.py /path/to/cyphr-toolkit-atelier-v18.2.zip --serve
    node --import tsx --test tests/legacy.test.ts
    node scripts/baseline-bridge.mjs

The first command pins both input hashes, runs one case per original panel using the original controls, captures additional numerical landmarks, and exercises the browser’s actual bridge download. The second opens a random loopback port for manual inspection. Both replace the provider-key initializer in memory before serving any HTML and block external fetches. The fixture clock is noon UTC on 28 November 2026. Add the optional --write switch to regenerate the measured ledger in a working copy.

## Hosting compatibility

The default release is the static dist directory with hash routes. The original manifest referenced the Quant Vault product, and the original HTML never registered its bundled service worker. GRATICULE supplies its own app-scoped offline shell. The original archive has Cloudflare Pages Functions, Netlify Functions and a static Vercel configuration.

The separate **adapters** directory contains the original read-only health, klines, depth, funding and multi handlers behind a single opt-in adapter. Archive handlers construct fixed provider requests. The adapter validates input parameters, handles upstream failure and adds a UTC observation timestamp to successful external-data responses. Geometry and local storage work with the adapter absent.

The Cloudflare entry exports onRequest and accepts its environment from the Pages context. The Netlify entry uses a v2 request handler and /api/* routing. These files belong in a separately authorized server deployment. A registered client must send the explicit X-Cyphr-Data-Opt-In header with value 1, and the server must set CYPHR_ENABLE_READONLY to 1. Only the local health route is available without those settings. The host test covers default-off, rejected input, success, and feed failure using a stubbed upstream. Live provider entitlements, real host configuration, and commercial access remain unverified.

General URL proxying, writes to notification rules, external message delivery, scheduled monitoring, and catalogues of token recommendations are outside the static geometry build. Their archival source remains in the user’s original ZIP.
