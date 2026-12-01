# CYPHR Atlas application security review

**1 December 2026 · Atlas 2.0.1**

Two findings need the site owner’s attention. The supplied Atelier 18.2 code allowed anonymous access to shared alert rules and use of configured notification services. Its HTML also contained a Twelve Data credential. Atlas removes those server actions and the credential. A separate containment update can close the old endpoints while the original site is being replaced. Provider revocation and changes to any live deployment are unverified.

## Scope and evidence

Reviewed the supplied Atelier ZIP, the Atlas 2.0.0 source and release, the 2.0.1 source, both optional server adapters, the installable build and the standalone HTML. The threat model grants the caller control of request fields, local files, browser storage and frontend code. An attacker who controls their own browser can alter local research results. An integrity checksum detects a mismatch with the recorded computation. It does not authenticate an author.

The status at each finding describes the incoming code. A FAIL identifies the affected edition. The last column of the register records the delivered fix. For an absent feature, the cited code is the relevant routing, storage or calculation boundary. The low severity in those rows expresses current exposure. No placeholder accounts, payment handlers or databases were added.

An `Atelier` path refers to a member of the supplied `cyphr-toolkit-atelier-v18.2.zip`. An `Atlas 2.0.0` path refers to that original release. Bare paths point to the included 2.0.1 source. Dependency advisories, local file checks and tests are evidence for this review. Daybreak Defense Factory returned access denied for this workspace. A cloud scan requires authorized Defense Factory access to the matching repository. No cloud scan ran. Neither hosting-account settings nor live provider credentials were tested.

### 1. Admin routes and privileged APIs · FAIL · high

**Risk.** A caller could make the legacy server use an owner-configured notification account without authenticating. The privileged operation was the alert handler, even though the application had no admin page.

**Evidence.** Atelier `functions/api/alert.js:3` accepts the request, `functions/api/alert.js:10` chooses a destination and `functions/api/alert.js:21` dispatches with the server token. The Netlify equivalent accepts a request at `netlify/functions/alert.mjs:5`. The middleware forwards requests at `functions/_middleware.js:7`. The old scheduled sender reads rule destinations at `netlify/functions/cron-alerts.mjs:25`.

