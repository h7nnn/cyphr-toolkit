import type { Study } from './store';
import type { Dataset } from './data';
import { fanBars, figure } from './exports';
import { rotationLayers } from './figures';
import { getMethod } from './catalog';
import { Decimal, spiral } from './core';
import { angleText, esc, grouped, icon, table } from './html';
import { scaleOptions, type Snapshot } from './model';
export const button = (act: string, label: string, ic = '', cls = 'btn') =>
  `<button type="button" class="${cls}" data-action="${act}">${ic ? icon(ic, 16) : ''}${label}</button>`;
export const methodButton = (id: string, txt: string, cls = 'btn', ic = '') =>
  `<button type="button" class="${cls}" data-method="${esc(id)}">${ic ? icon(ic, 16) : ''}${esc(txt)}</button>`;
export const dataTag = (st: Study) =>
  `<span class="data-tag"><i></i>${st.source === 'synthetic' ? 'Synthetic' : st.source === 'market' ? 'Kraken snapshot' : st.source === 'local' ? 'Local OHLC' : 'Manual'}</span>`;
const field = (key: string, label: string, value: string, unit: string, extra = '') =>
  `<label class="control-label" for="field-${key}"><span>${label}</span>${extra}</label><div class="input-unit"><input id="field-${key}" data-field="${key}" inputmode="decimal" value="${esc(value)}" autocomplete="off"><span>${esc(unit)}</span></div>`;
