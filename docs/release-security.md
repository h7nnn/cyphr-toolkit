# Release controls

## Before a merge

Use Node 24 and Python 3. The required GitHub status **Build, Typecheck & Test** waits for the candidate and CodeQL jobs. It fails if either fails, is cancelled or is skipped. On pull requests it also requires a successful comparison for the exact head commit from GitHub Advanced Security. A neutral result or missing baseline blocks the merge. Keep the CodeQL workflow path, job ID and language matrix stable so that comparisons continue to work. The candidate job runs the source policy, clean install, dependency audit, Vercel build and test suite, numerical references, browser security checks, Core Seven, export previews and packaging. The tag workflow reuses this job. Permission to write repository contents is confined to the publish job, which has no checkout.

Keep GitHub Actions pinned to full upstream commit IDs. Dependabot checks for updates weekly. Review dependency and workflow updates before refreshing the file inventory, including on automated pull requests. The credential check covers known legacy patterns. It cannot detect every secret.

Stage intended files, then run the following from the repository root.

```sh
npm run checksums
git add SHA256SUMS.txt
npm run check:source
npm ci
npm audit --audit-level=high
npm run build:vercel
npm run test:oracle
npm run reference
mkdir -p proof
python3 scripts/verify-release.py > proof/security-release.json
node scripts/security-browser.mjs
npm run test:seven
npm run test:cards
python3 scripts/package-seven.py
```

Each build verifies the public file inventory, the content policy, the configured headers and caches, and the standalone outputs. Vercel runs the unit tests before its build command succeeds. It follows main independently of GitHub’s post-merge checks. The protected pull request is the place to stop a change before it reaches main. Treat direct pushes and dashboard overrides as separate administrative controls.

## Publishing

Update the stable version in the package and lockfile. Wait for the merged commit's main CI run to succeed. Tag that exact main commit using the package version prefixed with v. The release workflow verifies the tag and versions, rebuilds the candidate and checksums, and confirms the successful main run and both commit IDs immediately before publishing. A stale tag or a mismatch fails closed. Correct the cause and rerun a failed job only while the target is still current. Do not repoint published tags.

## GitHub owner settings

A repository administrator can check the two server-side settings using GitHub CLI with repository Administration permission. Run from a reviewed checkout on an owner-controlled machine. The first command is read-only. The second creates a ruleset preventing update and deletion of version tags and enables immutable future releases. It leaves existing settings and collaborators intact. GitHub does not retroactively make old releases immutable.

```sh
node scripts/github-controls.mjs --check
node scripts/github-controls.mjs --apply
```

A permission error leaves the setting unverified. Check **Settings → Rules → Rulesets** and **Settings → General → Releases** directly. Keep the required status enabled on main. Use independent human approval when a trusted reviewer is available. A sole owner cannot approve their own pull request. Never put an administrative token in repository workflows.

## Deployment verification

Compare the Vercel production commit with main and the published tag. Verify HTTPS, caching, security headers and deployed assets against the distribution. Open the synthetic lesson and check offline reload and a card export. Review Vercel team access, preview protection and any deployment overrides in the authenticated dashboard. A public response cannot confirm those settings.
