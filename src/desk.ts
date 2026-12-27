import { methodMark } from './method-mark';
import { defaultsFor, getMethod, methods, workspaceGroups } from './catalog';
import { button, methodButton, dataTag } from './workspace';
import { esc, icon, prettyDate } from './html';
import type { Study, Watch } from './store';
import type { LegacyImport } from './legacy';
export function methodList(query = '', all = false) {
  const term = query.toLowerCase().trim();
  return workspaceGroups
    .map((group) => {
      const hits = methods.filter(
        (m) =>
          m.group === group &&
          (!term ||
            [m.name, m.id, ...m.aliases, m.description].join(' ').toLowerCase().includes(term)),
      );
      if (!hits.length) return '';
      return `<section class="method-group"><h3>${esc(group)}</h3>${hits
        .slice(0, all || term ? 999 : 4)
        .map(
          (m) =>
            `<button class="method-row" data-method="${esc(m.id)}">${methodMark(m.id)}<span>${esc(m.name)}</span><small>${esc(m.origin)}</small>${icon('arrow', 14)}</button>`,
        )
        .join('')}</section>`;
    })
    .join('');
}
export function command(q: string): { id: string; fields: Record<string, string> } | null {
  const num = '([+-]?(?:\\d+(?:\\.\\d*)?|\\.\\d+))';
  let m;
  if ((m = q.match(new RegExp('^sq9\\s+' + num + '\\s+' + num + '°?$', 'i'))))
    return { id: 'rotation', fields: { price: m[1], angle: m[2] } };
  if ((m = q.match(new RegExp('^fan\\s+' + num + '\\s+u=' + num + '\\s+bars=(\\d+)$', 'i'))))
    return { id: 'fan', fields: { price: m[1], u: m[2], bars: m[3] } };
  if ((m = q.match(new RegExp('^box\\s+' + num + '\\s+' + num + '\\s+/(\\d+)$', 'i'))))
    return { id: 'fanbox', fields: { low: m[1], high: m[2], divisions: m[3] } };
  if ((m = q.match(/^count\s+(\d{4}-\d{2}-\d{2})\s+([+-]?\d+)\s+(calendar|civil|sessions)$/i)))
    return {
      id: 'count',
      fields: {
        date: m[1],
        count: m[2],
        basis: m[3].toLowerCase() === 'sessions' ? 'sessions' : 'civil',
      },
    };
  return null;
}
export function palette() {
  return `<label class="palette-input">${icon('search', 20)}<input id="palette-query" aria-label="Search methods or enter a command" placeholder="Search methods or enter a command…" autocomplete="off"></label><div id="palette-results">${paletteResults('')}</div>`;
}
export function paletteResults(query: string) {
  const selection = command(query.trim());
  if (selection)
    return `<button class="command-match method-row" data-run-command>${icon('arrow', 16)}<span>Open ${esc(getMethod(selection.id)?.name)}</span></button><p>${Object.entries(
      selection.fields,
    )
      .map(([k, v]) => esc(k) + ' = ' + esc(v))
      .join(' · ')}</p>`;
  const list = methodList(query, !!query);
  return (
    list ||
    `<p>Enter a method name or specify the units in a command.</p><div class="examples">${['sq9 23450 +90', 'fan 23450 u=2.5 bars=24', 'box 23000 25000 /8', 'count 2026-10-02 +144 calendar'].map((x) => `<button data-example="${esc(x)}">${esc(x)}</button>`).join('')}</div>`
  );
}
export function studyRows(st: Study, studies: Study[]) {
  return studies.length
    ? studies
        .slice()
        .sort((a, b) => b.updated - a.updated)
        .map(
          (x) =>
            `<button type="button" class="list-row" data-open-study="${esc(x.id)}"><span class="list-icon">${icon(x.method === 'fan' ? 'fan' : 'dial', 21)}</span><span><b>${esc(x.name)}</b><small>${esc(getMethod(x.method)?.name ?? x.method)} · ${esc(prettyDate(x.updated))}</small></span>${dataTag(x)}${x.id === st.id ? '<small>Active</small>' : icon('arrow', 16)}</button>`,
        )
        .join('')
    : '<p>Your saved studies appear here.</p>';
}
export function overview(
  st: Study,
  studies: Study[],
  watch: Watch[],
  history: LegacyImport['history'],
) {
  return `<div class="atlas-rubric"><span><i aria-hidden="true"></i> Local archive</span><span>On this device</span></div><div class="page-head"><div><h1>Study archive</h1><p>Reopen a calculation, import a dataset or start a study from a manual price.</p></div><div class="actions">${button('new','New study','plus','primary-btn')}${button('import','Import','upload')}</div></div><div class="overview-split"><section><div class="section-head"><h2>Local studies</h2><small>${studies.length} SAVED</small></div>${studyRows(st, studies)}</section><section><div class="section-head"><h2>Watchlist</h2>${button('watch-add', 'Add instrument', 'plus', 'text-btn')}</div>${watch.length ? watch.map((x) => `<div class="watch-row"><button data-watch-use="${esc(x.id)}"><b>${esc(x.symbol)}</b> <small>${esc(x.lastPrice ?? x.manualPrice ?? 'Price unavailable')} · ${esc(x.feedStatus)}</small></button><button class="icon-btn" aria-label="Remove ${esc(x.symbol)}" data-watch-remove="${esc(x.id)}">${icon('close', 14)}</button></div>`).join('') : '<p class="muted">Add a symbol and a manual price to reopen its house ladder.</p>'}</section></div>${history.length ? `<section><div class="section-head"><h2>Imported history</h2></div>${history.map((x) => `<div class="list-row"><span><b>${esc(x.alias)}</b><small>${esc(x.input)} · ${esc(x.summary)}</small><small>${esc(x.note)}</small></span>${x.replayable ? `<button class="btn" data-history="${esc(x.id)}">Replay</button>` : '<small>Summary</small>'}</div>`).join('')}</section>` : ''}`;
}
export function updateInputs(st: Study, fields: Record<string, string>, id = st.method) {
  const common = Object.keys(st.fields);
  st.forms[id] = { ...st.forms[id] };
  const permitted = new Set([
    ...Object.keys(defaultsFor(id)),
    ...(['rotation', 'fan'].includes(id) ? common : []),
  ]);
  for (const [k, v] of Object.entries(fields)) {
    if (!permitted.has(k)) continue;
    if (common.includes(k)) {
      st.fields[k] = v;
      for (const form of Object.values(st.forms)) delete form[k];
    } else st.forms[id][k] = v;
  }
}
