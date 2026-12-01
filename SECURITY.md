# Security Policy

## Reporting a Vulnerability

Do not publish credentials, personal data, or exploit details in public issues.
Report vulnerabilities privately via GitHub Private Vulnerability Reporting on `h7nnn/cyphr-toolkit` or email `admin@cyphrlabs.net`.

## Architecture & Safeguards (CYPHR Graticule Atlas 2.0.1)

- **Static, Zero-Secret Client**: Atlas 2.0.1 is a local-first static application (`dist/`) with no embedded third-party API keys (`envPrefix: []` in `vite.config.ts`) and no server-side alert/rule/proxy endpoints.
- **Retired Legacy Endpoints**: All legacy Atelier 18.2 serverless handlers (`functions/api/alert.js`, `rules.js`, `proxy.js`, `netlify/functions/cron-alerts.mjs`) have been removed from `main`.
- **Strict CSP & HTTP Security Headers**: Served with `default-src 'none'`, `script-src 'self'`, `frame-ancestors 'none'`, `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: no-referrer`, `Permissions-Policy`, and HSTS (`vercel.json` and `public/_headers`).
- **Audit Record**: Full 14-item security review is maintained in [`docs/security-audit.md`](docs/security-audit.md).
