import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { lstat, readFile, writeFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import { browserPolicy, releaseInventory } from './release-files.mjs';

const json = async (name) => JSON.parse(await readFile(name, 'utf8'));

// Check the known legacy fallback form without shipping a value, digest or archive.
// Report a path only. No candidate credential is ever sent to a provider.
export function assertCredentialFree(path, text) {
  const literal = /\bTDKEY['"]?\s*[:=]\s*(?:[^\n;]{0,220}?(?:\|\||\?\?)\s*)?['"`][\w-]{16,}['"`]/i;
  const query = /\bapi\.twelvedata\.com\/[^\s'"`]{0,500}?[?&]apikey=[\w-]{16,}/i;
  if (literal.test(text) || query.test(text))
    throw Error('Remove the embedded market provider credential in ' + path);
}

export function checkWorkflow(path, text) {
  for (const match of text.matchAll(/^\s*(?:-\s*)?uses:\s*['"]?([^\s'"#]+)/gm)) {
    if (!match[1].startsWith('./') && !/@[a-f0-9]{40}$/.test(match[1]))
      throw Error('Pin external actions to full commit IDs in ' + path);
  }
}

export function validateVersion(version, lock, tag = 'v' + version) {
  if (
    !/^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/.test(version) ||
    lock.version !== version ||
    lock.packages?.['']?.version !== version ||
    tag !== 'v' + version
  )
    throw Error('Package version, lockfile and stable tag must agree.');
  return tag;
}

export function checkDelivery(config, policy) {
  if (
    config.outputDirectory !== 'dist' ||
    config.installCommand !== 'npm ci' ||
    config.buildCommand !== 'npm run build:vercel'
  )
    throw Error('Vercel must run the verified build and publish only dist.');
  function requireHeader(source, key, value) {
    const entries = config.headers
      .filter((r) => r.source === source)
      .flatMap((r) => r.headers)
      .filter((h) => h.key.toLowerCase() === key);
    if (entries.length !== 1 || entries[0].value !== value)
      throw Error('Unexpected Vercel policy for ' + source + ' ' + key);
  }
  for (const [key, expected] of Object.entries({
    'content-security-policy': policy + "; frame-ancestors 'none'",
    'x-frame-options': 'DENY',
    'x-content-type-options': 'nosniff',
    'referrer-policy': 'no-referrer',
    'cross-origin-opener-policy': 'same-origin',
    'cross-origin-resource-policy': 'same-origin',
    'strict-transport-security': 'max-age=63072000; includeSubDomains; preload',
    'permissions-policy': 'camera=(), microphone=(self), geolocation=(), payment=(), usb=()',
  }))
    requireHeader('/(.*)', key, expected);
  requireHeader('/sw.js', 'cache-control', 'no-cache');
  requireHeader('/assets/(.*)', 'cache-control', 'public, max-age=31536000, immutable');
}

async function checkSource(write) {
  // Enumerate Git's tracked files, never arbitrary paths from a checksum manifest.
  const names = execFileSync('git', ['ls-files', '-z'], { encoding: 'utf8' })
    .split('\0')
    .filter((name) => name && name !== 'SHA256SUMS.txt')
    .sort();
  const sums = [];
  for (const path of names) {
    if (!(await lstat(path)).isFile()) throw Error('Unexpected non-file in release: ' + path);
    const data = await readFile(path);
    if (!data.includes(0)) {
      const text = data.toString('utf8');
      assertCredentialFree(path, text);
      if (/^\.github\/workflows\/.*\.ya?ml$/.test(path)) checkWorkflow(path, text);
    }
    sums.push(createHash('sha256').update(data).digest('hex') + '  ' + path + '\n');
  }
  const manifest = 'SHA256SUMS.txt';
  if (write) await writeFile(manifest, sums.join(''));
  else if ((await readFile(manifest, 'utf8')) !== sums.join(''))
    throw Error(
      'Source files differ from SHA256SUMS.txt. Review changes, stage new files and run npm run checksums.',
    );
  console.log(names.length + ' tracked files checked.');
}

async function checkBuild() {
  const files = (await releaseInventory('dist')).map((name) => 'dist/' + name);
  files.push('release/CYPHR-GRATICULE.html', 'release/CYPHR-Preview.html');
  for (const file of files) {
    const data = await readFile(file);
    if (!data.includes(0)) assertCredentialFree(file, data.toString('utf8'));
  }
  const index = await readFile('dist/index.html', 'utf8');
  if (!index.includes('content="' + browserPolicy() + '"'))
    throw Error('Missing or incorrect browser policy in the deployed HTML.');
  console.log(files.length + ' built files checked.');
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const mode = process.argv[2];
  validateVersion((await json('package.json')).version, await json('package-lock.json'), process.argv[3]);
  checkDelivery(await json('vercel.json'), browserPolicy());
  if (mode === '--build') await checkBuild();
  else if (mode === '--source' || mode === '--write-sums') await checkSource(mode === '--write-sums');
  else throw Error('Expected --build, --source or --write-sums.');
}
