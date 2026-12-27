import { reliefMarkup, mountRelief } from './relief';
import './seven.css';
import { mountField } from './field-view';
import { numberFields, rotation } from './core';
import './meridian.css';
import { planar, type Setting } from './meridian-face';
import './relief.css';
import { esc, table, csv, download } from './html';
import { markets, intervals, intervalLabel } from './live-feed';
import {
  D,
  calendar,
  compareLevel,
  compactPrice,
  dayCounts,
  defaults,
  example,
  ids,
  inverseAngle,
  kinds,
  names,
  pretty,
  price,
  ratios,
  readSeven,
  sets,
  symbols,
  validSetup,
  type Reading,
  type Setup,
  type Tape,
} from './seven';
import { emblem, glyph, instrument, plot } from './seven-art';
import { chartCoordinates, chartZoom } from './seven-coordinates';
import { capture } from './seven-print';
import { simple, changeText, answer, fromImage, listen, type Intent } from './seven-ask';
import { monitor } from './seven-watch';

const button = (action: string, label: string, g = '', cl = '', accessible = '') =>
  `<button type="button" class="${cl}" data-sv-act="${action}" ${accessible ? 'aria-label="' + esc(accessible) + '" title="' + esc(accessible) + '"' : ''}>${g ? glyph(g) : ''}${label}</button>`;
const control = (action: string, g: string, label: string) =>
  button(action, '', g, 'sv-icon', label);
const option = (value: string, label: string, selected: boolean) =>
  `<option value="${esc(value)}" ${selected ? 'selected' : ''}>${esc(label)}</option>`;
const time = (ms: number) => new Date(ms).toISOString().slice(0, 16).replace('T', ' ');
const title = (i: number) => '0' + (i + 1);
const controls = [
  'Ladder tier',
  'Rotation',
  'Days ahead',
  'Root step',
  'Fan ratio',
  'Division',
  'Cipher',
];
function details(r: Reading, o: Setup, t: number) {
  const p = r.price;
  const tier = r.ladder[o.tier];
  const formula = [
    tier
      ? `${r.open} × (1 + ${tier.offset} × ${tier.factor} × ${o.offset})`
      : 'Period open unavailable',
    `(√(${p} / ${r.unit}) ${o.angle < 0 ? '−' : '+'} ${Math.abs(o.angle)} / 180 × ${o.multiplier})² × ${r.unit}`,
    `${r.date} + ${o.days} calendar days, UTC`,
    `(√(${p} / ${r.unit}) ${o.ring < 0 ? '−' : '+'} ${Math.abs(o.ring)})² × ${r.unit}`,
    `${p} ${r.sign < 0 ? '−' : '+'} ${r.bars} × ${r.scale ?? 'unavailable'} × ${ratios[o.ratio].replace('×', '/')}`,
    r.badRange
      ? 'Invalid range'
      : `${r.low} + (${r.high} − ${r.low}) × ${o.fraction}/${o.divisions}`,
    `${r.chars.letters.join('')} · Pythagorean ${r.chars.py.root}, Chaldean ${r.chars.ch.root}`,
  ][t];
  const level = r.levels[t];
  if (level === null) return formula;
  const sign = D(level).eq(D(level).toDecimalPlaces(r.dp)) ? ' = ' : ' ≈ ';
  return formula + sign + price(r, level);
}

