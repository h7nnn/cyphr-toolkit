import { methods, workspaceGroups, type Method } from './catalog';
import { esc, icon } from './html';

type Family = (typeof workspaceGroups)[number];

const families: Record<Family, string> = {
  Price: 'Rotations, range divisions and price ladders',
  Time: 'Civil dates, session counts and anniversaries',
  'Price × Time': 'Calibrated fans, range boxes and square grids',
  Structure: 'Swing points, reactions and measured extremes',
  Confluence: 'Shared price levels and their contributing formulas',
  Evidence: 'Projection records and observed touches',
};

// These labels appear on the supplied Atelier v18.2 navigation or panel title.
// They let an original worksheet locate its successor after a change of name.
const atelierLabels: Record<string, string[]> = {
  golden: ['Golden Node', 'Open-price ladder'],
  vibration: ['Vibration', 'Square root projection'],
  reversal: ['Reversal'],
  sq9: ['Square of 9', 'Square of nine'],
  angles: ['Gann Angles'],
  fanbox: ['Fan Box', 'Box division'],
  pts: ['Price–Time Square', 'Price equals time'],
  hex: ['Hexagon Chart', 'The 6-sided wheel'],
  wheel: ['360° Wheel', '360-degree rotation'],
  conf: ['Confluence Scanner', 'Cross-module agreement'],
  sq12: ['Square of 12', 'Months-based square'],
  perm: ['Permanent Chart'],
  bt: ['Backtest', 'Historical replay'],
  grid: ['9-Square Grid', 'Combined emblem'],
  range: ['Range Projection', 'Next-leg sizing'],
  pst: ['Price Squares Time'],
  mass: ['Mass Pressure', 'Mass Pressure Calendar'],
  qt: ['Quarter Theory'],
  swing: ['Swing 1-2-3', 'Swing pivots'],
  tpe: ['Time-Price Eq', 'Time-Price Equality', 'Bars = price units'],
  half: ['50% Master', 'The half-rule'],
  sq5: ['Square of 5', '5-wave harmonics'],
  oct: ['Octave Doubling', 'Halving/doubling ladder'],
  cyc: ['7/10/20yr Cycle', '7 / 10 / 20-year cycle', 'Long-wave dates'],
  dz: ['Death Zone', '49 / 90 / 180-day windows'],
  sync: ['Anchor Sync', 'Two-anchor convergence'],
  em: ['Gann Emblem', 'Triangle / Square / Circle'],
  sqr: ['√n Master', '√n Master Ladder', 'Root harmonics'],
  lm: ['Lost Motion', 'Lost Motion Detector'],
  heat: ['Confluence Heat Map', 'Cross-method confluence'],
  alert: ['Alert Bands'],
  backtest: ['Node Backtest', 'Hit-rate snapshot'],
  sq144: ['Square of 144', 'Great cycle'],
  fibtime: ['Fib Time Zones', 'Time cycles'],
};

const methodFamilies = new Set<string>(workspaceGroups);
const executable = methods.filter((method) => methodFamilies.has(method.group));

