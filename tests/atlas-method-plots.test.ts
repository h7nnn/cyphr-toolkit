import test from 'node:test';
import assert from 'node:assert/strict';
import { atlasMethodFigure } from '../src/atlas-method-plots';
import { snapshot } from '../src/model';
import { newStudy } from '../src/store';

function draw(method: string, params: Record<string, string> = {}) {
  const study = newStudy();
  study.method = method;
  study.forms[method] = params;
  return atlasMethodFigure(snapshot(study));
}
function bars(rows: string[][]) {
  return { inputSource: 'Manual OHLC', ohlc: rows.map((r) => r.join(',')).join('\n') };
}
function flat(day: string, value: string): string[] {
  return [day, value, value, value, value];
}

test('range chart retains an empty weekly slot and records partial observed high, low and midpoint', () => {
  const svg = draw('period-range-chart', {
    ...bars([
      ['2025-03-03', '8', '12', '4', '9'],
      ['2025-03-17', '9', '14', '8', '10'],
    ]),
    coverage: 'One bar per weekday',
    priceUnit: 'USD',
  });
  assert.equal((svg.match(/data-mark="period-range"/g) || []).length, 2);
  assert.equal((svg.match(/data-mark="empty-period"/g) || []).length, 1);
  assert.match(svg, /2025-03-03 to 2025-03-09\. Low 4, high 12, midpoint 8 USD/);
  assert.match(svg, /2 dashed for coverage exceptions/);
  const single = draw('period-range-chart', bars([flat('2025-03-03', '100')]));
  assert.match(single, /1 period</);
  assert.doesNotMatch(single, /NaN|Infinity/);
});

test('reversal segments use the extreme bar and later confirmation time without joining undecided limits', () => {
  const values = ['100', '103', '105', '102', '101', '104'];
  const svg = draw('three-point-chart', bars(values.map((v, i) => flat('2025-01-0' + (i + 1), v))));
  assert.equal((svg.match(/data-mark="confirmed-leg"/g) || []).length, 2);
  assert.equal((svg.match(/data-mark="provisional-leg"/g) || []).length, 1);
  assert.match(
    svg,
    /Confirmed high, bar 2 on 2025-01-03T00:00:00.000Z, close 105 points. Known at bar 3/,
  );
  const undecided = draw(
    'three-point-chart',
    bars([flat('2025-01-01', '50'), flat('2025-01-02', '49')]),
  );
  assert.equal((undecided.match(/data-mark="undecided-turn"/g) || []).length, 2);
  assert.doesNotMatch(undecided, /data-mark="(?:confirmed|provisional)-leg"|NaN/);
});

test('comparison joins known adjacent pairs, breaks at unmatched observations and preserves original normalization after a display limit', () => {
  const common = draw('relative-strength');
  assert.equal((common.match(/data-mark="paired-observation"/g) || []).length, 4);
  assert.equal((common.match(/data-mark="paired-segment"/g) || []).length, 2);
  assert.doesNotMatch(common, /<title>2024-01-03 to 2024-01-05</);
  const last = draw('relative-strength', { showRows: '1', labelA: '<A> & B' });
  assert.match(last, /Latest 1 of 4 pairs/);
  assert.match(last, /common base 100 on 2024-01-02/);
  assert.match(last, /2024-01-08\. A = 108\. B = 100/);
  assert.match(last, /&lt;A&gt; &amp; B/);
  assert.doesNotMatch(last, /<A>|data-mark="paired-segment"|NaN/);
  const empty = draw('relative-strength', { seriesA: '2025-01-01,10', seriesB: '2025-01-02,20' });
  assert.match(empty, /No paired closing observations/);
  assert.doesNotMatch(empty, /data-mark="paired-observation"/);
});

test('range and volume show two measured ratios and leave missing baselines unmarked', () => {
  const full = draw('volume-range');
  assert.equal((full.match(/data-mark="observed-ratio"/g) || []).length, 2);
  assert.match(full, /data-mark="ratio-baseline"/);
  const early = draw('volume-range', { asOfBar: '1' });
  assert.equal((early.match(/data-mark="ratio-unavailable"/g) || []).length, 2);
  assert.doesNotMatch(early, /data-mark="observed-ratio"/);
  assert.match(early, /preceding observations/);
});

test('plots cap the displayed rows without fabricating intermediate marks', () => {
  const first = Date.UTC(2023, 0, 2);
  const rows = Array.from({ length: 71 }, (_, i) =>
    flat(new Date(first + i * 7 * 86400000).toISOString().substring(0, 10), String(i + 1)),
  );
  const svg = draw('period-range-chart', bars(rows));
  assert.match(svg, /Latest 64 of 71 periods/);
  assert.equal((svg.match(/data-mark="period-range"/g) || []).length, 64);
  assert.doesNotMatch(svg, /2023-01-02 to 2023-01-08/);
  assert.match(svg, /<desc>/);
  assert.doesNotMatch(svg, /<script|foreignObject|href=|NaN|Infinity/);
});