function trace(r: Reading, t: number) {
  const value = r.levels[t];
  const root = t === 1 ? r.v : t === 3 ? r.square : undefined;
  const tick = r.source.market.tick;
  const parts: string[] = [];
  if (root) {
    parts.push(
      row('Quote unit q', r.unit),
      row('Scaled root', root.baseRoot),
      row('Signed shift', root.shift),
      row('Shifted root', root.root),
    );
  }
  if (value !== null) {
    const snapped = root?.tickSnapped ?? numberFields(value, tick, r.dp).tickSnapped;
    parts.push(
      row('Calculated price', value),
      row('Tick size', tick),
      row('Nearest tick', snapped),
      row('Candle low', r.last.low),
      row('Candle high', r.last.high),
      row('Gap to candle', compareLevel(r, t)!.dist),
    );
  }
  if (!parts.length) return '';
  const explanation =
    value === null
      ? 'The shifted root fell below zero. No level is defined.'
      : 'Values use up to 50 significant digits. The candle comparison uses the calculated price before display rounding. The nearest tick uses half-even rounding.';
  return `<details class="sv-precision"><summary>Calculation precision</summary><div class="sv-values">${parts.join('')}</div><p>${explanation}</p></details>`;
}
export function readingText(r: Reading, o: Setup, t: number) {
  if (t === 6) return 'These are letter values only. They never count as price evidence.';
  if (t === 2)
    return `${r.when} is ${o.days} calendar days after ${r.date}. A date alone says nothing about direction.`;
  const cmp = compareLevel(r, t);
  if (!cmp)
    return t === 5
      ? 'The range is inverted here. Set both bounds or clear the manual value.'
      : t === 0
        ? 'Opening candle unavailable. Choose another period or enter its open.'
        : t === 4
          ? 'Waiting for a scale. Set a price change per bar in Inputs.'
          : 'The rotation crosses zero on the root scale. Reduce the step.';
  const count = cmp.indices.length;
  const result =
    cmp.dist === '0'
      ? 'The candle spans this level.'
      : `${price(r, cmp.dist)} ${cmp.above ? 'above the high' : 'below the low'}.`;
  if (count > 1) {
    const relation =
      cmp.distinct === 1
        ? 'One shared calculation.'
        : count !== cmp.distinct
          ? cmp.distinct + ' distinct calculations.'
          : '';
    return [count + ' tools at ' + compactPrice(r, r.levels[t]), result, relation]
      .filter(Boolean)
      .join(' · ')
      .replace('. ·', ' ·');
  }
  return `${names[t]} · ${result}`;
}
function setupText(r: Reading, o: Setup, t: number) {
  return [
    r.ladder[o.tier]?.label ?? '—',
    (o.angle > 0 ? '+' : '') + o.angle + '°',
    '+' + o.days + 'd',
    (o.ring > 0 ? '+' : '') + o.ring,
    ratios[o.ratio],
    o.fraction + '/' + o.divisions,
    'Both',
  ][t];
}
export function headline(r: Reading, t: number) {
  return t === 2
    ? r.when
    : t === 6
      ? r.chars.py.root + '  /  ' + r.chars.ch.root
      : compactPrice(r, r.levels[t]);
}
function row(name: string, value: string) {
  return `<div><span>${esc(name)}</span><b>${esc(value)}</b></div>`;
}
function guide(r: Reading, o: Setup, t: number, meridian: boolean) {
  const basis = r.manual
    ? 'Selected candle'
    : o.base
      ? 'Custom price'
      : r.fixture
        ? 'Pinned low'
        : r.a.kind === 'opening'
          ? 'First open'
          : 'Swing ' + r.a.kind;
  const level = r.levels[t];
  const delta = level !== null ? D(level).minus(r.last.close) : null;
  const pct = delta ? delta.div(r.last.close).times(100) : null;
  return `<div class="${meridian ? 'md-ledger-name' : 'sv-guide-name'}"><span class="sv-tag">${title(t)}</span><h2>${names[t]}</h2>${control('edit', 'setup', 'Edit inputs')}</div>
    ${meridian ? '': `<button class="sv-picture" title="Click for values. Drag left or right to step." type="button" data-sv-act="table" aria-label="Inspect ${names[t]} table">${instrument(r, o, t)}</button>`}
    <div class="${meridian ? 'md-ledger-value' : 'sv-result'}"><span>${t === 2 ? 'Cycle date · UTC' : t === 6 ? 'Pythagorean / Chaldean' : 'Calculated level · ' + esc(r.source.market.venue === 'Local CSV' ? r.source.market.unit : r.source.market.symbol.split('/')[1])}</span>
    <button data-sv-act="why" type="button" aria-label="Explain ${names[t]} ${headline(r, t)}">${headline(r, t)}</button>
    <small>${pct ? (pct.gt(0) ? '+' : '') + pct.toFixed(2) + '% from close' : t === 2 ? 'From ' + r.date : t === 6 ? 'Symbolic study only' : 'Input required'}</small></div>
    <div class="${meridian ? 'md-ledger-adjust' : 'sv-adjust'}">${control('less', 'minus', 'Previous ' + controls[t])}<button type="button" data-sv-act="edit"><span>${t === 6 ? 'Change name' : controls[t]}</span><b>${t === 6 ? '' : setupText(r, o, t)}</b></button>${control('more', 'plus', 'Next ' + controls[t])}</div>
    <div class="sv-values">${t === 6 ? row('Name', r.chars.letters.join('')) : t === 0 ? row(r.frame + ' open', price(r, r.open)) : t === 5 ? row('Range', price(r, r.low) + ' – ' + price(r, r.high)) : row(basis, price(r, r.price))}${row('Basis', t === 6 ? 'Letters A–Z' : t === 4 ? (r.scale ? D(r.scale).toSignificantDigits(6) + ' / bar' : 'No scale') : t === 1 ? 'Multiplier × ' + o.multiplier : t === 3 ? o.ring * 180 + '° · q ' + r.unit : t === 5 ? o.divisions + ' parts' : t === 2 ? 'Calendar days' : r.frame + ' · × ' + o.offset)}</div>
    <div class="sv-guide-actions">${button('why', 'Explain', 'layers', 'sv-strong')}${button('table', 'Table', 'chart')}</div>`;
}
const prompts = [
  'Show the angle fan',
  'Compare the last 3 swings',
  'What changed?',
  'Combine Golden Node, Fan Box and Square of 9',
];
function formField(k: string, label: string, value: string, placeholder = 'Auto', type = 'text') {
  return `<label>${esc(label)}<input name="${k}" type="${type}" value="${esc(value)}" placeholder="${esc(placeholder)}" maxlength="64" ${type === 'text' && k !== 'name' ? 'inputmode="decimal"' : ''}></label>`;
}
function editor(r: Reading, o: Setup, t: number) {
  const input = (k: keyof Setup, label: string, hint?: string) =>
    formField(k, label, String(o[k]), hint);
  const pick = (k: keyof Setup, label: string, list: string[], index = false) =>
    `<label>${label}<select name="${k}">${list.map((x, i) => option(index ? String(i) : x, x || 'Automatic', String(o[k]) === (index ? String(i) : x))).join('')}</select></label>`;
  const base = input('base', 'Anchor price', r.price);
  const unit = input('unit', 'Quote unit', r.unit);
  const dir = `<label>Direction<select name="direction">${[0, 1, -1].map((x, i) => option(String(x), ['Automatic', 'Ascending', 'Descending'][i], o.direction === x)).join('')}</select></label>`;
  return `<form id="sv-edit"><div class="sv-fields">${
    [
      input('open', 'Open price', r.open) +
        pick('frame', 'Ladder timeframe', ['', '1H', '4H', '1D', '1W', '1M']) +
        pick('tier', 'Level', ['L3', 'L2', 'L1', 'Open', 'U1', 'U2', 'U3'], true) +
        input('offset', 'Spacing multiplier · ≤ 4'),
      base +
        unit +
        input('angle', 'Signed rotation (°)') +
        input('multiplier', 'Root multiplier') +
        formField('inverse', 'Derive angle from price', '', 'Optional'),
      formField('date', 'Anchor date (UTC)', o.date, r.date, 'date') +
        input('days', 'Calendar days') +
        base +
        dir,
      base + unit + input('ring', 'Signed root step'),
      base +
        input('scale', 'Price per observed bar', r.scale || 'Automatic') +
        input('bars', 'Elapsed bars', String(r.bars)) +
        pick('ratio', 'Price × time', ratios, true) +
        dir,
      input('low', 'Range low', r.low) +
        input('high', 'Range high', r.high) +
        input('divisions', 'Sections · 2 to 64') +
        input('fraction', 'Selected boundary · 0 to N'),
      input('name', 'Ticker or name', r.source.market.symbol.split('/')[0]),
    ][t]
  }</div><p>${
    [
      'Intraday intervals below an hour use the 1H opening bucket. Weeks begin Monday UTC. Changing spacing creates a custom study.',
      'Enter a destination price to solve for the rotation. Quote unit and anchor also apply to Square of 9.',
      'Calendar dates use UTC. Open Table for weekly, anniversary, master year and zone sets.',
      'A root step of one equals 180° at multiplier one. Negative steps move inward.',
      'A 2×1 line moves two price units per bar. A manual bar count detaches the result from the time cursor.',
      'Start at zero for the low and use N for the high. Enter a wider range to study a nested box.',
      'Only A–Z are mapped. Spaces and punctuation are ignored. Blank follows the base ticker.',
    ][t]
  } Empty fields with a grey hint follow the chart. Anchor price and quote unit are shared where applicable.</p><p id="sv-form-error" role="alert"></p><div class="sv-buttons"><button class="sv-strong" type="submit">Apply changes</button>${button('reset', 'Restore all automatic inputs', 'reset')}</div></form>`;
}
const batchColumns = ['Letters', 'Pythagorean', 'Chaldean'];
function batchRows(text: string) {
  const entries = text
    .split(/[\n,]+/)
    .map((x) => x.trim())
    .filter(Boolean);
  if (!entries.length || entries.some((x) => x.length > 64 || !/[a-z]/i.test(x)))
    throw Error('Use one name with letters A–Z per line, up to 64 characters each.');
  return entries.map((name) => {
    const s = symbols(name);
    return [s.letters.join(''), s.py.chain.join(' → '), s.ch.chain.join(' → ')];
  });
}
function ledger(r: Reading, o: Setup, t: number, group: number) {
  let head = ['Construction', 'Price'],
    rows: string[][] = [];
  let before = '',
    after = '';
  if (t === 0) {
    rows = r.ladder.map((v) => [v.label, price(r, v.raw)]);
    after =
      'CYPHR house ladder. Base offsets ±1.2%, ±2%, ±4%. Time multipliers 1H 0.4, 4H 0.65, 1D 1, 1W 2.2, 1M 4.';
  }
  if (t === 1 || t === 3) {
    const steps =
      t === 1
        ? Array.from({ length: 17 }, (_, i) => (8 - i) * 45)
        : Array.from({ length: 15 }, (_, i) => 7 - i);
    const active = t === 1 ? o.angle : o.ring;
    if (!steps.includes(active)) steps.unshift(active);
    rows = steps.map((n) => {
      const v = rotation(
        r.price,
        String(t === 1 ? n : 180 * n),
        r.unit,
        t === 1 ? o.multiplier : '1',
        r.source.market.tick,
      );
      return [
        t === 1 ? n + '°' : n + ' · ' + n * 180 + '°',
        v.raw === null
          ? t === 1
            ? 'Outside domain · legacy 0'
            : 'Outside domain'
          : price(r, v.raw),
      ];
    });
    after =
      'Root rotations are a modern convention. The numbered spiral shows orientation. Its cells are integers, not market quotes.';
  }
  if (t === 2) {
    before =
      '<div class="sv-buttons">' +
      sets.map((k, i) => button('set-' + i, k, '', i === group ? 'sv-strong' : '')).join('') +
      '</div>';
    head = ['Interval', 'Date (UTC)', 'Zone price'];
    rows = calendar(r.date, r.price, r.sign, group).map((x) => [
      x.label,
      x.date,
      price(r, x.price),
    ]);
    after =
      'Anniversaries clamp to month end. Zones use one day per degree and a linear fraction of the anchor price.';
  }
  if (t === 4) {
    head = ['Price × time', 'Fan', 'Atelier up¹', 'Atelier down¹'];
    rows = ratios.map((s, i) => [
      s,
      price(r, r.fans[i]),
      price(
        r,
        D(r.price)
          .times(2 ** (3 - i))
          .toString(),
      ),
      price(
        r,
        D(r.price)
          .times(2 ** (i - 3))
          .toString(),
      ),
    ]);
    after =
      '¹ Atelier labels used the opposite ordering for the price-only table. The fan uses elapsed bars and a calibrated price unit.';
  }
  if (t === 5 && r.badRange)
    return '<p>Range unavailable. Set both bounds or clear the manual value.</p>';
  if (t === 5)
    rows = r.box.map((p, i) => [
      i + '/' + o.divisions + ' · ' + D(i).div(o.divisions).times(100).toDecimalPlaces(2) + '%',
      price(r, p),
    ]);
  if (t === 6) {
    before =
      '<div class="sv-buttons">' +
      button('edit', 'Change name', 'edit') +
      button('names', 'Compare names', 'layers') +
      '</div>';
    const v = r.chars;
    head = ['Letter', 'Pythagorean', 'Chaldean'];
    rows = v.letters.map((x, i) => [x, String(v.py.values[i]), String(v.ch.values[i])]);
    rows.push(['Reduction', v.py.chain.join(' → '), v.ch.chain.join(' → ')]);
    const alternate = symbols(r.source.market.symbol);
    rows.push([
      r.source.market.symbol,
      alternate.py.chain.join(' → '),
      alternate.ch.chain.join(' → '),
    ]);
    after =
      'The final row compares the full pair. Digit sums stop at 11, 22 or 33. These symbolic reductions carry no market weight.';
  }
  return (
    before +
    (rows.length
      ? table(head, rows, names[t])
      : '<p>Opening candle unavailable. Enter an open manually.</p>') +
    `<p>${after}</p>`
  );
}
function explain(r: Reading, o: Setup, t: number) {
  const cmp = compareLevel(r, t);
  const notes = [
    'Golden Node is a CYPHR rule. The tier offset is multiplied by the period factor and your spacing before applying it to the open.',
    'This modern rotation adds one root unit per 180° at multiplier 1. A full turn adds two.',
    'A cycle counts calendar days from the anchor. It does not establish a reversal.',
    'This modern convention adds one scaled root unit per step. One step corresponds to a 180° rotation at multiplier 1.',
    'Price change per bar stays fixed when you resize the chart.',
    'Fan Box divides the observed or specified range into equal parts.',
    'Two letter systems reduce the name separately.',
  ][t];
  return `<p class="sv-lead">${esc(readingText(r, o, t))}</p><p>${notes}</p>${(cmp?.indices.length ? cmp.indices : [t]).map((i) => `<div class="sv-proof">${emblem(i)}<div><b>${names[i]}</b><code>${esc(details(r, o, i))}</code></div></div>`).join('')}
  ${cmp && cmp.distinct < cmp.indices.length ? '<p>Vibration and Square of 9 give the same root shift. They count once.</p>' : ''}
  ${trace(r, t)}
  ${cmp ? `<p>Candle range ${price(r, r.last.low)} to ${price(r, r.last.high)} · exact overlap only. The gap measures distance to the nearest edge.</p>` : ''}
  <div class="sv-values">${row('Candle closed', time(r.cutoff) + ' UTC')}${row('Anchor bar opened', time(Date.parse(r.b[r.a.at].timestamp)) + ' UTC')}${row(r.manual || r.fixture ? 'Selected by' : 'Known by', time(r.chosenAt) + ' UTC')}${row('Scale', o.scale ? 'Custom' : r.a.calibration)}${row('Basis', r.source.demo ? 'Synthetic BTC example' : r.source.market.venue + ' ' + r.source.market.symbol)}</div>
  <div class="sv-buttons">${button('edit', 'Change inputs', 'setup')}${button('table', 'All values', 'chart')}${button('compose', 'Combine tools', 'layers')}</div>`;
}

