import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { captureLegacy, hasLegacyData, parseLegacyBackup } from '../src/legacy';
import { calculate, resolveLegacy } from '../src/catalog';
// Optional adapters run independently of the static PWA.
import { handleArchiveRequest } from '../adapters/readonly.mjs';

function storage(values: Record<string, unknown>) {
  const calls: string[] = [];
  return {
    calls,
    getItem(key: string) {
      calls.push(key);
      if (key === 'cy_tdk') throw new Error('Provider storage must never be read.');
      const value = values[key];
      return value == null ? null : typeof value === 'string' ? value : JSON.stringify(value);
    },
  };
}
const timestamp = 1700000000123;
const row = (mod: string, inp: string, res = 'calculated') => ({ mod, inp, res, t: timestamp });

test('repeated imports preserve record identities, original times, duplicate actions and incomplete records', () => {
  const first = row('golden', '1H · price=23450', '7 levels');
  const input = storage({
    cy_h: [
      first,
      row('backtest', 'H=25000 L=23000 anchor=2026-10-02', '13 replay points'),
      row('node-backtest', 'O=23450 H=25000 L=23000', '83% (5/6)'),
      row('backtest', 'unknown'),
      first,
      null,
      72,
      { t: 7 },
    ],
    cy_adv: '1',
    cy_theme: 'noir',
    cy_tdays: '1',
    cyExTheme: 'atelier',
    cyExHandle: '@archive',
  });
  assert.ok(hasLegacyData(input));
  const one = parseLegacyBackup(captureLegacy(input)),
    two = parseLegacyBackup(JSON.stringify(one.backup));
  assert.deepEqual(one, two);
  assert.deepEqual(
    one.history.map((x) => x.methodId),
    ['golden', 'bt', 'backtest', null, 'golden'],
  );
  assert.deepEqual(
    one.history.map((x) => x.replayable),
    [true, false, false, false, true],
  );
  assert.deepEqual(one.history[0].values, { price: '23450', timeframe: '1H' });
  assert.equal(one.history[0].timestamp, timestamp);
  assert.equal(new Set(one.history.map((x) => x.id)).size, 5);
  assert.deepEqual(one.preferences, {
    theme: 'dark',
    exportTheme: 'light',
    advanced: true,
    countBasis: 'weekdays',
    exportHandle: '@archive',
  });
  assert.deepEqual(one.counts, { history: 5, watchlist: 0, skipped: 3 });
  assert.ok(!input.calls.includes('cy_tdk'));
  assert.equal(resolveLegacy('backtest', 'panel'), 'backtest');
});
test('missing credentials, malformed history and unavailable counts leave valid watchlist entries usable', () => {
  const records = parseLegacyBackup(
    captureLegacy(
      storage({
        cy_h: '{ bad list',
        cy_wl: [
          { s: 'test.us', p: 12, lv: 15, t: timestamp },
          { s: 'old', p: 20, lv: 19, t: -1 },
          { s: 'NEW', p: 0, lv: null, t: 0 },
          false,
          { s: 'test.us', p: 99 },
        ],
        cy_tdk: 'DO-NOT-PERSIST',
        cyExHandle: 'token=redact-value',
      }),
    ),
  );
  assert.equal(records.counts.history, 0);
  assert.equal(records.counts.watchlist, 3);
  assert.equal(records.counts.skipped, 3);
  assert.deepEqual(
    records.watchlist.map((x) => [x.feedStatus, x.updatedAt]),
    [
      ['stale', timestamp],
      ['unavailable', null],
      ['manual', null],
    ],
  );
  assert.equal(records.watchlist[0].symbol, 'TEST.US');
  assert.equal(records.watchlist[2].manualPrice, null);
  assert.ok(!JSON.stringify(records).includes('redact-value'));
  assert.ok(!JSON.stringify(records).includes('DO-NOT-PERSIST'));
});
test('sanitization filters secrets and scopes retired records to a compatibility notice', () => {
  const input = storage({
    apiKey: 'never-read',
    cy_tdk: 'original-provider-value',
    cy_h: [
      row(
        'vibration',
        'A · P=23,450 ×1',
        'token=private-value https://sample.invalid/a?password=pass',
      ),
      row('numerology', 'private asset', 'private retired output'),
      { ...row('sq9', 'price=100', '7 rings'), secret: 'owner-value' },
      row('unknown alias', 'note', 'Authorization: Bearer hiddenvalue API_KEY=supersecret'),
    ],
    cyExHandle: '@safe',
  });
  const backup = captureLegacy(input),
    json = JSON.stringify(backup);
  for (const value of [
    'private-value',
    'sample.invalid',
    'original-provider-value',
    'private asset',
    'private retired',
    'owner-value',
    'never-read',
    'supersecret',
    'hiddenvalue',
  ])
    assert.ok(!json.includes(value), value);
  assert.ok(!input.calls.includes('apiKey'));
  assert.ok(!input.calls.includes('cy_tdk'));
  const imported = parseLegacyBackup(backup);
  assert.equal(imported.history[1].methodId, 'numerology');
  assert.equal(imported.history[1].replayable, false);
  assert.equal(imported.history[0].values.price, '23450');
  assert.equal(imported.history[0].replayable, false);
});
test('portable bridge runs without network and produces the same safe downloadable local JSON', async () => {
  const original = storage({
    cy_h: [row('sq9', 'price=100', '7 rings')],
    cy_tdk: 'DO-NOT-READ',
    cy_theme: 'atelier',
  });
  let file: Blob | undefined,
    download = '',
    clicked = false;
  const anchor = {
    href: '',
    download: '',
    click() {
      download = this.download;
      clicked = true;
    },
    remove() {},
  };
  const js = readFileSync(new URL('../public/atelier-bridge.js', import.meta.url), 'utf8');
  runInNewContext(js, {
    window: { localStorage: original },
    document: { createElement: () => anchor, body: { append() {} } },
    Blob,
    URL: {
      createObjectURL: (blob: Blob) => {
        file = blob;
        return 'blob:local';
      },
      revokeObjectURL() {},
    },
    setTimeout() {},
  });
  assert.equal(clicked, true);
  assert.equal(download, 'cyphr-atelier-local-backup.json');
  assert.ok(file);
  assert.deepEqual(JSON.parse(await file.text()), captureLegacy(original));
});
test('recovered archive inputs run their versioned methods; incomplete date-mode and sample records remain summaries', () => {
  const rec = parseLegacyBackup({
    cy_h: [
      row('hexagon', 'price=23450'),
      row('sq5', '0.25'),
      row('angles', 'price=100'),
      row('fanbox', 'H=25000 L=23000 ÷8'),
      row('swing', '10 11 14 12 11 13 12'),
      row('reversal', 'anchor=2026-10-02 · fib'),
      row('lost-motion', '3 samples · T=101.00'),
      row('half', 'H=25000 L=23000'),
      row('backtest', 'O=100 H=101 L=99', '2/6'),
      row('golden', 'price=100'),
      row('sq144', 'A=1000 U=1'),
    ],
  });
  for (const r of rec.history.filter((x) => x.replayable))
    assert.ok(calculate(r.methodId!, r.values).rows.length > 0);
  assert.equal(rec.history[0].values.policy, 'v18.2 replay');
  assert.equal(rec.history[4].values.closes, '10, 11, 14, 12, 11, 13, 12');
  assert.equal(rec.history[5].values.set, 'fibonacci');
  assert.equal(rec.history[5].replayable, false);
  assert.equal(rec.history[8].methodId, 'backtest');
  assert.equal(rec.history[8].replayable, false);
  assert.equal(rec.history[9].replayable, false);
  assert.equal(rec.history[10].values.date, '');
  assert.throws(
    () => parseLegacyBackup({ schema: 'cyphr.atelier-backup', version: 27 }),
    /version/,
  );
  assert.throws(() => parseLegacyBackup('{}'), /schema/);
  assert.throws(() => parseLegacyBackup('x'), /invalid JSON/);
});
test('all eleven original history redirects resolve from record origin', () => {
  const aliases: Record<string, string> = {
    pricetimesquare: 'pts',
    hexagon: 'hex',
    confluence: 'conf',
    permanent: 'perm',
    backtest: 'bt',
    masspressure: 'mass',
    quartertheory: 'qt',
    pricesquarestime: 'pst',
    'lost-motion': 'lm',
    'confluence-heat': 'heat',
    'node-backtest': 'backtest',
  };
  const rec = parseLegacyBackup({
    cy_h: Object.keys(aliases).map((k) =>
      row(k, k === 'backtest' ? 'H=25000 L=23000 anchor=2026-10-02' : 'A=100'),
    ),
  });
  for (const h of rec.history) assert.equal(h.methodId, aliases[h.alias], h.alias);
});
test('optional host routes are disabled by default, scope fields, preserve OHLC payloads and handle feed unavailability', async () => {
  const fakeFetch = globalThis.fetch;
  let called = 0;
  try {
    globalThis.fetch = async () => {
      called++;
      return Response.json([[123, '1', '3', '1', '2']]);
    };
    const url = 'https://localhost/api/klines?symbol=ETHUSDT&interval=1h&limit=2';
    const enabled = { CYPHR_ENABLE_READONLY: '1' },
      headers = { 'X-Cyphr-Data-Opt-In': '1' };
    assert.equal((await handleArchiveRequest(new Request(url))).status, 503);
    assert.equal((await handleArchiveRequest(new Request(url), enabled)).status, 403);
    assert.equal(
      (await handleArchiveRequest(new Request(url + '&key=ignored', { headers }), enabled)).status,
      400,
    );
    assert.equal(
      (
        await handleArchiveRequest(
          new Request('https://localhost/api/rules', { headers, method: 'POST' }),
          enabled,
        )
      ).status,
      405,
    );
    assert.equal(
      (await handleArchiveRequest(new Request('https://localhost/api/proxy', { headers }), enabled))
        .status,
      404,
    );
    assert.equal(
      (await (await handleArchiveRequest(new Request('https://localhost/api/health'))).json()).ok,
      true,
    );
    assert.equal(called, 0);
    const resp = await handleArchiveRequest(new Request(url, { headers }), enabled);
    assert.deepEqual(await resp.json(), [[123, '1', '3', '1', '2']]);
    assert.equal(resp.headers.get('X-Cyphr-Data-Origin'), 'external');
    assert.equal(called, 1);
    globalThis.fetch = async () => {
      throw new Error('network disabled');
    };
    assert.equal((await handleArchiveRequest(new Request(url, { headers }), enabled)).status, 502);
  } finally {
    globalThis.fetch = fakeFetch;
  }
});
