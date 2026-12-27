import assert from 'node:assert/strict';
import test from 'node:test';
import { configure } from '../scripts/github-controls.mjs';

function fixture() {
  const writes: string[] = [];
  const state = { admin: true, immutable: false, rules: [] as any[] };
  function api(path: string, method = 'GET', body?: object): unknown {
    if (method !== 'GET') writes.push(method + ' ' + path);
    if (path === '') return { full_name: 'h7nnn/cyphr-toolkit', permissions: { admin: state.admin } };
    if (path === '/immutable-releases') {
      if (method === 'PUT') state.immutable = true;
      return { enabled: state.immutable };
    }
    if (path === '/rulesets' && method === 'POST') {
      state.rules.push({ ...body, id: 1, bypass_actors: [] });
      return;
    }
    if (path.startsWith('/rulesets?')) return state.rules;
    if (path === '/rulesets/1') return state.rules[0];
    throw Error('Unexpected path');
  }
  return { state, writes, api };
}

test('owner setup is read-only by default and verifies both settings after applying', () => {
  const { api, writes, state } = fixture();
  assert.deepEqual(configure(api), { immutable: false, tags: false });
  assert.equal(writes.length, 0);
  assert.deepEqual(configure(api, true), { immutable: true, tags: true });
  assert.deepEqual(state.rules[0].conditions.ref_name.include, ['refs/tags/v*']);
  assert.deepEqual(
    state.rules[0].rules.map((r: { type: string }) => r.type),
    ['deletion', 'update'],
  );
  configure(api, true);
  assert.deepEqual(writes, ['POST /rulesets', 'PUT /immutable-releases']);
});

test('owner setup refuses unauthorized access or a different policy with the same name', () => {
  const { api, writes, state } = fixture();
  state.admin = false;
  assert.throws(() => configure(api, true), /administrator/);
  state.admin = true;
  state.rules.push({ name: 'Protect version tags', id: 1, enforcement: 'disabled' });
  assert.throws(() => configure(api, true), /existing/);
  assert.deepEqual(writes, []);
  assert.throws(
    () =>
      configure((path: string) => {
        if (path === '/immutable-releases') throw Error('HTTP 403');
        return api(path);
      }, true),
    /403/,
  );
  assert.deepEqual(writes, []);
});
