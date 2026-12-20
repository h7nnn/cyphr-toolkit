import './seven.css';
import { rotation } from './core';
import { esc, table, csv, download } from './html';
import { markets, intervals, intervalLabel, type Market } from './live-feed';
import {
  D,
  calendar,
  compareLevel,
  dayCounts,
  defaults,
  example,
  ids,
  inverseAngle,
  kinds,
  names,
  pretty,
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
import { capture } from './seven-print';
import { simple, changeText, answer, fromImage, listen, type Intent } from './seven-ask';
import { monitor } from './seven-watch';

const button = (action: string, label: string, g = '', cl = '', accessible = '') =>
  `<button type="button" class="${cl}" data-sv-act="${action}" ${accessible ? 'aria-label="' + esc(accessible) + '" title="' + esc(accessible) + '"' : ''}>${g ? glyph(g) : ''}${label}</button>`;
const control = (action: string, g: string, label: string) => button(action, '', g, 'sv-icon', label);
const option = (value: string, label: string, selected: boolean) =>
  `<option value="${esc(value)}" ${selected ? 'selected' : ''}>${esc(label)}</option>`;
const time = (ms: number) => new Date(ms).toISOString().slice(0, 16).replace('T', ' ');
const title = (i: number) => '0' + (i + 1);
const price = (r: Reading, p: string | null | undefined) => (p == null ? '—' : pretty(p, r.dp));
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
  const p = price(r, r.price),
    d = price(r, r.levels[t]);
  return (
    [
      `${r.frame} open ${price(r, r.open)} · ${r.ladder[o.tier]?.label ?? 'open unavailable'}`,
      `(√(${p} / ${r.unit}) ${o.angle < 0 ? '−' : '+'} ${Math.abs(o.angle)} / 180 × ${o.multiplier})² × ${r.unit}`,
      `${r.date} + ${o.days} calendar days, UTC`,
      `(√(${p} / ${r.unit}) ${o.ring < 0 ? '−' : '+'} ${Math.abs(o.ring)})² × ${r.unit}`,
      `${p} ${r.sign < 0 ? '−' : '+'} ${r.bars} × ${r.scale ? D(r.scale).toSignificantDigits(7) : 'unavailable'} × ${ratios[o.ratio].replace('×', '/')}`,
      `${price(r, r.low)} + (${price(r, r.high)} − ${price(r, r.low)}) × ${o.fraction}/${o.divisions}`,
      `${r.chars.letters.join('')} · Pythagorean ${r.chars.py.root}, Chaldean ${r.chars.ch.root}`,
    ][t] + (t !== 2 && t !== 6 ? ' = ' + d : '')
  );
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
    return [count + ' tools at ' + price(r, r.levels[t]), result, relation]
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
      : price(r, r.levels[t]);
}
function row(name: string, value: string) {
  return `<div><span>${esc(name)}</span><b>${esc(value)}</b></div>`;
}
function guide(r: Reading, o: Setup, t: number) {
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
  return `<div class="sv-guide-name"><span class="sv-tag">${title(t)}</span><h2>${names[t]}</h2>${control('edit', 'setup', 'Edit inputs')}</div>
    <button class="sv-picture" title="Click for values. Drag left or right to step." type="button" data-sv-act="table" aria-label="Inspect ${names[t]} table">${instrument(r, o, t)}</button>
    <div class="sv-result"><span>${t === 2 ? 'Cycle date · UTC' : t === 6 ? 'Pythagorean / Chaldean' : 'Calculated level · ' + esc(r.source.market.symbol.split('/')[1])}</span>
    <button data-sv-act="why" type="button" aria-label="Explain ${names[t]} ${headline(r, t)}">${headline(r, t)}</button>
    <small>${pct ? (pct.gt(0) ? '+' : '') + pct.toFixed(2) + '% from close' : t === 2 ? 'From ' + r.date : t === 6 ? 'Symbolic study only' : 'Input required'}</small></div>
    <div class="sv-adjust">${control('less', 'minus', 'Previous ' + controls[t])}<button type="button" data-sv-act="edit"><span>${t === 6 ? 'Change name' : controls[t]}</span><b>${t === 6 ? '' : setupText(r, o, t)}</b></button>${control('more', 'plus', 'Next ' + controls[t])}</div>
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
        v.raw === null ? (t === 1 ? 'Outside domain · legacy 0' : 'Outside domain') : price(r, v.raw),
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
    rows = calendar(r.date, r.price, r.sign, group).map((x) => [x.label, x.date, price(r, x.price)]);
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
    rows.push([r.source.market.symbol, alternate.py.chain.join(' → '), alternate.ch.chain.join(' → ')]);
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
    'Golden Node spaces a house ladder around a period open.',
    'Each rotation adds a signed distance to a scaled square root.',
    'A cycle counts calendar days from the anchor. It does not establish a reversal.',
    'Each step adds one to the scaled square root before squaring.',
    'Price change per bar stays fixed when you resize the chart.',
    'Fan Box divides the observed or specified range into equal parts.',
    'Two letter systems reduce the name separately.',
  ][t];
  return `<p class="sv-lead">${esc(readingText(r, o, t))}</p><p>${notes}</p>${(cmp?.indices.length ? cmp.indices : [t]).map((i) => `<div class="sv-proof">${emblem(i)}<div><b>${names[i]}</b><code>${esc(details(r, o, i))}</code></div></div>`).join('')}
  ${cmp && cmp.distinct < cmp.indices.length ? '<p>Vibration and Square of 9 give the same root shift. They count once.</p>' : ''}
  ${cmp ? `<p>Candle range ${price(r, r.last.low)} to ${price(r, r.last.high)} · exact overlap only. Price tests use unrounded numbers.</p>` : ''}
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
export function mountSeven(host: HTMLElement, notice: (s: string) => void, sample = false, initial = 3) {
  const lesson = example();
  let t: Tape | undefined = sample ? lesson : undefined,
    tool = initial,
    o = defaults(),
    k = sample ? 74 : 0;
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
  <div class="sv-top">
    <div class="sv-pair"><i aria-hidden="true" id="sv-coin"></i><strong id="sv-pair"></strong>${sample ? '' : glyph('down', 14)}
    ${sample ? '' : `<select aria-label="Change market" id="sv-market">${markets.map((m) => option(m.pair, m.symbol, false)).join('')}</select>`}</div>
    <div class="sv-last" id="sv-last"></div>
    <div class="sv-frames">${sample ? '<span>4H</span>' : intervals.map((n) => button('tf-' + n, intervalLabel(n))).join('')}</div>
    ${sample ? '' : '<select id="sv-interval" aria-label="Chart interval">' + intervals.map((n) => option(String(n), intervalLabel(n), false)).join('') + '</select>'}
    <div class="sv-source">${sample ? '<strong>Synthetic<span> example</span></strong>' : '<b id="sv-status"></b>'}</div>
    <div class="sv-utility">${sample ? '<a class="sv-return" href="#/live">Live<span>markets</span> ' + glyph('send') + '</a>' : '<a href="#/demo" class="sv-demo">Example</a>' + control('watch', 'watch', 'Watch levels')}${control('capture', 'capture', 'Capture 4K study')}</div>
  </div>
  <div class="sv-grid">
    <div class="sv-canvas">
      <div class="sv-tools"><div class="sv-ohlc" id="sv-ohlc"></div><div class="sv-icons">${control('fit', 'target', 'Fit calculated level')}${control('compare', 'compare', 'Compare anchors')}${control('zoomout', 'minus', 'Show more bars')}${control('zoomin', 'plus', 'Show fewer bars')}${control('focus', 'expand', 'Focus chart')}</div></div>
      <figure id="lt-chart" class="sv-chart"><figcaption class="sr-only"></figcaption><div id="sv-drawing"></div></figure>
      <div class="sv-transport">${control('prev', 'back', 'Previous candle')}${control('play', 'play', 'Play replay')}${control('next', 'next', 'Next candle')}<input aria-label="Replay cursor" type="range" min="0" step="1" id="sv-range" value="0"><b id="sv-time"></b>${control('latest', 'reset', 'Restore latest chart')}</div>
    </div>
    <aside class="sv-guide" aria-label="Selected measurement"></aside>
    <div class="sv-strip" role="group" aria-label="The Core Seven">${names.map((name, i) => `<button type="button" aria-label="${title(i)} ${name}" data-sv-act="tool-${i}">${emblem(i)}<span><small>${title(i)}</small>${name}</span><i aria-hidden="true">${['Node', 'Turn', 'Time', 'Sq 9', 'Fan', 'Box', 'Name'][i]}</i></button>`).join('')}</div>
    <div class="sv-brief">${button('ask', 'Ask CYPHR', 'ask', 'sv-ask')}<button type="button" class="sv-reading" data-sv-act="why"></button>${button('compose', 'Studies', 'layers', 'sv-book')}</div>
  </div>
  <div class="sv-foot"><span id="sv-basis"></span><div>${button('tour', 'Quick tour', 'target')}${button('candles', 'Candle table', 'chart')}${sample ? '' : button('research', 'Research', 'down')}</div></div>
  <dialog class="sv-dialog" aria-labelledby="sv-title"><header><h2 id="sv-title"></h2>${control('dismiss', 'close', 'Close')}</header><div id="sv-dialog-body"></div></dialog>
  </section>`;
  const dialog = find<HTMLDialogElement>('dialog'),
    body = find('#sv-dialog-body');
  const field = (s: string) => find<HTMLInputElement>('#' + s);
  const plotEl = find('#sv-drawing');
  const range = field('sv-range');
  let market = markets[0],
    minutes = 15;
  const state = (act: string) => find<HTMLButtonElement>('button[data-sv-act="' + act + '"]');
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
        .map((p) => `<span>${p[0].toUpperCase()} <b>${price(r!, b[p])}</b></span>`)
        .join('') + (j !== r.index ? '<span>' + esc(time(Date.parse(b.timestamp))) + '</span>' : '');
  }
  function graph() {
    const width = plotEl.clientWidth,
      height = plotEl.clientHeight;
    if (!r || !width || !height) return;
    const size = Math.min(
      230,
      Math.max(12, Math.floor((width / (width < 570 ? 8 : 10)) * Math.pow(1.45, zoom))),
    );
    plotEl.innerHTML = plot(r, o, { width, height, size, tool, focus, compare, fit, extra: active });
    find('figcaption').textContent = Math.min(size, r.b.length) + ' closed candles · UTC';
    ohlc(k);
  }
  const ro = new ResizeObserver(graph);
  ro.observe(plotEl);
  function changed(act: string) {
    const prev = host.querySelector<HTMLButtonElement>('button:focus')?.dataset.svAct;
    find('.sv').classList.toggle('focused', focus);
    state('focus').setAttribute('aria-pressed', String(focus));
    state('compare').setAttribute('aria-pressed', String(compare));
    names.forEach((n, i) => state('tool-' + i).setAttribute('aria-pressed', String(i === tool)));
    if (sample) find('h1').textContent = names[tool];
    const pair = market.symbol.split('/')[0];
    find('#sv-coin').textContent =
      ({ BTC: '₿', ETH: 'Ξ', SOL: 'S', XAU: 'Au' } as Record<string, string>)[pair] || pair.slice(0, 1);
    find('#sv-pair').textContent = market.symbol;
    if (!sample) {
      field('sv-interval').value = String(minutes);
      showStatus(lastStatus);
      field('sv-market').value = market.pair;
      intervals.forEach((x) => state('tf-' + x).setAttribute('aria-pressed', String(x === minutes)));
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
      find('.sv-reading').textContent = 'Open the synthetic example to explore all seven tools offline.';
      find('#sv-basis').textContent = '';
      range.disabled = true;
      showStatus(lastStatus || 'Connecting');
      return;
    }
    k = Math.min(k, t.bars.length - 1);
    const next = readSeven(t, k, o);
    r = next;
    range.disabled = false;
    range.max = String(t.bars.length - 1);
    range.value = String(k);
    range.style.setProperty('--pos', (100 * k) / Math.max(1, t.bars.length - 1) + '%');
    const prevClose = r.b.at(-2)?.close || r.last.open;
    const pct = D(r.last.close).minus(prevClose).div(prevClose).times(100);
    find('#sv-last').innerHTML =
      `<strong>${price(r, r.last.close)}</strong><span>${pct.gte(0) ? '+' : ''}${pct.toFixed(2)}%</span>`;
    find('#sv-time').textContent = time(r.cutoff).slice(5) + ' UTC';
    range.setAttribute('aria-valuetext', time(r.cutoff) + ' UTC');
    find('.sv-guide').innerHTML = guide(r, o, tool);
    find('.sv-reading').textContent = readingText(r, o, tool);
    find('#sv-basis').textContent = [
      sample ? 'Synthetic' : t.market.venue,
      intervalLabel(minutes),
      freeze || t.historical ? 'Replay' : 'Closed bars',
      r.index + 1 + ' bars',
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
    state('less').disabled = state('more').disabled = tool === 6;
    graph();
    if (prev && act && !dialog.open && !document.activeElement?.closest('button:focus'))
      state(prev)?.focus({ preventScroll: true });
    state('fit').setAttribute('aria-pressed', String(fit));
  }
  const update = (data: Tape | undefined, m: Market, span: number) => {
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
      compare = true;
      changed('ask');
      open('compare', 'Compare swings', swing(r));
      return;
    }
    if (action === 'change' || action === 'simple' || action === 'unknown' || action === 'research') {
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
        (action === 'research' ? '<a href="#/evidence" data-screen="evidence">Open Evidence</a>' : '');
      return;
    }
    if (action === 'show') {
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
    if (key === 'dismiss') {
      hide();
      return;
    }
    if (key === 'research') {
      document.querySelector('.lt-mast')?.scrollIntoView();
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
    if (event === 'tool') {
      tool = i;
      group = 0;
      fit = false;
      focus = false;
      changed('tool');
      if (!t && i === 6) location.hash = '#/numerology';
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
        void capture(r, o, tool, readingText(r, o, tool), active).catch((e) => notice(e.message));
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
          `<p class="sv-lead">Start with a candle. Measure one thing. Check the next close.</p>
      <div class="sv-proof">${emblem(4)}<div><b>Choose your starting point</b><p>Auto uses a closing swing after two later bars confirm it. A ring marks the anchor. Choose Compare anchors to pin another swing.</p></div></div>
      <div class="sv-proof">${emblem(3)}<div><b>Choose a tool with 1–7</b><p>Drag its dial sideways or use − and +. The bright tag is the calculated level. The pale tag is the close. Fit brings a distant level into view.</p></div></div>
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
        zoom = Math.min(3, zoom + 1);
        break;
      case 'zoomin':
        zoom = Math.max(-4, zoom - 1);
        break;
      case 'fit':
        fit = !fit;
        break;
      case 'latest':
        stop();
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
        k = sample ? 74 : t.bars.length - 1;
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
        if (tool === 2) o.days = dayCounts[c(dayCounts.indexOf(o.days), dayCounts.length)];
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
            JSON.stringify([{ tools, label, inputs: o, band: tol, symbol: market.symbol }, ...saved()]),
          );
        }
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
        if (!/^\d{1,16}(\.\d{1,16})?$/.test(inv) || Number(inv) <= 0)
          throw Error('Enter a positive destination price.');
        next.angle = inverseAngle(next.base || r.a.price, inv, next.unit || market.q, next.multiplier);
      }
      if (!validSetup(next))
        throw Error(
          'Check the range, step and positive numeric values. Use a decimal point without separators.',
        );
      if (readSeven(t, k, next).badRange) throw Error('Range high must exceed range low.');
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
    if (!e.isPrimary || e.button !== 0 || tool === 6 || !(e.target as Element).closest('.sv-picture'))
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
    const j = event.target.closest<HTMLElement>('[data-sv-bar]')?.dataset.svBar;
    if (j !== undefined) {
      stop();
      step(Number(j));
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
  plotEl.onpointermove = (e) => {
    const bar = (e.target as Element).closest<SVGRectElement>('[data-sv-bar]');
    if (!bar) return;
    const hair = find('#sv-hair');
    hair.setAttribute('visibility', 'visible');
    hair.setAttribute(
      'transform',
      'translate(' + (bar.x.baseVal.value + bar.width.baseVal.value / 2) + ' 0)',
    );
    ohlc(Number(bar.dataset.svBar));
  };
  plotEl.onpointerleave = () => {
    find('#sv-hair')?.setAttribute('visibility', 'hidden');
    ohlc(k);
  };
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
    const msg = freeze || t?.historical ? 'Replay' : s === 'Candles current' ? 'Live' : s;
    if (state.textContent !== msg) state.textContent = msg;
    state.dataset.live = String(msg === 'Live');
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
      timers.abort();
      watch.dispose();
      serial++;
      stopVoice?.();
      if (dialog.open) hide();
    },
  };
}
