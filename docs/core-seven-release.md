# Core Seven · 3.0.0 release checks

## Local verification

The source builds with Node.js 24 and npm. Run these commands in a clean source directory with Python 3 and Chromium installed. Use CHROMIUM_PATH if the executable is outside /usr/bin/chromium. Browser tests write local proof files and the main suite refreshes docs/verification.md.

```sh
npm ci
npm run build
npm test
npm run test:oracle
npm run reference
npm run test:seven
npm run test:live
npm run test:gold
npm run test:atlas
npm run test:e2e
python3 scripts/verify-release.py > proof/security-release.json
node scripts/security-browser.mjs
node scripts/atlas-performance.mjs
python3 scripts/package-seven.py
```

The release packaging step uses the Git index. Run it from a Git checkout of the release commit. A source ZIP can build both apps without Git.

| Gate | Observed on 20 December 2026 |
| --- | --- |
| Production and single-file builds | Passed. 42 files in the distribution check, with matching logo and verified standalone script hash. |
| TypeScript and unit tests | 196 tests passed, including 16 Core Seven checks. |
| Arithmetic oracle | Python Decimal verified the aligned lesson and the previous high-precision acceptance vectors. |
| Core chart | All seven instruments, six calendar tables, bulk names, 4K PNG, timeline, keyboard, dial drag, saved studies, language commands and thirteen viewport widths passed. |
| Providers | The live and gold browser suites used deterministic feed fixtures. They exercised linked markets, stale responses, retry, replay, automatic and manual anchors, accessibility, watches and the broker export boundary. |
| Legacy and offline | All 15 primary journeys passed. Atlas covered offline navigation and replay of 10,000 bars. The standalone Core lesson ran from the exact HTML via a network-disabled test route. The managed browser blocks direct file URLs. |
| Performance | Three throttled mobile replay runs measured 2.280, 2.084 and 1.960 seconds to largest contentful paint. The separate general suite measured 2.668 seconds during concurrent testing and 1.780 seconds when run alone. These are lab samples. |
| Scope | Local command paths were exercised. Hardware dictation and a multimodal model require a capable browser with the relevant components available. Real-time background monitoring is outside this static product. |

## Publishing and recovery

The existing Vercel project builds the protected main branch. Check GitHub’s required status and CodeQL results, then compare the deployment source revision with the merged main revision. Check the hashed entry bundle and open the lesson on both cyphrlabs.net and cyphr-toolkit.vercel.app. Use a clean profile so the previous service worker cannot hide the served version.

The version tag v3.0.0 is reserved for this build. The deploy ZIP contains the contents of dist at its root. The full package includes a separate source archive, the 53-entry companion and the screenshots. The root repository checksum list covers tracked source files. The package has its own checksum list.

If a regression blocks study access, promote the last verified production deployment in the existing project. Revert the release change through the normal branch checks. Preserve the user’s IndexedDB, export their work before changing storage, close old tabs and verify the service worker refresh on both domains. Never erase stored studies as an upgrade step.
