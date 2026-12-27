# Security policy

Report suspected problems privately through [GitHub private reporting](https://github.com/h7nnn/cyphr-toolkit/security/advisories/new) or email admin@cyphrlabs.net. Include the version and the affected feature. Never post credentials, private studies or sensitive reproduction details to public issues.

## Current distribution

Use the [latest stable release](https://github.com/h7nnn/cyphr-toolkit/releases/latest). Previous editions and copies obtained elsewhere can contain retired integrations. Treat exposed credentials as compromised. Revoke them at the provider, review usage, and retire affected copies. Unpublishing software does not invalidate a credential or erase copies from Git history.

CYPHR Toolkit is a client-side application. Only `dist/` is deployed. The browser uses public market connections. No provider credential belongs in the client or its build environment. The optional legacy containment adapters are separate from the hosted site. Imported studies and saved preferences stay on the device unless explicitly exported. Do not treat browser storage as a credential vault.

The Vercel deployment applies the headers in `vercel.json`. The standalone HTML has its own embedded content policy. The service worker caches the application assets. Checksums help detect mismatches, but are not proof of who published a file.

[Verification and release controls](docs/release-security.md) · [Historical Atlas review](docs/security-audit.md)
