# Browser verification

Run `npm run build && npm run test:e2e` to test a built application. Set `GRATICULE_URL` to exercise an existing production preview. The script uses system Chromium and isolated profiles. It writes screenshots, exports, and machine-readable observations to `proof/`.

Chromium 156.0.8078.79. Captured 2026-12-27T06:51:23.691Z.

| Scenario | Result |
|---|---|
| opening-journey | passed |
| plate-exports | passed |
| fresh-import | passed |
| offline-installation | passed |
| worker-update | passed |
| installed-app | passed |
| edit-and-click | passed |
| screen-and-keyboard | passed |
| mobile-reflow | passed |
| contrast-states | passed |
| archival-routes | passed |
| research-drawings | passed |
| legacy-and-storage | passed |
| import-and-workers | passed |
| mobile-performance | passed |

## Mobile lab sample

Headless Chromium, cold 390 × 844 mobile viewport, DPR 2, 4× CPU slowdown, 150 ms RTT, 1.6 Mbit/s down, 0.75 Mbit/s up. Dataset: 64 synthetic daily bars.

| Measurement | Observed | Target |
|---|---:|---:|
| Initial-route JavaScript, gzip level 9 | 107.1 KiB | ≤170 KB |
| Largest contentful paint | 3112 ms | ≤2,500 ms |
| Longest observed Event Timing interaction | 592 ms | ≤200 ms |
| Cumulative layout shift | 0.0007 | ≤0.1 |

The interaction measurement covers the sampled controls. Event Timing reports events lasting at least 16 ms. Field percentiles require real-user observations.

## Reproduction artifacts

The normal Plate controls produced a 3840 × 2160 PNG, CSV, and versioned JSON. Chromium rendered 2 tagged PDF pages through the print stylesheet. The document text includes the selected angle, level, engine version, build identifier, and notice.

The application installed 42 cached assets. A fresh workspace profile opened Evidence, Sourcebook, the study archive, and Plate with Chromium offline after the installation finished.

## Accessibility

Axe checked WCAG A and AA rules on 7 screen and theme combinations. Browser checks also exercised keyboard focus, readable data tables, 320 px and 390 px reflow, and reduced-motion selection. Inspect unresolved and incomplete rules in the JSON evidence.

- Evidence / 0 automated violations.
- Evidence rule comparison / 0 automated violations.
- Plate / 0 automated violations.
- Workspace dark / 0 automated violations.
- Workspace light / 0 automated violations.
- Workspace high contrast / 0 automated violations.
- Workspace 320 px / 0 automated violations.

Computed sRGB contrast ratios include the active hover filter and disabled opacity.

| Rendered pair | Ratio |
|---|---:|
| Primary text on desk | 17.94∶1 |
| Secondary readout label | 8.42∶1 |
| Primary action hover | 17.67∶1 |
| Focus on paper | 7.13∶1 |
| Interactive input boundary | 3.16∶1 |
| High contrast secondary text | 15.41∶1 |
| Light theme action | 8.68∶1 |
| Disabled local replay with no dataset | 2.97∶1 |

A separate regular Chromium profile returned zero installability errors. It installed the app, launched the installed app with networking disabled, and reproduced the next detent. Headless Chromium reported browser display mode for the launched window.

[Full browser observations](../proof/browser-verification.json)