**Fix.** Atlas registers four public market-data readers and local health, rejects other handlers and refuses writes. Its browser opt-in header expresses a data preference. It grants no identity or privilege. The legacy overlay retires the privileged routes with HTTP 410 and makes the scheduled sender return before any external call. [Atlas route set](../adapters/readonly.mjs#L7) · [Route rejection](../adapters/readonly.mjs#L18) · [Legacy HTTP containment](../adapters/atelier-containment/functions/api/rules.js#L2) · [Scheduled containment](../adapters/atelier-containment/netlify/functions/cron-alerts.mjs#L2)

```js
export function onRequest() {
  return new Response(null, { status: 410, headers: { 'Cache-Control': 'no-store' } });
}
```

### 2. Object ownership and IDOR · FAIL · high

**Risk.** On a configured Atelier deployment, one caller could read the shared rule list or delete someone else’s rule by ID. Netlify rule records could also disclose a saved webhook URL.

**Evidence.** Atelier `functions/api/rules.js:7` uses one KV key. `functions/api/rules.js:11` returns the entire collection and `functions/api/rules.js:27` selects deletions solely by ID. Netlify `netlify/functions/rules.mjs:11` returns the collection and `netlify/functions/rules.mjs:18` stores the optional webhook. Orders and user profiles are absent in both editions.

**Fix.** The containment handler runs before storage access on both providers. Atlas has no remote rule store. Its study IDs select an IndexedDB record belonging to that browser origin. Anyone sharing the same browser profile can access its studies. [Netlify containment, line 3](../adapters/atelier-containment/netlify/functions/rules.mjs#L3) · [Atlas local read, line 95](../src/store.ts#L95)

```js
// Netlify replacement for the legacy shared-rule handler.
export const config = { path: '/api/rules' };
export default function retired() {
  return new Response(null, { status: 410, headers: { 'Cache-Control': 'no-store' } });
}
```

### 3. Client secrets · FAIL · high

**Risk.** A recipient of the original Atelier HTML could copy its embedded Twelve Data key and consume the associated provider allowance while the credential remains active.

**Evidence.** Atelier `index.html:762` assigns a literal fallback and writes it to browser storage. The verification script matches its exact bytes against both Atlas distributions without printing the value. No matching fallback, private-key signature, supported service-token pattern or database-connection pattern was found in the 37 checked files. Live credential validity and provider scope are unknown. [Migration finding, line 35](migration.md#L35) · [Private comparison, line 84](../scripts/verify-release.py#L84) · [Release receipt](../proof/security-release.json)

**Fix.** Atlas omits the legacy provider key from migration, exposes no user environment prefix through Vite and uses public upstreams in the optional server module. The current client is corrected. **The provider account owner still needs to revoke the exposed credential.** If real webhook URLs were saved in the old shared rules list, rotate those URLs at their providers too. [Backup key selection, line 4](../src/legacy-backup.ts#L4) · [Vite setting, line 25](../vite.config.ts#L25)

```ts
// vite.config.ts
envPrefix: [],
// src/legacy-backup.ts
const keys = [...listKeys, ...preferenceKeys];
```

### 4. Price tampering · NOT APPLICABLE · low

**Risk.** Editing an anchor changes a local study. There is no merchant price, checkout endpoint, bill or inventory write.

**Evidence and disposition.** Atlas `src/model.ts:52` computes a study snapshot. `src/main.ts:876` validates the research input. `adapters/readonly.mjs:14` rejects server writes. Atelier `index.html:651` uses its input in a Golden Node calculation. The relevant server guard is `if (request.method !== 'GET') return error(…, 405)`. No pricing code change is required. [Computation](../src/model.ts#L52) · [Server boundary](../adapters/readonly.mjs#L14)

### 5. Quantity tampering · NOT APPLICABLE · low

**Risk.** Neither edition accepts order quantities. The optional server reader accepts a count of public market records, which can affect request cost.

**Evidence and disposition.** Atelier `functions/api/klines.js:5` parsed a read limit. Atlas `adapters/readonly.mjs:25` checks a positive integer string and caps depth at 100 and klines at 1,000. Zero, negatives, fractions and counts above the route maximum are rejected by the server. No order-quantity fix is required. [Read limit, line 25](../adapters/readonly.mjs#L25)

```js
/^[1-9]\d{0,3}$/.test(params.get('limit'))
Number(params.get('limit')) <= (route === 'depth' ? 100 : 1000)
```

### 6. Fake payment confirmation · NOT APPLICABLE · low

**Risk.** The application has no payment intent, payment status, paid entitlement or client-callable settlement transition. A notification webhook in Atelier sent messages.

**Evidence and disposition.** Atlas `adapters/readonly.mjs:7` is the complete downstream dispatch map and `src/exports.ts:57` builds a portable study. Atelier `functions/api/alert.js:15` constructs notification content. There is no payment transition to authenticate and no provider signature handler to patch. [Dispatch map](../adapters/readonly.mjs#L7) · [Study export](../src/exports.ts#L57)

### 7. Coupon replay and races · NOT APPLICABLE · low

**Risk.** There is no coupon, redemption counter, per-user discount or checkout to replay.

**Evidence and disposition.** Atlas `src/store.ts:70` enumerates the local stores and `adapters/readonly.mjs:7` enumerates the dispatched server readers. Atelier `index.html:649` uses “Discounted Buy” as a chart-level label. The local store writes are IndexedDB transactions at `src/store.ts:114`. No coupon code change is required. [Storage inventory](../src/store.ts#L70) · [API inventory](../adapters/readonly.mjs#L7)

### 8. Mass assignment and privilege escalation · NOT APPLICABLE · low

**Risk.** A browser edit cannot confer a server role, credit balance or administrator flag because neither edition exposes an account creation or profile update operation.

**Evidence and disposition.** Atlas `src/store.ts:30` creates a study and `src/exports.ts:84` copies only known study fields from a portable record. Atelier `functions/api/rules.js:18` explicitly constructs a rule record. The authorization defect on that route is covered by findings 1 and 2. No account assignment code is required. [Study constructor](../src/store.ts#L30) · [Imported field selection](../src/exports.ts#L84)

```ts
for (const k of Object.keys(st.fields))
  if (typeof x.fields[k] === 'string') st.fields[k] = x.fields[k];
```

### 9. OTP and login brute force · NOT APPLICABLE · low

**Risk.** There are no login attempts, OTPs, password resets, authentication sessions or verification endpoints to guess or replay.

**Evidence and disposition.** Atlas `src/main.ts:61` lists the navigable screens and `adapters/readonly.mjs:18` rejects unknown API routes. Atelier `index.html:763` is a local provider-key preference. Atlas has no identity provider or credential verifier requiring lockout or expiry code. [Screens](../src/main.ts#L61) · [API boundary](../adapters/readonly.mjs#L18)

### 10. Prompt injection and unauthorized AI actions · NOT APPLICABLE · low

**Risk.** Atlas has no deployed chatbot, model credentials or tool executor. Research data copied into an external assistant can still influence that separate assistant.

**Evidence.** Atlas `src/intelligence.worker.ts:18` calls a deterministic calculation. `src/intelligence-view.ts:204` downloads a Markdown brief. Atelier `index.html:763` uses the browser’s text-entry prompt. No application input reaches a model.

**Hardening.** The exported brief now places all record fields, including source labels and titles, in fenced JSON. Fixed instructions stay outside. Delimiters, angle brackets and line separators inside a value are escaped and round-trip to the same value. The recipient’s model controls its own permissions. [Serializer, line 493](../src/intelligence-engine.ts#L493) · [Export, line 204](../src/intelligence-view.ts#L204)

```ts
return JSON.stringify(value).replace(/[<>\x60\u0085\u2028\u2029]/g, (c) =>
  '\\u' + c.charCodeAt(0).toString(16).padStart(4, '0'));
```

### 11. Cross-site scripting · FAIL · medium

**Risk.** Saved research text could become markup in Atelier history or a tampered Atlas replay plate, allowing the display or other same-origin research data to be exposed or altered.

**Evidence.** Atelier `index.html:582` reads stored history and `index.html:584` interpolates it into `innerHTML`. Atlas 2.0.0 `src/main.ts:409` reads a stored replay and `src/exports.ts:130` directly interpolates its counts. Atlas 2.0.0 `src/evidence-view.ts:327` likewise assumed a replay seed was numeric. React’s `dangerouslySetInnerHTML` is absent. The actual sinks are handwritten HTML and SVG strings. The stored-plate path was directly reachable without replay validation. The Evidence screen also reproduces imported records before rendering.

**Fix.** Escape dynamic display values in their text and quoted-attribute contexts, including replay counts and IDs. The local server and both HTML builds set a content security policy. Inline event handlers are disabled. The single-file release authorizes its executable script by SHA-256. Generated drawings continue to render. A regression uses a harmless label containing angle brackets and quotes. [Plate counts, line 131](../src/exports.ts#L131) · [Replay seed, line 328](../src/evidence-view.ts#L328) · [HTML encoder, line 3](../src/html.ts#L3) · [Policy, line 37](../scripts/release-files.mjs#L37) · [Standalone hash, line 79](../scripts/standalone.mjs#L79)

```ts
esc(evidence.result.methodTouches)
esc(evidence.result.eligible)
esc(evidence.result.twinTouches)
```

### 12. File upload and local import · FAIL · medium

**Risk.** Atlas 2.0.0 read entire local files before checking size or actual data type. A malformed or very large shared file could occupy memory or stall the recipient’s tab.

**Evidence.** Atlas 2.0.0 `src/main.ts:492` and `src/evidence-view.ts:740` read the selected file. The study confirmation at `src/main.ts:663` read it again. Neither edition has a server upload endpoint. Atlas stores validated research records in IndexedDB. There is no uploaded server file to put under the web root or execute. [Local write, line 118](../src/store.ts#L118) · [HTTP method gate, line 14](../adapters/readonly.mjs#L14)

**Fix.** Both file pickers now check the actual file byte length before reading. They enforce JSON or CSV extensions, compatible declared MIME types, strict UTF-8, structural bounds and recognized content. CSV needs the OHLC columns and valid bars. Evidence must reproduce its manifest and event ledger. Confirmation reuses the reviewed result. The chosen import limits are 32 MiB and 100,000 bars. [File gate, line 45](../src/import-file.ts#L45) · [CSV header check, line 539](../src/data.ts#L539) · [General import, line 501](../src/main.ts#L501) · [Evidence import, line 741](../src/evidence-view.ts#L741) · [Confirmation, line 680](../src/main.ts#L680)

```ts
if (!file.size || file.size > MAX_IMPORT_BYTES)
  throw Error('Choose a nonempty file up to 32 MiB.');
text = new TextDecoder('utf-8', { fatal: true }).decode(await file.arrayBuffer());
```

### 13. Exposed files and development endpoints · FAIL · high

**Risk.** Atelier’s Netlify settings published the project root. Atlas 2.0.0 bound tooling to all interfaces, accepted arbitrary hostnames, pinned an affected Vite version and cached every file found in its output directory. Private files added to the wrong tree could be served.

**Evidence.** Atelier `netlify.toml:10` selected `.`. Atlas 2.0.0 `package.json:7` bound the development server, `vite.config.ts:23` allowed all hosts and `scripts/offline.mjs:11` enumerated the entire build. The incoming dependency audit reported Vite at high severity. These settings establish the exposure path. They do not establish that any specific public host served a dotfile. [Vite advisory](https://github.com/advisories/GHSA-p9ff-h696-f583)

**Fix.** Pin Vite 6.4.6, bind local tooling to loopback, turn off source maps, validate public inputs and build outputs, and serve exact inventoried paths. The server rejects symlinks, never lists directories and sends 404 for unpublished names. The service worker returns the offline shell only for the app root or its exact index path. Netlify publishes `dist`. On another host, select this same output directory. [Dependency, line 25](../package.json#L25) · [Build, line 27](../vite.config.ts#L27) · [File gate, line 30](../scripts/release-files.mjs#L30) · [HTTP lookup](../scripts/serve.mjs#L38) · [Worker, line 27](../scripts/offline.mjs#L27) · [Netlify, line 3](../netlify.toml#L3)

```js
const bytes = files.get(name);
if (!bytes) return end(404);
```

### 14. Database injection and row-level isolation · FAIL · high

**Risk.** Atelier’s fixed-key KV and Blobs operations had no string-built SQL or NoSQL query, but every caller shared one mutable rules collection with no record ownership.

**Evidence.** Atelier `functions/api/rules.js:7` selects one fixed key. `functions/api/rules.js:20` overwrites its value. Netlify `netlify/functions/rules.mjs:4` and `netlify/functions/rules.mjs:28` use the same pattern. The finding is failed isolation. Neither store offers an SQL row-level-security switch. Atlas uses browser-origin IndexedDB and an optional public-data reader. No remote query engine, SQL interpolation or tenant table exists in Atlas.

**Fix.** The replacement legacy handlers return before touching KV or Blobs. Atlas retains only local keyed `get` and `put` operations. As a related export fix, CSV labels that spreadsheet software could interpret as formulas are written as literal text. Signed numeric observations retain their numeric representation. [Containment, line 3](../adapters/atelier-containment/functions/api/rules.js#L3) · [Local read, line 95](../src/store.ts#L95) · [Local write, line 118](../src/store.ts#L118) · [CSV encoding, line 69](../src/html.ts#L69)

```ts
const protectedText = !numeric && /^(?:[\t\r\n]|\s*[=+@-])/.test(text) ? "'" + text : text;
```

## Verification

The final build passed the TypeScript check, 153 unit tests, the independent 115-digit numerical oracle and 22 existing Chromium workflow scenarios. New production-server checks covered both upload pickers, seven viewport widths, offline research and the emblem, seven rejected HTTP paths, and the content security policy. Both old-host containment variants and the inert scheduled entry ran under test. The final npm dependency audit reported zero known advisories. Static checks found zero copies of the archived provider value in the two browser distributions. These results cover the supplied code and locally built release. [Dependency results](../proof/security-dependencies.json) · [Build receipt](../proof/security-release.json) · [Security browser checks](../proof/security-browser.json) · [Atlas workflow checks](../proof/atlas-verification.json) · [Core workflows](../proof/browser-verification.json)

The managed Chromium policy blocked direct `file:` navigation. The standalone test served the exact HTML on loopback, disconnected networking before interaction and verified its calculations, workers and data transfer. The PWA installation and offline restart ran separately.

The shipped Atlas releases pass the checked client-secret, rendering, local-import and publication controls. The code for retired legacy routes also passed its tests. An active copy of the earlier site continues to need the host and provider actions below.

## Finding register

| Issue | Status | Severity | Fix done? |
|---|---|---|---|
| 1. Privileged admin actions | FAIL | high | Yes in Atlas and the old-host containment code. Deployment unverified. |
| 2. Object ownership / IDOR | FAIL | high | Yes in Atlas and the containment code. |
| 3. Shipped credentials | FAIL | high | Partial. Removed from Atlas. Provider revocation unverified. |
| 4. Checkout price | NOT APPLICABLE | low | No change required. |
| 5. Order quantity | NOT APPLICABLE | low | No change required. Server-side reader limits are enforced. |
| 6. Fake payment | NOT APPLICABLE | low | No change required. |
| 7. Coupon replay | NOT APPLICABLE | low | No change required. |
| 8. Privilege mass assignment | NOT APPLICABLE | low | No change required. |
| 9. Login / OTP guessing | NOT APPLICABLE | low | No change required. |
| 10. Prompt injection in an AI bot | NOT APPLICABLE | low | No bot. Exported brief hardened. |
| 11. XSS | FAIL | medium | Yes in Atlas 2.0.1. The legacy UI needs replacement. |
| 12. File handling | FAIL | medium | Yes for local imports. Server uploads are absent. |
| 13. Exposed files | FAIL | high | Yes for the built release and included hosting configuration. |
| 14. Injection / row isolation | FAIL | high | Yes for legacy isolation through route retirement. Database query injection is inapplicable. |

## Three fixes to ship first

1. **Close the legacy server actions.** If Atelier is deployed, apply the containment update or retire that deployment. Disable the scheduled notification sender. This cuts off anonymous access to shared rules and owner-configured delivery.
2. **Revoke the exposed Twelve Data credential.** Review provider usage. Rotate any real webhook URLs saved in the shared Netlify rule list. Publishing a clean Atlas bundle cannot invalidate a credential someone already copied.
3. **Publish the verified Atlas 2.0.1 `dist/`.** Replace the old HTML and serve the restricted output directory. This ships the stored-text fix, bounded imports, patched tooling and protected offline shell together.