const storeKey = 'cyphr.seven.stacks.1';
type Stack = { label: string; tools: number[]; inputs: Setup; band: string; symbol: string };
function saved(): Stack[] {
  try {
    const q = JSON.parse(localStorage.getItem(storeKey) || '[]');
    return q.filter(
      (v: Stack) =>
        v &&
        typeof v.label === 'string' &&
        v.label.length <= 50 &&
        typeof v.symbol === 'string' &&
        validSetup(v.inputs) &&
        Array.isArray(v.tools) &&
        v.tools.length > 0 &&
        v.tools.every((n) => Number.isInteger(n) && names[n]) &&
        /^\d{1,12}(\.\d{1,12})?$/.test(v.band),
    );
  } catch {
    return [];
  }
}
export function mountSeven(
  host: HTMLElement,
  notice: (s: string) => void,
  sample = false,
  initial = 3,
  surface = false,
  local?: Tape,
  meridian = false,
) {
  const lesson = local ?? example();
  const startIndex = local ? local.bars.length - 1 : 74;
  let t: Tape | undefined = sample ? lesson : undefined,
    tool = initial,
    o = defaults(),
    k = sample ? startIndex : 0;
  let r: Reading | undefined, stopVoice: (() => void) | undefined;
  let autoplay = 0,
    focus = false,
    compare = false,
    fit = false,
    zoom = 0,
    group = 0;
  let active: number[] = [],
    band = '0',
    freeze = false,
    lastStatus = '',
    serial = 0;
  const timers = new AbortController();
  const find = <T extends HTMLElement = HTMLElement>(s: string) => host.querySelector<T>(s)!;
  const watch = monitor(
    notice,
    () =>
      !sample &&
      !freeze &&
      !document.hidden &&
      !!t &&
      !t.historical &&
      document.querySelector('#lt-pause')?.getAttribute('aria-pressed') !== 'true',
  );
  host.innerHTML = `${sample ? '<h1 class="sr-only">' + names[initial] + '</h1>' : ''}<section class="sv" aria-label="Core Seven">
  ${meridian ? `
  ${reliefMarkup(
    sample,
    `      <div class="sv-top">
        <div class="sv-source">${sample ? '<strong>Synthetic example</strong>' : '<b id="sv-status"></b><span id="md-stamp"></span>'}</div>
        <div class="md-pair-row">
          <div class="sv-pair"><strong id="sv-pair"></strong>${sample ? '' : glyph('down', 19)}
          ${sample ? '' : `<select aria-label="Change market" id="sv-market">${markets.map((m) => option(m.pair, m.symbol, false)).join('')}</select>`}</div>
          <label class="md-clock"><span id="md-interval"></span>${sample ? '' : glyph('down', 14)}
          ${sample ? '' : '<select id="sv-interval" aria-label="Chart interval">' + intervals.map((n) => option(String(n), intervalLabel(n), false)).join('') + '</select>'}</label>
        </div>
        <div class="sv-last" id="sv-last" title="Selected close and change from previous close"></div>
      </div>
`,
  )}
  <div class="md-cover" id="md-home">
    <div class="md-intro">
      <button class="md-rejoin" type="button" data-sv-act="home">${glyph('up')} Relief</button><div class="md-kicker"><span id="md-no"></span><span> / 07</span><i></i><span id="md-kind"></span></div>
      <div class="sv-guide-name"><h2 id="md-title"></h2></div>
      <div class="md-summary"></div>
      <div class="md-measure"></div>
      <div class="md-actions">
        <button class="md-detail" data-sv-act="chart" type="button">Open chart ${glyph('send', 22)}</button>
        ${button('edit', '<span>Inputs</span>', 'setup', 'md-input', 'Edit inputs')}
      </div>
    </div>
    <div class="md-assembly">
      <div class="md-device">
        <div class="md-shadow"></div>
        <button class="sv-picture" type="button" data-sv-act="table" title="Drag to adjust. Click to open values.">
          <canvas id="md-plan" aria-hidden="true"></canvas>
          <canvas id="md-metal" aria-hidden="true"></canvas>
        </button>
      </div>
      <div class="md-calibrate">
        <div class="sv-adjust"></div>
      </div>
      ${button('explode', '<span>Explode</span>', 'layers', 'md-explode')}
      <div class="md-motion-note" aria-live="polite"></div>
    </div>
  </div>
  <div class="md-index" role="group" aria-label="The Core Seven">${names.map((name, i) => `<button type="button" aria-label="${title(i)} ${name}" data-sv-act="select-${i}"><span>${name}</span><i aria-hidden="true">${['Node', 'Vibe', 'Time', 'Sq 9', 'Angles', 'Box', 'Name'][i]}</i></button>`).join('')}</div>
  <div class="md-market" id="md-market">
    <div class="md-row">
      <div class="md-chart-title">
        <span class="md-eyebrow" id="md-chart-status"></span>
        <h2 id="md-chart-name"></h2>
      </div>
      <div class="md-quote"></div>
      <div class="sv-utility">
        ${sample ? '<a class="sv-return" href="#/live">Live markets ' + glyph('send') + '</a>' : '<a href="#/demo" class="sv-demo">Example</a>' + control('watch', 'watch', 'Watch levels')}
        ${control('capture', 'capture', 'Capture 4K study')}${button('home', 'Relief', 'up', 'md-home-btn')}
      </div>
    </div>
    <div class="md-chart-menu">
      <div class="sv-frames">${sample ? '<span>4H</span>' : intervals.map((n) => button('tf-' + n, intervalLabel(n))).join('')}</div>
      <div class="md-plot-style">${button('candlesview', 'Candles')}${button('contours', 'Contours')}</div>
    </div>
    <div class="sv-grid">
      <div class="sv-canvas">
        <div class="sv-tools"><div class="sv-ohlc" id="sv-ohlc"></div><div class="sv-icons">${control('fit', 'target', 'Fit calculated level')}${control('compare', 'compare', 'Compare anchors')}${control('zoomout', 'minus', 'Show more bars')}${control('zoomin', 'plus', 'Show fewer bars')}${control('focus', 'expand', 'Focus chart')}</div></div>
        <figure id="lt-chart" class="sv-chart"><figcaption class="sr-only"></figcaption><div id="sv-drawing"></div></figure>
        <div class="sv-transport">${control('prev', 'back', 'Previous candle')}${control('play', 'play', 'Play replay')}${control('next', 'next', 'Next candle')}<input aria-label="Replay cursor" type="range" min="0" step="1" id="sv-range" value="0"><b id="sv-time"></b>${control('latest', 'reset', 'Restore latest chart')}</div>
        <p id="md-lines" hidden>Closing price with trailing means of 2–48 observed bars. Each line begins when its full window is available.</p>
      </div>
      <aside class="sv-guide" aria-label="Selected measurement"></aside>
      <div class="sv-brief">${button('ask', 'Ask CYPHR', 'ask', 'sv-ask')}<button type="button" class="sv-reading" data-sv-act="why"></button>${button('compose', 'Combine', 'layers', 'sv-book')}</div>
    </div>
    <div class="sv-foot"><span id="sv-basis"></span><div>${button('tour', 'Quick tour', 'target')}${button('candles', 'Candle table', 'chart')}${sample ? '' : button('research', 'Research', 'down')}</div></div>
  </div>
  ` : `
  <div class="sv-top${local ? ' sv-local' : ''}">
    <div class="sv-pair"><i aria-hidden="true" id="sv-coin"></i><strong id="sv-pair"></strong>${sample ? '' : glyph('down', 14)}
    ${sample ? '' : `<select aria-label="Change market" id="sv-market">${markets.map((m) => option(m.pair, m.symbol, false)).join('')}</select>`}</div>
    <div class="sv-last" id="sv-last"></div>
    <div class="sv-frames">${sample ? '<span>' + intervalLabel(lesson.minutes) + '</span>' : intervals.map((n) => button('tf-' + n, intervalLabel(n))).join('')}</div>
    ${sample ? '' : '<select id="sv-interval" aria-label="Chart interval">' + intervals.map((n) => option(String(n), intervalLabel(n), false)).join('') + '</select>'}
    <div class="sv-source">${sample ? '<strong>' + (local ? 'Local CSV' : 'Synthetic example') + '</strong>' : '<b id="sv-status"></b>'}</div>
    <div class="sv-utility">${sample ? '<button type="button" class="sv-import" data-action="import" title="Import local file" aria-label="Import local file">' + glyph('upload') + '<span>Import</span></button><a class="sv-return" href="#/live">Live<span>markets</span> ' + glyph('send') + '</a>' : '<a href="#/demo" class="sv-demo">Example</a>' + control('watch', 'watch', 'Watch levels')}${control('capture', 'capture', 'Export 4K candle study')}</div>
  </div>
  <div class="sv-grid">
    <div class="sv-canvas">
      <div class="sv-tools"><div class="sv-modes" role="group" aria-label="Chart view">${button('surface', 'Surface', 'surface')}${button('candlesview', 'Candles', 'chart')}</div><div class="sv-ohlc" id="sv-ohlc"></div><div class="sv-icons">${control('density', 'info', 'How to read the surface')}${control('orbit', 'orbit', 'Reset camera')}${control('fit', 'target', 'Fit calculated level')}${control('compare', 'compare', 'Compare anchors')}${control('zoomout', 'minus', 'Show more bars')}${control('zoomin', 'plus', 'Show fewer bars')}${control('focus', 'expand', 'Focus chart')}</div></div>
      <figure id="lt-chart" class="sv-chart"><figcaption class="sr-only"></figcaption><div id="sv-drawing"></div><div id="sv-field" hidden></div></figure>
      <div class="sv-transport">${control('prev', 'back', 'Previous candle')}${control('play', 'play', 'Play replay')}${control('next', 'next', 'Next candle')}<input aria-label="Replay cursor" type="range" min="0" step="1" id="sv-range" value="0"><b id="sv-time"></b>${control('latest', 'reset', 'Restore latest chart')}</div>
    </div>
    <section class="sv-guide" aria-label="Selected measurement"></section>
    <div class="sv-strip" role="group" aria-label="The Core Seven">${names.map((name, i) => `<button type="button" aria-label="${title(i)} ${name}" data-sv-act="tool-${i}">${emblem(i)}<span><small>${title(i)}</small>${name}</span><i aria-hidden="true">${['Node', 'Turn', 'Time', 'Sq 9', 'Fan', 'Box', 'Name'][i]}</i></button>`).join('')}</div>
    <div class="sv-brief">${button('ask', 'Ask CYPHR', 'ask', 'sv-ask')}<button type="button" class="sv-reading" data-sv-act="why"></button>${button('compose', 'Combine', 'layers', 'sv-book')}</div>
  </div>
  <div class="sv-foot"><span id="sv-basis"></span><div>${button('tour', 'Quick tour', 'target')}${button('candles', 'Candle table', 'chart')}${sample ? (local ? '<a href="#/studio/example">BTC example</a>' : '') : button('research', 'Research', 'down')}</div></div>
  `}
  <dialog class="sv-dialog" aria-labelledby="sv-title"><header><h2 id="sv-title"></h2>${control('dismiss', 'close', 'Close')}</header><div id="sv-dialog-body"></div></dialog>
  </section>`;
  const dialog = find<HTMLDialogElement>('dialog'),
    body = find('#sv-dialog-body');
  const field = (s: string) => find<HTMLInputElement>('#' + s);
  const plotEl = find('#sv-drawing');
  const range = field('sv-range');
  let market: Tape['market'] = markets[0],
    minutes = 15;
  const state = (act: string) => find<HTMLButtonElement>('button[data-sv-act="' + act + '"]');
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const cover = find('.md-cover'),
    assembly = find('.md-assembly');
  const plan = find<HTMLCanvasElement>('#md-plan');
  const canvas = find<HTMLCanvasElement>('#md-metal');
  const scrollToPart = (el: HTMLElement) => {
    el.tabIndex = -1;
    el.focus({ preventScroll: true });
    el.scrollIntoView({ behavior: motion.matches ? 'instant' : 'smooth', block: 'start' });
  };
  let scene: ReturnType<(typeof import('./meridian'))['buildInstrument']> | undefined;
  let view: Setting = { tool, setup: { ...o }, sign: 1 };
  let exploded = false,
    contours = false,
    hasFailed = false,
    signature = '',
    lastTool = -1;
  const onFallback = () => {
    hasFailed = true;
    assembly.classList.remove('is-three', 'is-open');
    state('explode').hidden = true;
    planar(plan, view);
    find('.md-motion-note').textContent = '';
  };
  if (meridian) state('explode').hidden = true;
  const fieldRoot = find('#field');
  const relief = meridian ? mountRelief(
    fieldRoot,
    act,
    (i) => {
      stop();
      step(i);
    },
    timers.signal,
  ) : undefined;
  let scrollTick = 0;
  const follow = () => {
    scrollTick = 0;
    const rect = cover.getBoundingClientRect();
    relief?.scroll(Math.min(1, Math.max(0, 1 - rect.top / Math.max(1, window.innerHeight))));
    scene?.scroll(Math.min(1, Math.max(0, -rect.top / Math.max(1, rect.height))));
  };
  if (meridian) window.addEventListener(
    'scroll',
    () => {
      if (!scrollTick) scrollTick = requestAnimationFrame(follow);
    },
    { passive: true, signal: timers.signal },
  );
  function updateView() {
    if (!relief) return;
    view = { tool, setup: { ...o }, sign: r?.sign ?? 1, letters: r?.chars };
    const key = [
      tool,
      o.ring,
      o.angle,
      o.tier,
      o.days,
      o.fraction,
      o.divisions,
      o.ratio,
      view.sign,
      tool === 6 ? r?.chars.letters.join('') : null,
    ].join('|');
    if (key !== signature) {
      if (scene && !hasFailed) scene.update(view);
      else planar(plan, view);
      signature = key;
    }
    const name = find('#md-title');
    if (lastTool !== tool) {
      name.textContent = names[tool];
      cover.dataset.kind = ids[tool];
      find('#md-kind').textContent = kinds[tool];
      find('#md-no').textContent = title(tool);
      state('table').setAttribute(
        'aria-label',
        names[tool] +
          (tool === 6 ? ' values' : '. Drag or use arrow keys to adjust, press to see values.'),
      );
      if (lastTool >= 0 && !motion.matches)
        name.animate(
          [
            { clipPath: 'inset(0 0 92% 0)', transform: 'translateY(.14em)' },
            { clipPath: 'inset(0)', transform: 'none' },
          ],
          { duration: 390, easing: 'cubic-bezier(.22,.75,.22,1)' },
        );
      lastTool = tool;
    }
    find('#md-interval').textContent = intervalLabel(minutes);
    find('#md-chart-name').textContent = market.symbol;
    if (!sample) {
      const stamp = find('#md-stamp');
      stamp.textContent = r ? 'Close · ' + time(r.cutoff).slice(5) + ' UTC' : '';
      find('#sv-status').title = r ? 'Selected candle close · ' + time(r.cutoff) + ' UTC' : '';
    }
    find('#md-chart-status').textContent =
      (sample ? 'Synthetic' : market.venue) +
      ' / ' +
      intervalLabel(minutes) +
      ' / ' +
      (freeze || t?.historical ? 'Replay' : 'Closed candles');
    find('.md-quote').textContent = r ? price(r, r.last.close) : '—';
    const calc = find('.md-measure'),
      curr = calc.querySelector('button')?.textContent;
    const label =
      tool === 2
        ? 'Cycle date · UTC'
        : tool === 6
          ? 'Pythagorean / Chaldean'
          : 'Calculated level · ' + market.symbol.split('/')[1];
    const amount = r ? headline(r, tool) : '—';
    const pct =
      r && r.levels[tool] !== null
        ? D(r.levels[tool]!).minus(r.last.close).div(r.last.close).times(100)
        : null;
    calc.innerHTML = `<div class="sv-result"><span>${esc(label)}</span><button type="button" class="${amount.length > 14 ? 'md-long md-very-long' : amount.length > 10 ? 'md-long' : ''}" data-sv-act="why" aria-label="Explain ${esc(amount)}" ${r ? '' : 'disabled'}>${esc(amount)}</button>${pct ? '<small>' + (pct.isPositive() ? '+' : '') + pct.toFixed(2) + '%</small>' : ''}</div>`;
    relief.update(
      r,
      tool,
      r
        ? tool === 6
          ? r.chars.letters.join('').slice(0, 12)
          : controls[tool] + ' ' + setupText(r, o, tool)
        : 'Inputs',
      amount,
      minutes,
      t?.bars.length ?? 0,
    );
    find('.md-summary').textContent = r
      ? readingText(r, o, tool)
      : 'Select a market or open the example to start.';
    if (curr && curr !== amount && !motion.matches)
      calc.querySelector('button')!.animate(
        [
          { transform: 'translateY(.1em)', opacity: 0.5 },
          { transform: 'none', opacity: 1 },
        ],
        { duration: 210, easing: 'ease-out' },
      );
    const previous = host.querySelector<HTMLButtonElement>('.sv-adjust button:focus')?.dataset.svAct;
    find('.sv-adjust').innerHTML =
      control('less', 'minus', 'Previous ' + controls[tool]) +
      button(
        'edit',
        '<span>' +
          (tool === 6 ? 'Change name' : controls[tool]) +
          '</span><b>' +
          (r ? (tool === 6 ? r.chars.letters.join('').slice(0, 10) : setupText(r, o, tool)) : '—') +
          '</b>',
      ) +
      control('more', 'plus', 'Next ' + controls[tool]);
    state('less').disabled = state('more').disabled = !r || tool === 6;
    if (previous)
      find<HTMLButtonElement>('.sv-adjust button[data-sv-act="' + previous + '"]')?.focus({
        preventScroll: true,
      });
    for (const item of host.querySelectorAll<HTMLButtonElement>(
      '.md-cover [data-sv-act=edit], .sv-picture',
    ))
      item.disabled = !r;
    for (const id of ['contours', 'candlesview'])
      state(id).setAttribute('aria-pressed', String(contours === (id === 'contours')));
    find('#md-lines').hidden = !contours;
  }
  async function load3D() {
    try {
      const { buildInstrument } = await import('./meridian');
      if (timers.signal.aborted) return;
      scene = buildInstrument(canvas, view, onFallback);
      if (!hasFailed) {
        assembly.classList.add('is-three');
        state('explode').hidden = false;
        follow();
      }
      void document.fonts.ready.then(() => {
        if (!timers.signal.aborted && !hasFailed) scene?.update(view);
      });
    } catch {
      if (!timers.signal.aborted) onFallback();
    }
  }
  const observeDial = new IntersectionObserver(
    (entries) => {
      if (entries[0].isIntersecting) {
        observeDial.disconnect();
        void load3D();
      }
    },
    { rootMargin: '0px 0px 48px 0px' },
  );
  if (meridian) observeDial.observe(assembly);
  document
    .querySelector('[data-return-dial]')
    ?.addEventListener('click', () => act('home'), { signal: timers.signal });
  const hide = () => dialog.close();
  const message = (s: string) => {
    const n = find('#sv-form-error') || find('#sv-note');
    if (n) {
      n.textContent = s;
      if (s) n.scrollIntoView({ block: 'nearest' });
    } else notice(s);
  };
  const stop = () => {
    window.clearInterval(autoplay);
    autoplay = 0;
    relief?.play(false);
    state('play').innerHTML = glyph('play');
    state('play').setAttribute('aria-label', 'Play replay');
  };
  dialog.onclose = () => {
    if (dialog.open) return;
    serial++;
    stopVoice?.();
    stopVoice = undefined;
    body.replaceChildren();
  };
  const open = (name: string, heading: string, html: string) => {
    stop();
    serial++;
    stopVoice?.();
    stopVoice = undefined;
    dialog.dataset.page = name;
    find('#sv-title').textContent = heading;
    body.innerHTML = html + '<p role="status" id="sv-note"></p>';
    if (!dialog.open) dialog.showModal();
    body.scrollTop = 0;
  };
  function ohlc(j: number) {
    if (!r) return;
    const b = r.b[j];
    if (!b) return;
    find('#sv-ohlc').innerHTML =
      (['open', 'high', 'low', 'close'] as const)
        .map(
          (p) =>
            `<span title="${esc(p + ' ' + b[p])}">${p[0].toUpperCase()} <b>${compactPrice(r!, b[p], 9)}</b></span>`,
        )
        .join('') +
      (j !== r.index ? '<span>' + esc(time(Date.parse(b.timestamp))) + '</span>' : '');
  }
  const fieldEl = find('#sv-field');
  let landscape: ReturnType<typeof mountField> | undefined;
  let fieldZoom = 2;
  const windows = [18, 36, 75, 144, 230];
  let coordinates: ReturnType<typeof chartCoordinates> | undefined;
  function graph() {
    const mode = !meridian && !!r && surface && r.b.length >= 2;
    find('.sv-canvas').classList.toggle('is-field', mode);
    if (!meridian) {
      fieldEl.hidden = !mode;
      plotEl.hidden = mode;
      state('surface').disabled = !r || r.b.length < 2;
      state('candlesview').disabled = !r;
      state('surface').setAttribute('aria-pressed', String(mode));
      state('candlesview').setAttribute('aria-pressed', String(!mode));
    }
    if (mode && r) {
      coordinates = undefined;
      landscape ??= mountField(fieldEl, ohlc);
      landscape.update(r, tool, windows[fieldZoom]);
      state('zoomin').disabled = fieldZoom === 0 || windows[0] >= r.b.length;
      state('zoomout').disabled =
        fieldZoom === windows.length - 1 || windows[fieldZoom] >= r.b.length;
      find('figcaption').textContent =
        'Close density · ' + Math.min(windows[fieldZoom], r.b.length) + ' closed candles · UTC';
      return;
    }
    if (landscape) {
      landscape.dispose();
      landscape = undefined;
    }
    const width = plotEl.clientWidth,
      height = plotEl.clientHeight;
    if (!r || width <= 86 || height < 71) return;
    const { size, closer, wider } = chartZoom(width, r.b.length, zoom);
    const options = { width, height, size, tool, focus, compare, fit, extra: active, contours };
    coordinates = chartCoordinates(r, options);
    plotEl.innerHTML = plot(r, o, options, coordinates);
    state('zoomin').disabled = closer === zoom;
    state('zoomout').disabled = wider === zoom;
    find('figcaption').textContent = coordinates.count + ' closed candles · UTC';
    ohlc(k);
  }
  // The exact SVG candle view is expensive to rebuild mid-scrub.
  // Refresh it on approach, and eagerly for all visible edits.
  let chartInView = false,
    needGraph = false;
  const nearChart = new IntersectionObserver(
    ([entry]) => {
      chartInView = entry.isIntersecting;
      if (chartInView && needGraph) {
        graph();
        needGraph = false;
      }
    },
    { rootMargin: '240px' },
  );
  if (meridian) nearChart.observe(plotEl);
  const ro = new ResizeObserver(graph);
  ro.observe(find('.sv-chart'));
  function changed(act: string) {
    const focused = host.querySelector<HTMLButtonElement>('button:focus');
    const prev = focused?.dataset.svAct;
    const withinGuide = focused?.closest('.sv-guide');
    const previousIndex =
      withinGuide && focused ? Array.from(withinGuide.querySelectorAll('button')).indexOf(focused) : -1;
    find('.sv').classList.toggle('focused', focus);
    state('focus').setAttribute('aria-pressed', String(focus));
    if (act === 'focus') {
      graph();
      return;
    }
    state('compare').setAttribute('aria-pressed', String(compare));
    names.forEach((_, i) => {
      state('tool-' + i).setAttribute('aria-pressed', String(i === tool));
      if (meridian) state('select-' + i).setAttribute('aria-pressed', String(i === tool));
    });
    if (sample) find('h1').textContent = names[tool];
    if (!meridian) {
      const pair = market.symbol.split('/')[0];
      find('#sv-coin').textContent =
        ({ BTC: '₿', ETH: 'Ξ', SOL: 'S', XAU: 'Au' } as Record<string, string>)[pair] ||
        pair.slice(0, 1);
    }
    const pairName = find('#sv-pair');
    pairName.textContent = market.symbol;
    pairName.title = market.symbol;
    if (!sample) {
      field('sv-interval').value = String(minutes);
      showStatus(lastStatus);
      field('sv-market').value = market.pair;
      intervals.forEach((x) =>
        state('tf-' + x).setAttribute('aria-pressed', String(x === minutes)),
      );
    }
    [
      'capture',
      'fit',
      'focus',
      'compare',
      'zoomin',
      'zoomout',
      'prev',
      'next',
      'play',
      'latest',
      'ask',
      'why',
      'compose',
      'candles',
      'tour',
    ].forEach((id) => {
      const n = state(id);
      if (n) n.disabled = !t;
    });
    if (!t) {
      r = undefined;
      graph();
      find('#sv-last').innerHTML = '';
      find('#sv-time').textContent = 'UTC';
      find('.sv-guide').innerHTML =
        `<div class="sv-guide-name">${emblem(tool)}<h2>${names[tool]}</h2></div><div class="sv-empty"><p>${kinds[tool]}</p><a href="#/demo/${ids[tool]}">Try the synthetic example</a></div>`;
      plotEl.innerHTML =
        '<div class="sv-empty"><div class="sv-orbit" aria-hidden="true">' +
        instrument(readSeven(lesson, 74, defaults()), defaults(), tool) +
        '</div><b id="sv-loading">Waiting for closed candles</b><a href="#/demo">Explore the BTC example ' +
        glyph('send') +
        '</a></div>';
      find('#sv-ohlc').textContent = market.venue + ' · ' + intervalLabel(minutes);
      find('.sv-reading').textContent =
        'Open the synthetic example to explore all seven tools offline.';
      find('#sv-basis').textContent = '';
      range.disabled = true;
      showStatus(lastStatus || 'Connecting');
      return;
    }
    k = Math.min(k, t.bars.length - 1);
    const next = readSeven(t, k, o);
    r = next;
    updateView();
    range.disabled = false;
    range.max = String(t.bars.length - 1);
    range.value = String(k);
    range.style.setProperty('--pos', (100 * k) / Math.max(1, t.bars.length - 1) + '%');
    const lastLabel = compactPrice(r, r.last.close, 13);
    find('#sv-last').classList.toggle('sv-long', lastLabel.length > 11);
    const prevClose = r.b.at(-2)?.close || r.last.open;
    const pct = D(r.last.close).minus(prevClose).div(prevClose).times(100);
    find('#sv-last').innerHTML =
      `<strong title="${esc(r.last.close)}">${lastLabel}</strong><span class="${meridian && pct.lt(0) ? 'negative' : ''}">${pct.gte(0) ? '+' : ''}${pct.toFixed(2)}%</span>`;
    find('#sv-time').textContent = time(r.cutoff).slice(5) + ' UTC';
    range.setAttribute('aria-valuetext', time(r.cutoff) + ' UTC');
    find('.sv-guide').innerHTML = guide(r, o, tool, meridian);
    find<HTMLButtonElement>('.sv-reading').disabled = false;
    find('.sv-reading').textContent = readingText(r, o, tool);
    find('#sv-basis').textContent = [
      t.demo ? 'Synthetic' : t.market.venue,
      intervalLabel(minutes),
      freeze || t.historical ? 'Replay' : 'Closed bars',
      r.index + 1 + ' bars',
      ...(t.market.venue === 'Local CSV'
        ? [
            'Last ' + t.bars.length + ' of ' + t.market.total,
            'Gaps ' + (r.source.market.venue === 'Local CSV' ? r.source.market.gaps : 0),
          ]
        : []),
      r.manual
        ? 'Manual anchor'
        : r.fixture
          ? 'Pinned example'
          : o.base
            ? 'Custom price'
            : 'Auto anchor',
      ...(active.length ? [active.length + ' tools'] : []),
    ].join('  ·  ');
    state('prev').disabled = k === 0;
    state('next').disabled = k === t.bars.length - 1;
    for (const n of host.querySelectorAll<HTMLButtonElement>('.md-ledger-adjust .sv-icon, .sv-guide .sv-adjust .sv-icon'))
      n.disabled = tool === 6;
    if (meridian && act === 'step' && !chartInView) needGraph = true;
    else {
      graph();
      needGraph = false;
    }
    if (prev && act && !dialog.open && !document.activeElement?.closest('button:focus'))
      (withinGuide?.querySelectorAll('button')[previousIndex] ?? state(prev))?.focus({
        preventScroll: true,
      });
    state('fit').setAttribute('aria-pressed', String(fit));
  }
  const update = (data: Tape | undefined, m: Tape['market'], span: number) => {
    feedOptions = data?.options;
    if (data && (freeze || dialog.open) && t && m.pair === market.pair && minutes === span) {
      pending = data;
      return;
    }
    if (!data) {
      stop();
      freeze = false;
      pending = undefined;
      if (dialog.open) hide();
      o = defaults();
      active = [];
      fit = false;
      compare = false;
      zoom = 0;
    }
    market = m;
    minutes = span;
    t = data;
    k = t ? t.bars.length - 1 : 0;
    changed('');
  };
  let pending: Tape | undefined, feedOptions: Tape['options'];
  dialog.addEventListener('close', () => {
    if (!dialog.open && pending && !freeze) {
      const v = pending;
      pending = undefined;
      update(v, v.market, v.minutes);
    }
  });
  function step(to: number) {
    if (!t) return;
    k = Math.max(0, Math.min(to, t.bars.length - 1));
    freeze = true;
    if (k === t.bars.length - 1) stop();
    changed('step');
  }
  function swing(r: Reading) {
    return `<p>The dashed line marks the prior pivot. Pick a closing swing to pin it in this view. Confirmation is shown at the close of the second later candle.</p>${
      r.events
        .slice(-3)
        .reverse()
        .map((e) =>
          button(
            'anchor-' + e.pivotAt,
            `<b>${e.kind} · ${price(r, e.price)}</b>${time(Date.parse(r.b[e.knownAt].timestamp) + minutes * 60000)} UTC`,
            'pin',
            'sv-record',
          ),
        )
        .join('') || '<p>No confirmed pivot in this window.</p>'
    }<div class="sv-buttons">${button('auto', 'Restore Auto', 'reset')}${button('dismiss', 'Keep comparison')}</div>`;
  }
  function compose(v: Reading, tools: number[] = active.length ? active : [0, 3, 4, 5]) {
    const entry = saved();
    const prices = tools.filter((i) => v.levels[i] !== null);
    const summary = prices.map((i) => {
      const cmp = compareLevel(v, i, band, prices)!;
      return [names[i], price(v, v.levels[i]), String(cmp.distinct), price(v, cmp.dist)];
    });
    open(
      'compose',
      'Combine studies',
      `<p>Save a reusable combination. Prices recalculate at the cursor. Time and letter values are context only.</p>
      <form id="sv-compose"><div class="sv-checks">${names.map((x, i) => `<label><input type="checkbox" name="tool" value="${i}" ${tools.includes(i) ? 'checked' : ''}>${x}</label>`).join('')}</div>
      <div class="sv-fields">${formField('label', 'Study name', '', 'Optional') + formField('band', 'Price tolerance (±)', band)}</div>
      <div class="sv-buttons"><button type="submit" class="sv-strong">Apply combination</button>${button('clear-stack', 'Clear')}</div></form>
      ${summary.length ? table(['Tool', 'Price', 'Families within ±' + band, 'Gap to candle'], summary, 'Price comparisons') : ''}
      ${tools.includes(2) ? row('Cycle date', v.when) : ''}${tools.includes(6) ? row('Symbol roots', headline(v, 6)) : ''}
      <h3>Saved on this device</h3>${entry.map((x, i) => `<div class="sv-saved">${button('stack-' + i, esc(x.label) + ' · ' + esc(x.symbol), 'layers')}${control('remove-' + i, 'close', 'Remove ' + x.label)}</div>`).join('') || '<p>Enter a name to keep the settings for later.</p>'}`,
    );
  }
  function ask(v: Reading) {
    open(
      'ask',
      'Ask CYPHR',
      `<p>${esc(v.source.market.symbol)} · ${time(v.cutoff)} UTC · ${v.source.demo ? 'Synthetic example' : 'Closed candles'}</p>
      <form id="sv-question"><label for="sv-prompt" class="sr-only">Question</label><div class="sv-query"><input id="sv-prompt" autocomplete="off" placeholder="Show a +90° rotation" maxlength="300" required><button type="submit" aria-label="Run request">${glyph('send')}</button></div></form>
      <div class="sv-buttons">${button('voice', 'Dictate', 'ask')}${button('image', 'Read chart', 'image')}<input hidden id="sv-image" type="file" accept="image/jpeg,image/png,image/webp"></div>
      <div class="sv-examples">${prompts.map((x, i) => button('prompt-' + i, x, 'send')).join('')}</div>
      <p>Commands work locally. Unrecognized wording and screenshot reading use an on-device model when installed. Your image stays on this device.</p>
      <div id="sv-reply" aria-live="polite"></div>`,
    );
    field('sv-prompt').focus();
  }
  async function run(s: string) {
    const ticket = ++serial;
    let intent: Intent;
    message('Reading request…');
    try {
      intent = await answer(s);
    } catch (e) {
      if (serial === ticket) message((e as Error).message);
      return;
    }
    if (!r || serial !== ticket) return;
    message('');
    const { action, tools, angle } = intent;
    if (tools.length) {
      tool = tools[0];
      if (angle !== undefined) {
        o.angle = angle;
        tool = 1;
      }
      changed('ask');
    }
    if (action === 'combine') {
      compose(r, tools.length ? tools : undefined);
      return;
    }
    if (action === 'swings') {
      surface = false;
      compare = true;
      changed('ask');
      open('compare', 'Compare swings', swing(r));
      return;
    }
    if (
      action === 'change' ||
      action === 'simple' ||
      action === 'unknown' ||
      action === 'research'
    ) {
      find('#sv-reply').innerHTML =
        '<p class="sv-lead">' +
        esc(
          action === 'simple'
            ? simple(r, tool)
            : action === 'change'
              ? changeText(r, s)
              : action === 'research'
                ? 'Use Evidence to test frozen levels against a matched comparison, or review the selected bars below.'
                : 'Try “explain the fan” or “show +90°”.',
        ) +
        '</p>' +
        (action === 'research'
          ? '<a href="#/evidence" data-screen="evidence">Open Evidence</a>'
          : '');
      return;
    }
    if (action === 'show') {
      surface = false;
      hide();
      fit = true;
      changed('ask');
      return;
    }
    act(action);
  }

  function act(key: string) {
    const [event, suffix] = key.split('-'),
      i = Number(suffix);
    if (key === 'dial') {
      scrollToPart(cover);
      return;
    }
    if (key === 'about') {
      open(
        'relief',
        'Reading the relief',
        `<p class="sv-lead">The white line connects closing prices on this tape. The mint line marks your calculated price. For Reversal, the vertical line marks the first observed bar on or after the cycle date. Letter values have no price coordinate.</p><p>Each ridge uses a smoother copy of the visible close history. Depth, folds and lighting give these copies their shape. Only the bright center trace carries exact prices. An arrow at the edge means the measurement sits outside the visible range.</p><p>Point to a close or slide a finger across the trace to inspect it. Tap a point to rewind, or move the replay slider. Choose Candles to inspect the high and low and compare the measured price against the wick.</p><div class="sv-buttons">${button('openbars', 'Inspect candles', 'chart', 'sv-strong')}${button('tour', 'Quick tour', 'target')}</div>`,
      );
      return;
    }
    if (key === 'openbars') {
      hide();
      act('chart');
      return;
    }
    if (key === 'home') {
      scrollToPart(document.querySelector('.masthead')!);
      return;
    }
    if (key === 'chart') {
      scrollToPart(find('.md-market'));
      return;
    }
    if (key === 'explode') {
      exploded = !exploded;
      scene?.explode(exploded);
      assembly.classList.toggle('is-open', exploded);
      state('explode').setAttribute('aria-pressed', String(exploded));
      find('.md-explode span').textContent = exploded ? 'Assemble' : 'Explode';
      find('.md-motion-note').textContent = exploded
        ? '01  Pointer   /   02  Scale   /   03  Plate   /   04  Case'
        : '';
      return;
    }
    if (meridian && (key === 'contours' || key === 'candlesview')) {
      contours = key === 'contours';
      updateView();
      graph();
      return;
    }
    if (key === 'dismiss') {
      hide();
      return;
    }
    if (key === 'research') {
      const mast = document.querySelector<HTMLElement>('.lt-mast');
      if (mast) scrollToPart(mast);
      return;
    }
    if (event === 'tf') {
      const select = document.querySelector<HTMLSelectElement>('#lt-interval')!;
      if (select.value !== suffix) {
        select.value = suffix;
        select.dispatchEvent(new Event('change', { bubbles: true }));
      }
      return;
    }
    if (event === 'tool' || event === 'select') {
      if (i === 6 && !t) {
        window.location.hash = '/numerology';
        return;
      }
      tool = i;
      group = 0;
      fit = false;
      focus = false;
      changed('tool');

      return;
    }
    if (event === 'unwatch') {
      watch.remove(i);
      act('watch');
      return;
    }
    if (!r || !t) {
      if (key === 'watch') open('watch', 'Watch levels', watch.list());
      else notice('Load candles or open the synthetic example.');
      return;
    }
    const v = r;
    switch (event) {
      case 'surface':
      case 'candlesview':
        surface = event === 'surface';
        if (dialog.open) hide();
        graph();
        return;
      case 'rewind': {
        const at = landscape?.selectedIndex();
        if (at === undefined || at >= r.index) return;
        stop();
        if (dialog.open) hide();
        step(at);
        const target = fieldEl.hidden ? range : find('.field-stage');
        target.focus({ preventScroll: true });
        return;
      }
      case 'orbit':
        landscape?.reset();
        return;
      case 'density':
        if (landscape) open('density', 'Close density', landscape.details());
        return;
      case 'section':
        landscape?.save();
        return;
      case 'why':
        open('why', names[tool], explain(r, o, tool));
        return;
      case 'table':
      case 'set':
        if (event === 'set') group = i;
        open('table', names[tool] + ' · values', ledger(r, o, tool, group));
        return;
      case 'edit':
        open('edit', names[tool] + ' · inputs', editor(r, o, tool));
        return;
      case 'candles':
        open(
          'candles',
          'Closed candles · UTC',
          table(
            ['Open time', 'Open', 'High', 'Low', 'Close', 'Volume'],
            r.b
              .slice()
              .reverse()
              .map((b) => [
                time(Date.parse(b.timestamp)),
                b.open,
                b.high,
                b.low,
                b.close,
                b.volume ?? '—',
              ]),
            'Closed bars only',
          ),
        );
        return;
      case 'watch':
        open('watch', 'Watch levels', watch.list(freeze ? undefined : t, r.levels[tool]));
        return;
      case 'capture':
        if (market.venue === 'Deriv') {
          document.getElementById('lt-card')?.click();
          return;
        }
        void capture(r, o, tool, readingText(r, o, tool), active, true, contours).catch((e) =>
          notice(e.message),
        );
        return;
      case 'ask':
        ask(r);
        return;
      case 'names':
        open(
          'names',
          'Compare names',
          `<form id="sv-names"><label>Paste names or tickers, one per line or comma separated<textarea rows="5" id="sv-names-input" maxlength="50000">${esc(r.chars.letters.join(''))}
${esc(market.symbol)}</textarea></label><div class="sv-buttons"><button type="submit" class="sv-strong">Compare</button>${button('namescsv', 'Download CSV', 'save')}</div><div id="sv-name-results"></div></form><p>Spaces and punctuation are removed. The list stays here until you close it.</p>`,
        );
        return;
      case 'namescsv':
        download(
          'CYPHR-names.csv',
          csv([batchColumns, ...batchRows(field('sv-names-input').value)]),
          'text/csv;charset=utf-8',
        );
        return;
      case 'tour':
        open(
          'tour',
          'Read the chart',
          `<p class="sv-lead">Start with a candle. Measure one thing. Check the next close.</p>${meridian ? '' : `<p>On Surface, height measures the density of past closes. Drag to rotate. Pin a sample by tapping it or using the arrow keys. Choose Replay here to rebuild through that close. Open the information icon for the calculation. Switch to Candles for price geometry and comparisons.</p>`}
      <div class="sv-proof">${emblem(4)}<div><b>Choose your starting point</b><p>Auto uses a closing swing after two later bars confirm it. A ring marks the anchor. Choose Compare anchors to pin another swing.</p></div></div>
      <div class="sv-proof">${emblem(3)}<div><b>Choose a tool with 1–7</b><p>Drag its dial sideways or use − and +. The bright tag is the calculated level. The pale tag is the close. Fit brings a distant level into view.</p></div></div>
      ${meridian ? `<div class="sv-proof">${emblem(1)}<div><b>Read the contours</b><p>Choose Contours to trace the close in white against 2–48 bar moving averages. Short windows turn first. Choose Candles to see the wick range again.</p></div></div>` : ''}
      <div class="sv-proof">${emblem(2)}<div><b>Reveal one bar at a time</b><p>Tap any candle to rewind. Press play to advance, or use the slider. The circular arrow restores the current chart and automatic inputs.</p></div></div>
      <p>Explain shows the math. Press / to ask a question. Candle overlap alone cannot establish a trading edge.</p>
      <div class="sv-buttons">${button('ask', 'Ask CYPHR', 'ask', 'sv-strong')}${button('why', 'Explain this level', 'layers')}</div>`,
        );
        return;
      case 'image':
        field('sv-image').click();
        return;
      case 'voice':
        stopVoice?.();
        stopVoice = listen(field('sv-prompt'), message);
        return;
      case 'prompt':
        field('sv-prompt').value = prompts[i];
        void run(prompts[i]);
        return;
      case 'compose':
        compose(r);
        return;
      case 'clear':
        active = [];
        band = '0';
        hide();
        break;
      case 'stack': {
        const x = saved()[i];
        if (!x) return;
        if (
          x.symbol !== market.symbol &&
          (x.inputs.base || x.inputs.open || x.inputs.high || x.inputs.low || x.inputs.scale)
        ) {
          message('This saved study has manual prices. Reopen it on ' + x.symbol + '.');
          return;
        }
        readSeven(t, k, x.inputs);
        surface = false;
        o = x.inputs;
        active = x.tools;
        tool = x.tools[0];
        band = x.band;
        hide();
        break;
      }
      case 'remove': {
        const entries = saved();
        entries.splice(i, 1);
        localStorage.setItem(storeKey, JSON.stringify(entries));
        compose(r);
        return;
      }
      case 'reset':
        o = defaults();
        fit = false;
        hide();
        break;
      case 'compare':
        surface = false;
        compare = !compare;
        changed('compare');
        if (compare) open('compare', 'Compare swings', swing(v));
        return;
      case 'anchor': {
        const e = r.events.find((x) => x.pivotAt === i);
        if (!e) return;
        t = {
          ...t,
          options: {
            ...t.options,
            manual: {
              time: Date.parse(r.b[i].timestamp) / 1000,
              field: 'close',
              sign: e.kind === 'low' ? 1 : -1,
              chosenAt: r.cutoff / 1000,
            },
          },
        };
        o.base = '';
        o.scale = '';
        freeze = true;
        hide();
        break;
      }
      case 'auto':
        t = { ...t, auto: true, options: { legacy: t.options?.legacy } };
        o = defaults();
        compare = false;
        hide();
        break;
      case 'focus':
        focus = !focus;
        break;
      case 'zoomout':
        if (landscape) {
          fieldZoom = Math.min(windows.length - 1, fieldZoom + 1);
          graph();
          return;
        }
        zoom = chartZoom(plotEl.clientWidth, r.b.length, zoom).wider;
        break;
      case 'zoomin':
        if (landscape) {
          do {
            fieldZoom = Math.max(0, fieldZoom - 1);
          } while (fieldZoom > 0 && windows[fieldZoom] >= r.b.length);
          graph();
          return;
        }
        zoom = chartZoom(plotEl.clientWidth, r.b.length, zoom).closer;
        break;
      case 'fit':
        fit = !fit;
        break;
      case 'latest':
        stop();
        fieldZoom = 2;
        landscape?.reset();
        o = defaults();
        zoom = 0;
        compare = false;
        fit = false;
        freeze = false;
        if (sample) t = lesson;
        else if (pending) {
          t = pending;
          pending = undefined;
        } else t = { ...t, options: feedOptions };
        k = sample ? startIndex : t.bars.length - 1;
        break;
      case 'prev':
      case 'next':
        stop();
        step(k + (event === 'next' ? 1 : -1));
        return;
      case 'play':
        if (autoplay) {
          stop();
          return;
        }
        if (k >= t.bars.length - 1) step(Math.max(0, k - 44));
        relief?.play(true);
        state('play').innerHTML = glyph('pause');
        state('play').setAttribute('aria-label', 'Pause replay');
        autoplay = window.setInterval(() => step(k + 1), 600);
        return;
      case 'more':
      case 'less': {
        const d = key === 'more' ? 1 : -1,
          c = (x: number, n: number) => (x + d + n) % n;
        if (tool === 0) o.tier = c(o.tier, 7);
        if (tool === 1) o.angle = Math.max(-360000, Math.min(360000, o.angle + d * 22.5));
        if (tool === 2)
          o.days =
            d > 0
              ? (dayCounts.find((day) => day > o.days) ?? dayCounts[0])
              : ([...dayCounts].reverse().find((day) => day < o.days) ?? dayCounts.at(-1)!);
        if (tool === 3) o.ring = Math.min(100000, Math.max(-100000, o.ring + d));
        if (tool === 4) o.ratio = c(o.ratio, 7);
        if (tool === 5) o.fraction = c(o.fraction, o.divisions + 1);
        fit = true;
        break;
      }
      default:
        return;
    }
    changed(key);
  }
  host.addEventListener('submit', (event) => {
    event.preventDefault();
    event.stopPropagation();
    if (!r || !t) return;
    const f = event.target as HTMLFormElement;
    const form = new FormData(f);
    try {
      if (f.id === 'sv-names') {
        find('#sv-name-results').innerHTML = table(
          batchColumns,
          batchRows(field('sv-names-input').value),
          'Symbolic comparison',
        );
        message('');
        return;
      }
      if (f.id === 'sv-question') {
        void run(field('sv-prompt').value);
        return;
      }
      if (f.id === 'sv-watch') {
        watch.add(t, form);
        act('watch');
        return;
      }
      if (f.id === 'sv-compose') {
        const tools = form.getAll('tool').map(Number),
          label = String(form.get('label') || '').trim(),
          tol = String(form.get('band') || '0');
        if (!tools.length || !/^\d{1,12}(\.\d{1,12})?$/.test(tol) || label.length > 50)
          throw Error(
            'Choose at least one tool, a nonnegative tolerance and a name up to 50 characters.',
          );
        if (label) {
          if (t.market.venue === 'Deriv' && (o.open || o.base || o.high || o.low || o.scale))
            throw Error('Remove manual gold prices to save a settings-only study.');
          localStorage.setItem(
            storeKey,
            JSON.stringify([
              { tools, label, inputs: o, band: tol, symbol: market.symbol },
              ...saved(),
            ]),
          );
        }
        surface = false;
        active = tools;
        tool = tools[0];
        band = tol;
        changed('stack');
        compose(r);
        message(
          label ? 'Saved locally. Close to see the overlay.' : 'Applied. Close to see the overlay.',
        );
        return;
      }
      if (f.id !== 'sv-edit') return;
      const next = { ...o };
      form.forEach((value, name) => {
        if (!Object.hasOwn(next, name)) return;
        const v = String(value).trim();
        if (typeof o[name as keyof Setup] === 'number' && !v)
          throw Error('Fill in the numeric control.');
        Object.assign(next, { [name]: typeof o[name as keyof Setup] === 'number' ? Number(v) : v });
      });
      const inv = String(form.get('inverse') ?? '').trim();
      if (inv && validSetup(next)) {
        if (!/^\d{1,16}(\.\d{1,16})?$/.test(inv))
          throw Error('Enter a nonnegative destination price.');
        next.angle = inverseAngle(
          next.base || r.a.price,
          inv,
          next.unit || market.q,
          next.multiplier,
        );
      }
      if (!validSetup(next))
        throw Error(
          'Check the range, step and positive numeric values. Use a decimal point without separators.',
        );
      if (readSeven(t, k, next).badRange)
        throw Error('Range high must exceed range low. Set both bounds or clear the manual value.');
      o = next;
      fit = true;
      changed('edit');
      hide();
    } catch (e) {
      message((e as Error).message);
    }
  });
  // Keep capture on the stable host while the scale and dial re-render.
  let drag: { start: number; id: number; moved: boolean } | undefined;
  let skipClick = false;
  host.addEventListener('pointerdown', (e) => {
    skipClick = false;
    if (
      !t ||
      !e.isPrimary ||
      e.button !== 0 ||
      tool === 6 ||
      !(e.target as Element).closest('.sv-picture')
    )
      return;
    drag = { start: e.clientX, id: e.pointerId, moved: false };
  });
  host.addEventListener('pointermove', (e) => {
    if (!drag || drag.id !== e.pointerId) return;
    const dx = e.clientX - drag.start;
    if (Math.abs(dx) < 22) return;
    if (!drag.moved) {
      host.setPointerCapture(e.pointerId);
      drag.moved = true;
    }
    drag.start = e.clientX;
    act(dx > 0 ? 'more' : 'less');
  });
  const endDrag = (e: PointerEvent) => {
    if (drag?.id === e.pointerId) {
      skipClick = drag.moved;
      drag = undefined;
    }
  };
  host.addEventListener('pointerup', endDrag);
  host.addEventListener('pointercancel', endDrag);
  host.addEventListener('click', (event) => {
    if (skipClick && event.detail) {
      skipClick = false;
      return;
    }
    if (!(event.target instanceof Element)) return;
    const action = event.target.closest<HTMLElement>('[data-sv-act]')?.dataset.svAct;
    const j = candleAt(event);
    if (j !== undefined) {
      stop();
      step(j);
      return;
    }
    if (action)
      try {
        act(action);
      } catch (e) {
        message((e as Error).message);
      }
  });
  host.addEventListener('change', async (event) => {
    const input = event.target as HTMLInputElement;
    if (input.id === 'sv-interval') {
      act('tf-' + input.value);
      return;
    }
    if (input.id === 'sv-market') {
      const a = document.querySelector<HTMLSelectElement>('#lt-market')!;
      a.value = input.value;
      a.dispatchEvent(new Event('change', { bubbles: true }));
    } else if (input.id === 'sv-image' && input.files?.[0]) {
      const id = ++serial;
      message('Reading on device…');
      try {
        const x = await fromImage(input.files[0]);
        if (serial !== id || !r) return;
        const matches =
          x.symbol === market.symbol.replace('/', '') &&
          x.interval.toUpperCase() === intervalLabel(minutes).toUpperCase();
        const overlap = matches && r.b.some((b) => D(x.price).gte(b.low) && D(x.price).lte(b.high));
        message(
          x.symbol +
            ' · ' +
            x.interval +
            ' · ' +
            x.price +
            '. ' +
            (overlap
              ? 'Inside at least one range. Time and source still need verification.'
              : 'No matching candle range verified.') +
            ' Check the original before entering a manual anchor. No calculation changed.',
        );
      } catch (e) {
        if (serial === id) message((e as Error).message);
      }
    }
  });
  range.oninput = () => {
    stop();
    step(+range.value);
  };
  function candleAt(event: MouseEvent) {
    const svg = (event.target as Element).closest<SVGSVGElement>('svg.sv-plot');
    const matrix = svg?.getScreenCTM();
    if (!matrix || !coordinates) return;
    const p = new DOMPoint(event.clientX, event.clientY).matrixTransform(matrix.inverse());
    return coordinates.barAt(p.x, p.y);
  }
  function clearHover() {
    const hair = find('#sv-hair');
    if (hair?.getAttribute('visibility') !== 'visible') return;
    hair.setAttribute('visibility', 'hidden');
    ohlc(k);
  }
  plotEl.onpointermove = (e) => {
    const j = candleAt(e);
    if (j === undefined || !coordinates) return clearHover();
    const hair = find('#sv-hair');
    hair.setAttribute('visibility', 'visible');
    hair.setAttribute('transform', 'translate(' + coordinates.x(j) + ' 0)');
    ohlc(j);
  };
  plotEl.onpointerleave = clearHover;
  plotEl.onpointercancel = clearHover;
  const keys = (e: KeyboardEvent) => {
    if (
      e.altKey ||
      e.ctrlKey ||
      e.metaKey ||
      e.target instanceof HTMLTextAreaElement ||
      e.target instanceof HTMLInputElement ||
      e.target instanceof HTMLSelectElement ||
      document.querySelector('dialog[open]')
    )
      return;
    if (
      (e.target as Element)?.closest('.sv-picture') &&
      ['ArrowRight', 'ArrowLeft'].includes(e.key) &&
      tool !== 6
    ) {
      e.preventDefault();
      act(e.key === 'ArrowRight' ? 'more' : 'less');
      return;
    }
    if (e.key === 'Escape' && focus) act('focus');
    if (e.key === '?' && r) {
      e.preventDefault();
      act('tour');
    }
    if (e.key === '/' && r) {
      e.preventDefault();
      act('ask');
    }
    if (/^[1-7]$/.test(e.key)) act('tool-' + (Number(e.key) - 1));
  };
  document.addEventListener('keydown', keys, { signal: timers.signal });
  function showStatus(s: string) {
    if (sample) return;
    lastStatus = s;
    const state = find('#sv-status');
    const msg =
      freeze || t?.historical
        ? 'Replay'
        : s === 'Candles current'
          ? t
            ? 'Live'
            : 'Loading closed candles'
          : s;
    if (state.textContent !== msg) state.textContent = msg;
    state.dataset.live = String(msg === 'Live');
    if (meridian) find('.rf-empty span').textContent = msg + ' · ' + market.symbol;
    const label = find('#sv-loading');
    if (label)
      label.textContent =
        s === 'Candles current' ? 'Measuring the closed candles…' : s + ' · ' + market.symbol;
  }
  if (t) {
    market = t.market;
    minutes = t.minutes;
    changed('');
  }
  return {
    update,
    showStatus,
    dispose() {
      stop();
      ro.disconnect();
      landscape?.dispose();
      timers.abort();
      observeDial.disconnect();
      nearChart.disconnect();
      scene?.dispose();
      cancelAnimationFrame(scrollTick);
      watch.dispose();
      serial++;
      stopVoice?.();
      if (dialog.open) hide();
    },
  };
}