function figuresTable(st: Study, s: Snapshot, data?: Dataset) {
  if (s.methodId === 'rotation')
    return table(
      ['N ↓ / E →', ...['−4', '−3', '−2', '−1', '0', '1', '2', '3', '4']],
      spiral(9).map((row, i) => [String(4 - i), ...row.map(String)]),
      'Integer spiral coordinates',
    );
  return table(
    ['Elapsed bar', 'Timestamp (UTC)', 'Open', 'High', 'Low', 'Close'],
    fanBars(st, s, data).map((b, i) => [String(i), b.timestamp, b.open, b.high, b.low, b.close]),
    'OHLC data coordinates',
  );
}
function figureBoard(st: Study, s: Snapshot, data?: Dataset) {
  const rot = s.methodId === 'rotation';
  const toggles = rot
    ? [
        ['oblique', 'Oblique'],
        ['plan', 'Plan'],
        ['table', 'Table'],
      ]
    : [
        ['plot', 'Chart'],
        ['table', 'Table'],
      ];
  const selected = st.figureTable ? 'table' : rot ? st.projection : 'plot';
  return `<section class="drawing" aria-label="${rot ? 'Integer spiral' : 'Calibrated fan'}"><div class="draw-head"><span class="draw-label">${icon(rot ? 'target' : 'fan', 18)}${rot ? 'Rotation drawing' : 'Fan drawing'}</span><div class="view-switch" aria-label="Drawing view">${toggles.map(([k, label]) => `<button type="button" data-action="view-${k}" aria-pressed="${selected === k}">${label}</button>`).join('')}</div></div><div class="drawing-body ${st.figureTable ? 'drawing-table' : ''}">${st.figureTable ? figuresTable(st, s, data) : figure(st, s, data)}</div><div class="draw-foot"><span><i class="index-line"></i>${rot ? 'Selected rotation' : 'Gann 1×1 level'}</span><span class="drawing-note">${rot ? '0° east · positive counterclockwise' : 'Linear price axis · elapsed bars'}</span></div>${!rot && !st.figureTable ? `<div class="camera"><span>Camera</span>${button('pan-left', 'Pan left', 'left', 'micro')}${button('pan-right', 'Pan right', 'right', 'micro')}${button('zoom-in', 'Zoom in', 'plus', 'micro')}${button('zoom-out', 'Zoom out', 'minus', 'micro')}</div>` : ''}</section>`;
}
function neighbors(s: Snapshot) {
  const selected = s.inputs.angle;
  return `<section class="neighbors"><div class="section-head"><h2>Neighboring levels</h2><span class="mono">22.5° INTERVAL <b> / </b> ${esc(s.units.toUpperCase())}</span></div><div class="level-strip">${s.neighbors
    .map((n) => {
      const active = new Decimal(n.angle).eq(selected);
      return `<button class="level-cell ${active ? 'selected' : ''}" data-angle="${esc(n.angle)}" aria-pressed="${active}"><span class="level-angle">${active ? '<i class="active-point"></i>' : ''}${angleText(n.angle)}</span><strong>${esc(grouped(n.value))}</strong></button>`;
    })
    .join('')}</div></section>`;
}
function ratios(s: Snapshot) {
  return `<section class="neighbors"><div class="section-head"><h2>Fan ordinates</h2><span class="mono">BAR ${esc(s.inputs.bars)} / ${esc(s.units.toUpperCase())}</span></div><div class="level-strip three">${s.rows.map((r, i) => `<div class="level-cell ${i === 1 ? 'selected' : ''}"><span class="level-angle">${i === 1 ? '<i class="active-point"></i>' : ''}${esc(r[0])}</span><strong>${esc(grouped(r[3]))}</strong></div>`).join('')}</div></section>`;
}
function controlPanel(st: Study, s: Snapshot) {
  const rot = s.methodId === 'rotation',
    v = s.inputs;
  return `<section class="control-panel"><div class="readout"><div class="control-label cap"><span class="readout-label"><i></i>${rot ? 'Constructed level' : 'Gann 1×1 level'}</span><span class="unit-chip">${esc(s.units)}</span></div><output id="reading" aria-live="polite" class="${s.status === 'outside-domain' ? 'domain' : ''}">${esc(grouped(s.reading))}</output></div><div class="input-block">${field('price', 'Anchor price', v.price, s.units)}${rot ? `<label for="field-angle" class="control-label"><span>Rotation</span><small>22.5° detents</small></label><div class="detent"><button type="button" data-action="prev" aria-label="Previous detent">${icon('minus', 17)}</button><input id="field-angle" data-field="angle" inputmode="decimal" value="${esc(angleText(v.angle))}" aria-label="Signed rotation in degrees"><button type="button" data-action="next" aria-label="Next detent">${icon('plus', 17)}</button></div>` : `<div class="split-fields"><div>${field('u', 'Calibrated scale', v.u, (s.units === 'points' ? 'pts' : s.units) + '/bar')}</div><div>${field('bars', 'Pinned bar', v.bars, 'bar')}</div></div>`}<button class="scale-note" data-action="conventions">${rot ? 'Quote scale ' + esc(v.q) + ' <b>·</b> Root multiplier ' + esc(v.m) : 'Linear scale <b>·</b> ' + (st.fanSign === 1 ? 'Ascending' : 'Descending')} ${icon('settings', 12)}</button><div class="form-error" id="field-error" role="status"></div></div><div class="inspect-action">${button('inspect', 'Inspect calculation ' + icon('upRight', 17), '', 'primary-btn')}</div></section>`;
}
export function head(st: Study, s: Snapshot) {
  const spec = getMethod(s.methodId)!;
  return `<div class="bread-row"><div class="page-kicker">Workspace <span>/</span> ${esc(spec.group)}</div><button type="button" class="study-link" data-action="studies">${dataTag(st)}<span>${esc(st.name)}</span>${icon('chev', 13)}</button></div><div class="page-head"><div><h1>${esc(s.methodId === 'rotation' ? 'Square of Nine' : s.methodId === 'fan' ? 'Angle fan' : s.name)}</h1><p>${esc(s.methodId === 'rotation' ? 'Continuous root rotation from a fixed price anchor.' : s.methodId === 'fan' ? 'Price and time on a calibrated linear scale.' : spec.description)}</p></div><div class="instrument-nav">${methodButton('rotation', 'Rotation', 'tool-tab ' + (s.methodId === 'rotation' ? 'current' : ''), 'dial')}${methodButton('fan', 'Angle fan', 'tool-tab ' + (s.methodId === 'fan' ? 'current' : ''), 'fan')}${button('methods', 'Method index ' + icon('arrow', 13), 'grid', 'tool-tab')}</div></div>`;
}
export function workspace(st: Study, s: Snapshot, data?: Dataset) {
  if (!['rotation', 'fan'].includes(s.methodId)) return generic(st, s);
  const rot = s.methodId === 'rotation';
  return (
    head(st, s) +
    `<div class="desk-grid"><div class="mobile-reading"><span>${rot ? 'Constructed level' : 'Gann 1×1 level'}</span><strong>${esc(grouped(s.reading))}</strong> <small>${esc(s.units)}</small></div>${figureBoard(st, s, data)}${controlPanel(st, s)}</div>${rot ? neighbors(s) : ratios(s)}<div class="workspace-meta"><span>${icon('layers', 15)}${esc(s.origin)}</span>${button('conventions', 'Study settings', 'settings', 'text-btn')}${!rot ? button('scale-lens', 'Price scale comparison', 'fan', 'text-btn') : ''}</div>`
  );
}
function generic(st: Study, s: Snapshot) {
  const spec = getMethod(s.methodId)!;
  return (
    head(st, s) +
    `<div class="generic-grid"><section class="paper result-ledger"><div class="paper-title"><h2>Construction ledger</h2><small>${s.rows.length} ROWS</small></div>${s.metadata?.dataOrigin ? `<p class="method-origin">Input origin · ${esc(s.metadata.dataOrigin)}</p>` : ''}${figure(st, s)}${table(s.columns, s.rows, s.name + ' construction ledger')}${
      s.details
        ? Object.entries(s.details)
            .map(
              ([key, rows]) =>
                `<details><summary>${esc(key)} · ${s.methodId === 'period-range-chart' ? 'source observations' : 'details'}</summary>${table(rows[0]?.map((_, i) => (s.methodId === 'period-range-chart' ? ['Item', 'Timestamp or civil dates', 'Raw value'] : ['Contributor', 'Family', 'Level', 'Source'])[i] || 'Value') ?? [], rows, key)}</details>`,
            )
            .join('')
        : ''
    }</section><section class="generic-form"><h2>Study inputs</h2><a class="method-notes-link" href="#/sourcebook/${encodeURIComponent(spec.id)}">Method and source ${icon('upRight', 13)}</a><form id="method-form">${spec.fields
      .filter(
        (f) =>
          !['sessions', 'calendarVersion', 'source', 'zone'].includes(f.key) ||
          s.inputs.calendar === 'custom' ||
          !('calendar' in s.inputs),
      )
      .map((f) => {
        const k = esc(f.key),
          val = esc(s.inputs[f.key] ?? f.default);
        return `<label class="stack-field" data-form-key="${k}">${esc(f.label.replace(/\bpoints\b/gi, () => s.units))}${f.options ? `<select name="${k}">${f.options.map((o) => `<option ${o === (s.inputs[f.key] ?? f.default) ? 'selected' : ''}>${esc(o)}</option>`).join('')}</select>` : f.type === 'textarea' ? `<textarea name="${k}">${val}</textarea>` : `<input name="${k}" type="${f.type === 'date' ? 'date' : 'text'}" ${f.type === 'number' ? 'inputmode="decimal"' : ''} value="${val}">`}</label>`;
      })
      .join(
        '',
      )}<p id="field-error" class="form-error" role="status"></p><button type="submit" class="primary-btn">Calculate ${icon('arrow', 16)}</button></form>${button('inspect', 'Inspect calculation', 'upRight', 'text-btn')}</section></div>`
  );
}
export function inspector(st: Study, s: Snapshot, data?: Dataset) {
  const rot = s.methodId === 'rotation';
  return `<div class="inspector-result"><small>${rot ? 'Constructed level' : s.methodId === 'fan' ? 'Gann 1×1 level' : 'Construction rows'}</small><strong>${esc(grouped(s.reading))}</strong><span>${esc(s.units)}</span></div><p class="code-formula">${esc(s.formula)}</p><ol class="steps">${s.steps.map((x) => `<li>${esc(x)}</li>`).join('')}</ol><dl class="pairs"><dt>Raw value</dt><dd>${esc(s.raw ?? 'See result rows')}</dd><dt>Nearest tick</dt><dd>${esc(s.tickSnapped ?? 'N/A')}</dd><dt>Method version</dt><dd>${esc(s.version)}</dd><dt>Data origin</dt><dd>${esc(st.source)} · ${esc(st.name)}</dd><dt>Attribution</dt><dd>${esc(s.origin)}</dd></dl>${!rot && s.methodId === 'fan' ? table(['Scale factor', s.units + '/bar', 'Gann 1×1 level'], scaleOptions(s.inputs.price, s.inputs.u, s.inputs.bars, st.fanSign), 'Price scale comparison') : ''}<div class="actions">${button('conventions', 'Study settings', 'settings')}${button('to-plate', 'Open plate', 'plate')}</div>`;
}