function words(value: string) {
  return value
    .normalize('NFKD')
    .toLowerCase()
    .replace(/[\u0300-\u036f]/g, '')
    .replaceAll('√', ' root ')
    .replaceAll('×', ' x ')
    .replaceAll('°', ' degree ')
    .replaceAll('%', ' percent ')
    .replace(/\b(?:five|nine|twelve)\b/g, (number) =>
      number === 'five' ? '5' : number === 'nine' ? '9' : '12',
    )
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

function familyFrom(value: string) {
  return workspaceGroups.find((group) => words(group) === words(value));
}

const entries = executable.map((method) => {
  const archived = atelierLabels[method.id] ?? [];
  const names = [method.name, method.id, ...method.aliases, ...archived].map(words);
  const searchable = words(
    [
      ...names,
      method.group,
      method.description,
      method.formula,
      method.origin,
      method.source,
      ...method.fields.map((field) => field.label),
    ].join(' '),
  );
  return { method, archived, names, searchable };
});
type IndexEntry = (typeof entries)[number];

// Full aliases and title matches precede incidental appearances in a formula or source.
function matches(query: string) {
  if (!query.trim()) return entries;
  const key = words(query);
  if (!key) return [];
  const tokens = key.split(' ');
  const score = (entry: IndexEntry) => {
    if (words(entry.method.id) === key || words(entry.method.name) === key) return 0;
    if (entry.names.includes(key)) return 1;
    if (entry.names.some((name) => name.includes(key))) return 2;
    return 3;
  };
  return entries
    .filter((entry) => tokens.every((token) => entry.searchable.includes(token)))
    .sort((a, b) => score(a) - score(b) || a.method.name.localeCompare(b.method.name, 'en'));
}

function methodCount(count: number) {
  return `${count} ${count === 1 ? 'method' : 'methods'}`;
}

function directoryUrl(query = '', family?: Family) {
  const base = family ? `#/methods/${encodeURIComponent(family)}` : '#/methods';
  return query ? `${base}?${new URLSearchParams({ q: query })}` : base;
}

function sourceLabel(method: Method) {
  return method.source.replace('ATELIER v18.2 · index.html · ', 'Atelier v18.2 · ');
}

function methodRow(entry: IndexEntry, query: string) {
  const { method } = entry;
  const labelMatch = query && entry.archived.find((label) => words(label).includes(query));
  const archivedLabel =
    labelMatch && words(labelMatch) !== words(method.name)
      ? `<small class="dir-row-alias">Atelier title · ${esc(labelMatch)}</small>`
      : '';
  const id = `dir-method-${method.id}`;
  return `<li>
    <a class="dir-row" data-method="${esc(method.id)}" href="#/workspace/${encodeURIComponent(method.id)}" aria-labelledby="${id}" aria-describedby="${id}-question">
      <div class="dir-row-name"><h3 id="${id}">${esc(method.name)}</h3>${archivedLabel}</div>
      <p class="dir-question" id="${id}-question">${esc(method.description)}</p>
      <div class="dir-origin"><span>${esc(method.origin)}</span><small>${esc(sourceLabel(method))}</small></div>
      <span class="dir-open" aria-hidden="true">${icon('upRight', 16)}</span>
    </a>
  </li>`;
}

function resultsMarkup(all: IndexEntry[], query: string, selected?: Family) {
  const visible = selected ? all.filter(({ method }) => method.group === selected) : all;
  if (!visible.length) {
    const reset = selected && all.length ? 'all' : 'clear';
    const label = reset === 'all' ? `Search all families (${all.length})` : 'Reset search';
    return `<div class="dir-empty">
      <h2>No matching methods</h2>
      <p>${
        selected && all.length
          ? `${methodCount(all.length)} elsewhere in the index ${all.length === 1 ? 'matches' : 'match'} this search.`
          : 'Try a shorter name, price unit or Atelier title.'
      }</p>
      <button type="button" class="dir-reset" data-dir-reset="${reset}">${label} ${icon('arrow', 16)}</button>
    </div>`;
  }
  return workspaceGroups
    .map((group) => {
      const groupEntries = visible.filter(({ method }) => method.group === group);
      if (!groupEntries.length) return '';
      const titleId = `dir-family-${workspaceGroups.indexOf(group)}`;
      return `<section class="dir-section" aria-labelledby="${titleId}">
      <header class="dir-section-heading"><h2 id="${titleId}">${esc(group)}</h2><span>${methodCount(groupEntries.length)}</span></header>
      <ul class="dir-ledger" role="list">${groupEntries.map((entry) => methodRow(entry, words(query))).join('')}</ul>
    </section>`;
    })
    .join('');
}

function statusLine(all: IndexEntry[], query: string, selected?: Family) {
  const count = selected
    ? all.filter(({ method }) => method.group === selected).length
    : all.length;
  if (query.trim())
    return `${methodCount(count)} ${count === 1 ? 'matches' : 'match'}${selected ? ` in ${selected}` : ''}`;
  return selected
    ? `${methodCount(count)} in ${selected}`
    : `${methodCount(count)} in ${workspaceGroups.length} families`;
}

function groupCount(all: IndexEntry[], group: string) {
  return group ? all.filter(({ method }) => method.group === group).length : all.length;
}

function filterControls(all: IndexEntry[], family?: Family) {
  return ['', ...workspaceGroups]
    .map((group) => {
      const selected = group === (family ?? '');
      return `<button class="dir-family-btn" type="button" data-dir-family="${esc(group)}" aria-pressed="${selected}" aria-controls="dir-results">
      <span>${esc(group || 'All families')}</span><span data-dir-group-count aria-hidden="true">${groupCount(all, group)}</span>
    </button>`;
    })
    .join('');
}

export function methodDirectory(query = '', group = '') {
  const family = familyFrom(group);
  const all = matches(query);
  return `<div class="method-directory" data-method-directory data-family="${esc(family ?? '')}">
    <header class="dir-header">
      <h1>Method index</h1>
      <form class="dir-search" role="search" aria-label="Method index">
        <label for="dir-search">Find a method</label>
        <div class="dir-input">${icon('search', 22)}
          <input id="dir-search" name="q" type="search" autocomplete="off" placeholder="Name, input or Atelier title" value="${esc(query)}" aria-controls="dir-results">
          <button type="button" data-dir-clear aria-label="Clear method search" ${query ? '' : 'hidden'}>${icon('close', 17)}</button>
        </div>
      </form>
    </header>
    <div class="dir-layout">
      <aside class="dir-rail" aria-label="Method filters"><div>
        <h2 id="dir-families">Families</h2>
        <div class="dir-filters" role="group" aria-labelledby="dir-families">${filterControls(all, family)}</div>
        <a class="dir-sources" href="#/sourcebook">Sourcebook ${icon('upRight', 15)}</a>
      </div></aside>
      <div class="dir-content"><p class="dir-status" role="status" aria-live="polite" aria-atomic="true">${esc(statusLine(all, query, family))}</p>
        <div id="dir-results">${resultsMarkup(all, query, family)}</div>
      </div>
    </div>
  </div>`;
}

export function bindMethodDirectory(root: HTMLElement) {
  const page = root.matches('[data-method-directory]')
    ? root
    : root.querySelector<HTMLElement>('[data-method-directory]');
  if (!page || page.dataset.bound) return;
  page.dataset.bound = 'true';
  const input = page.querySelector<HTMLInputElement>('#dir-search')!;
  const status = page.querySelector<HTMLElement>('.dir-status')!;
  const results = page.querySelector<HTMLElement>('#dir-results')!;
  const clear = page.querySelector<HTMLButtonElement>('[data-dir-clear]')!;
  const filters = [...page.querySelectorAll<HTMLButtonElement>('[data-dir-family]')];
  let family = familyFrom(page.dataset.family ?? '');

  function refresh() {
    const all = matches(input.value);
    status.textContent = statusLine(all, input.value, family);
    results.innerHTML = resultsMarkup(all, input.value, family);
    clear.hidden = !input.value;
    page!.dataset.family = family ?? '';
    for (const filter of filters) {
      const name = filter.dataset.dirFamily ?? '';
      filter.setAttribute('aria-pressed', String(name === (family ?? '')));
      filter.querySelector<HTMLElement>('[data-dir-group-count]')!.textContent = String(
        groupCount(all, name),
      );
    }
    const next = directoryUrl(input.value, family);
    if (window.location.hash !== next) window.history.replaceState(window.history.state, '', next);
  }

  input.addEventListener('input', refresh);
  input.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && input.value) {
      event.preventDefault();
      input.value = '';
      refresh();
    }
  });
  page.querySelector('form')!.addEventListener('submit', (event) => {
    event.preventDefault();
    results.querySelector<HTMLElement>('a,button')?.focus();
  });
  page.addEventListener('click', (event) => {
    if (!(event.target instanceof Element)) return;
    const button = event.target.closest<HTMLButtonElement>('button');
    if (!button) return;
    if ('dirFamily' in button.dataset) {
      family = familyFrom(button.dataset.dirFamily ?? '');
      refresh();
    } else if (button === clear || button.dataset.dirReset) {
      if (button.dataset.dirReset === 'all') family = undefined;
      else input.value = '';
      refresh();
      input.focus();
    }
  });
}

export function directorySummary() {
  return `<section class="dir-overview" aria-labelledby="dir-overview-title">
    <header class="dir-overview-heading"><h2 id="dir-overview-title">Method index</h2>
      <a href="#/methods">Browse all ${methodCount(executable.length)} ${icon('arrow', 18)}</a>
    </header>
    <ul class="dir-overview-list" role="list">${workspaceGroups
      .map((group) => {
        const count = groupCount(entries, group);
        return `<li><a href="${directoryUrl('', group)}">
        <span class="dir-overview-family">${esc(group)}</span>
        <span class="dir-overview-desc">${esc(families[group])}</span>
        <span class="dir-overview-count">${count}<span class="sr-only"> ${count === 1 ? 'method' : 'methods'}</span></span>
        ${icon('upRight', 15)}
      </a></li>`;
      })
      .join('')}</ul>
  </section>`;
}
