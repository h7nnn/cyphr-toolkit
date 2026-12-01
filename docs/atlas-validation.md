# Atlas release verification

The production edition passed 153 automated tests, the independent 115-digit arithmetic oracle, 15 original-workflow browser scenarios and 7 Atlas browser scenarios. The two earlier v1 study exports checked during this release reopened at 23,641.81 with their original 64 bars.

## Opening and replay

- New-profile opening spread.
- Cutoff, source and saved study.
- Method discovery.
- Offline Atlas routes.
- Imported history and manual study.
- Standalone HTML with offline controls.
- Ten-thousand-bar standalone replay.

The historical readout was evaluated at bar 24, inspected against its historical source, saved as a separate dataset and exported. The embedded data ended at the selected timestamp. A 10,000-bar imported tape was also replayed in the single-file edition. Its local worker returned the newest selected cutoff while the controls accepted further changes.

## Cold mobile observations

Three fresh Chromium profiles loaded the Intelligence landing page at 390 × 844, DPR 2, 4× CPU slowdown and 150 ms round-trip latency. The network profile used 1.6 Mbit/s down and 0.75 Mbit/s up. The source was the 64-bar synthetic daily tape.

| Run | LCP | CLS | Longest sampled interaction | Startup JS, gzip |
|---|---:|---:|---:|---:|
| 1 | 2244 ms | 0.0632 | 128 ms | 105.0 KiB |
| 2 | 2136 ms | 0.0632 | 80 ms | 105.0 KiB |
| 3 | 2060 ms | 0.0632 | 104 ms | 105.0 KiB |

The median LCP was 2.14 s. The interaction column comes from Event Timing during a cursor step and an expanded observation. Field percentiles require measurements from actual users.

## Security checks

The application security review includes line references for all 14 requested controls and records the original Atelier findings. A separate browser run exercised the new import gates, registered research routes, logo and HTTP security policy. [Audit](security-audit.md) · [Release receipt](../proof/security-release.json) · [Browser security checks](../proof/security-browser.json)

## Distribution and boundaries

The standalone HTML embeds its workers, fonts, licenses, research prompt and sources. The managed browser blocked direct file-URL navigation. The suite loaded the exact HTML from an isolated local server, disconnected networking and exercised calculations, worker replay, import and export with no further network requests. The separate PWA installation and offline reopening tests used the static distribution.

The browser suite includes automated WCAG checks and keyboard, zoom and touch flows. It used the Chromium build recorded in the reports. The historical register marks the access available for each record, including contents-only locators. The demonstrator contains synthetic bars. It measures its inputs without making a performance claim about the markets.

[Original workflow results](../proof/browser-verification.json) · [Atlas browser results](../proof/atlas-verification.json) · [Three-run mobile profile](../proof/atlas-performance.json) · [Numerical checks](../scripts/oracle.py) · [Example point-in-time study](../proof/volume-at-bar-24.json)