/** Update calculated content without replacing the control a pointer is moving to. */
export function refreshBoard(st: Study, s: Snapshot, data?: Dataset) {
  const board = document.querySelector('.desk-grid .drawing');
  if (board) board.outerHTML = figureBoard(st, s, data);
}

function moveIndex(drawing: Element, st: Study, s: Snapshot) {
  const svg = drawing.querySelector('svg.instrument-figure');
  const guide = svg?.querySelector('[data-layer="guide"]');
  const marker = svg?.querySelector('[data-layer="marker"]');
  const title = svg?.querySelector('title');
  const desc = svg?.querySelector('desc');
  if (
    !svg ||
    !guide ||
    !marker ||
    !title ||
    !desc ||
    svg.getAttribute('data-projection') !== st.projection
  )
    return false;
  const angle = s.inputs.angle;
  const layers = rotationLayers({
    angle,
    projection: st.projection,
    level: s.reading,
    unitName: s.units,
  });
  svg.setAttribute('data-angle', angle);
  title.textContent = layers.title;
  desc.textContent = layers.description;
  guide.innerHTML = layers.guide;
  marker.innerHTML = layers.marker;
  return true;
}

export function refreshReading(st: Study, s: Snapshot, data?: Dataset) {
  const out = document.getElementById('reading');
  if (!out) return;
  const shown = grouped(s.reading);
  out.textContent = shown;
  out.classList.toggle('domain', s.status === 'outside-domain');
  const mobile = document.querySelector('.mobile-reading strong');
  if (mobile) mobile.textContent = shown;
  const fieldError = document.getElementById('field-error');
  if (fieldError) fieldError.textContent = '';
  for (const input of document.querySelectorAll<HTMLInputElement>('.control-panel [data-field]')) {
    const key = input.dataset.field!;
    input.value = key === 'angle' ? angleText(s.inputs.angle) : s.inputs[key];
    input.removeAttribute('aria-invalid');
  }
  const drawing = document.querySelector('.drawing-body');
  if (drawing && s.methodId === 'fan')
    drawing.innerHTML = st.figureTable ? figuresTable(st, s, data) : figure(st, s, data);
  if (drawing && s.methodId === 'rotation' && !st.figureTable && !moveIndex(drawing, st, s))
    drawing.innerHTML = figure(st, s, data);
  const levels = document.querySelectorAll<HTMLElement>('.level-cell');
  levels.forEach((cell, i) => {
    const rot = s.methodId === 'rotation';
    const angle = cell.querySelector<HTMLElement>('.level-angle'),
      amount = cell.querySelector('strong');
    const n = s.neighbors[i];
    if (rot) {
      cell.dataset.angle = n.angle;
      if (angle) {
        const marked = angle.querySelector('i');
        angle.textContent = angleText(n.angle);
        if (marked) angle.prepend(marked);
      }
    }
    if (amount) amount.textContent = grouped(rot ? n.value : s.rows[i][3]);
  });
  if (s.methodId === 'fan') {
    const note = document.querySelector('.neighbors .section-head .mono');
    if (note) note.textContent = 'BAR ' + s.inputs.bars + ' / ' + s.units.toUpperCase();
  }
}

/** Preserve drafted values when switching the input source or calendar coverage. */
export function syncAtlasForm() {
  const form = document.querySelector<HTMLFormElement>('#method-form');
  if (!form) return;
  const values = new FormData(form);
  const show = (keys: string[], visible: boolean) => {
    for (const key of keys) {
      const field = form.querySelector<HTMLElement>('[data-form-key="' + key + '"]');
      if (field) field.hidden = !visible;
    }
  };
  if (values.has('priceUnit') && values.has('ohlc')) {
    show(['ohlc'], values.get('inputSource') === 'Manual OHLC');
    show(['priceUnit'], values.get('inputSource') !== 'Attached dataset');
  }
  if (values.has('expectedSessions')) {
    show(
      ['sessionStart', 'sessionEnd', 'expectedSessions'],
      values.get('coverage') === 'One bar per listed session',
    );
  }
  if (values.has('primarySource')) {
    show(['seriesA', 'labelA'], values.get('primarySource') === 'entered ledger');
  }
}
