import assert from 'node:assert/strict';
import test from 'node:test';
import { methods, workspaceGroups } from '../src/catalog';
import { directorySummary, methodDirectory } from '../src/method-directory';

const rows = (html: string) =>
  Array.from(html.matchAll(/data-method="([^"]+)"/g), (match) => match[1]);
const active = methods.filter((method) => workspaceGroups.some((family) => family === method.group));

test('the full directory and family links enumerate every executable method exactly once', () => {
  assert.deepEqual(rows(methodDirectory()).sort(), active.map((m) => m.id).sort());
  const summary = directorySummary();
  assert.match(summary, new RegExp('Browse all ' + active.length + ' methods'));
  for (const family of workspaceGroups) {
    assert.ok(summary.includes('#/methods/' + encodeURIComponent(family)));
    assert.deepEqual(rows(methodDirectory('', family)).sort(),
      active.filter((method) => method.group === family).map((method) => method.id).sort());
  }
});

test('every method name and registered alias finds its target, including technical metadata', () => {
  for (const method of active)
    for (const name of [method.name, method.id, ...method.aliases])
      assert.ok(rows(methodDirectory(name)).includes(method.id), name + ' should find ' + method.id);
  assert.ok(rows(methodDirectory('gnLevels')).includes('golden'));
  assert.ok(rows(methodDirectory('root multiplier')).includes('rotation'));
});

test('printed Atelier control names, alternate notation and archived tags resolve', () => {
  const cases: Record<string,string> = {
    '50% MASTER': 'half',
    '50 percent master': 'half',
    'Swing 1–2–3': 'swing',
    '√n Master Ladder': 'sqr',
    '9-Square Grid': 'grid',
    'confluence scanner': 'conf',
    'PRICE-TIME SQUARE': 'pts',
    '360° wheel': 'wheel',
    'seven': 'sq9',
  };
  for (const [query, id] of Object.entries(cases)) assert.ok(rows(methodDirectory(query)).includes(id), query);
  assert.ok(methodDirectory('50% Master').includes('Atelier title · 50% Master'));
});

test('a family mismatch recovers the matching methods outside the chosen family', () => {
  const html = methodDirectory('Golden Node', 'Time');
  assert.deepEqual(rows(html), []);
  assert.ok(html.includes('No matching methods'));
  assert.ok(html.includes('data-dir-reset="all"'));
  assert.ok(html.includes('1 method elsewhere'));
  assert.ok(!methodDirectory('unlistedXlookup').includes('data-dir-reset="all"'));
});

test('a URL-supplied query is escaped and punctuation alone leaves an empty result', () => {
  const html = methodDirectory('"><img src=x onerror=1>');
  assert.ok(!html.includes('<img'));
  assert.ok(html.includes('&quot;&gt;&lt;img'));
  assert.deepEqual(rows(methodDirectory('$$$')), []);
});
