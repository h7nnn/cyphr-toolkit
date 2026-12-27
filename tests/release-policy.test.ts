import assert from 'node:assert/strict';
import test from 'node:test';
import { readFile } from 'node:fs/promises';
import { browserPolicy } from '../scripts/release-files.mjs';
import {
  assertCredentialFree,
  checkDelivery,
  checkWorkflow,
  validateVersion,
} from '../scripts/release-policy.mjs';

test('legacy provider fallback is rejected without emitting the value', () => {
  const fake = 'synthetic-example-only'.repeat(2);
  for (const input of [
    'let TDKEY = localStorage.getItem("pref") || "' + fake + '"',
    "const TDKEY='" + fake + "'",
    'https://api.twelvedata.com/time_series?symbol=ABC&apikey=' + fake,
    'const next = { "tdKey": "' + fake + '" }',
  ]) {
    assert.throws(
      () => assertCredentialFree('example.js', input),
      (e: Error) => e.message.includes('example.js') && !e.message.includes(fake),
    );
  }
  assert.doesNotThrow(() =>
    assertCredentialFree('example.js', "let TDKEY=localStorage.getItem('pref')||'';"),
  );
});

test('workflow pins accept full commits and local calls, reject movable refs', () => {
  const action = 'actions/checkout@';
  checkWorkflow('workflow.yml', '  - uses: ' + action + 'a'.repeat(40) + ' # v7.0.1');
  checkWorkflow('workflow.yml', '    uses: ./.github/workflows/candidate.yml');
  for (const version of ['main', 'v7.0.1', 'abc1234', 'v7', 'a'.repeat(39)]) {
    assert.throws(() => checkWorkflow('workflow.yml', '  - uses: "' + action + version + '"'));
  }
});

test('only matching stable package, lockfile and tag versions can be published', () => {
  const lock = { version: '4.1.1', packages: { '': { version: '4.1.1' } } };
  assert.equal(validateVersion('4.1.1', lock, 'v4.1.1'), 'v4.1.1');
  for (const t of ['v4.1.0', '4.1.1', 'v4.1.1-rc', 'v4.1.1/other', ''])
    assert.throws(() => validateVersion('4.1.1', lock, t));
  assert.throws(() => validateVersion('4.1.1', { ...lock, version: '4.1.0' }));
  assert.throws(() => validateVersion('4.1.1', { ...lock, packages: {} }));
  assert.throws(() => validateVersion('4.1.1+dev', lock));
});

test('headers, asset caching and build gate are checked together', async () => {
  const config = JSON.parse(await readFile('vercel.json', 'utf8'));
  checkDelivery(config, browserPolicy());
  for (const rule of config.headers) {
    for (const header of rule.headers) {
      const value = header.value;
      header.value = 'disabled';
      assert.throws(() => checkDelivery(config, browserPolicy()), header.key);
      header.value = value;
    }
  }
  for (const field of ['installCommand', 'buildCommand', 'outputDirectory'])
    assert.throws(() => checkDelivery({ ...config, [field]: 'other' }, browserPolicy()));
});
