# Contributing to CYPHR Graticule

Thanks for taking an interest in `cyphr-toolkit`. This project prioritizes deterministic financial math, strict static security, and zero external runtime bloat.

## Prerequisites
- Node.js 22.12+ or 24
- npm
- Python 3 (for the mathematical oracle suite)
- Chromium at `/usr/bin/chromium` or via `CHROMIUM_PATH` (for browser and Atlas E2E suites)

## Verification Checklist Before Opening a PR
All pull requests targeting `main` must pass `Build, Typecheck & Test` and `CodeQL Security Scan`. Run locally before pushing:
```bash
npm ci
npm run build
npm run test:oracle
npm test
npm run test:e2e
npm run test:atlas
```

## Architectural Rules
1. **Deterministic math:** Use `decimal.js` for financial and geometric calculations where floating-point drift would alter detents, angles, or price targets. Update `scripts/oracle.py` when adding or modifying instruments.
2. **Zero-secret static architecture:** Never introduce serverless API proxies, hardcoded keys, or client-side external network dependencies that weaken the strict CSP (`default-src 'none'; script-src 'self'`).
3. **Input sanitization:** Validate and encode all user-supplied CSV, JSON study, and stored fields before rendering.
4. **Offline parity:** Changes must work in both the installable `dist/` web build and the single-file `release/CYPHR-GRATICULE.html` build.

## Security Vulnerabilities
Do not open public issues for security vulnerabilities. Follow [SECURITY.md](./SECURITY.md).
