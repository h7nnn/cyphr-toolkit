import { calculate, defaultsFor, getMethod, methods, workspaceGroups } from './catalog';
import type { Method } from './catalog';
import { editionFor, readingsForMethod, sourceEditions, sourceReadings } from './atlas-sources';
import type { SourceReading } from './atlas-sources';
import { syntheticBars } from './data';
import { esc, icon, table } from './html';
import './sourcebook.css';

const edition = 'https://books.google.com/books/about/Truth_of_the_Stock_Tape.html?id=DddbfyuHAuwC';
const pageLink = (image: number) => `https://books.google.com/books?id=DddbfyuHAuwC&pg=PA${image}`;
const outside = (url: string, label: string) =>
  `<a href="${esc(url)}" target="_blank" rel="noopener noreferrer">${esc(label)} ${icon('upRight', 14)}<span class="sr-only"> (opens in a new tab)</span></a>`;

interface HistoricalPlate {
  id: string;
  title: string;
  chart: number;
  page: number;
  image: number;
  textImage: number;
  span: string;
  description: string;
  context: string;
  reading: string;
  method: string;
}

const plates: HistoricalPlate[] = [
  {
    id: 'plate-studebaker',
    title: 'Studebaker weekly high–low',
    chart: 2,
    page: 77,
    image: 77,
    textImage: 76,
    span: '4 September 1920 – 6 January 1923',
    description:
      'The vertical marks give the high and low of each week. Price runs up the left side and dates run along the lower edge.',
    context:
      'On printed p. 76, Gann follows several successive weekly ranges in autumn 1920. The adjoining chart shows those ranges across the longer series.',
    reading:
      'The weekly high–low construction is visible on the page. GRATICULE’s equal divisions of a selected range are a separate mathematical convention.',
    method: 'period-range-chart',
  },
  {
    id: 'plate-new-york-central',
    title: 'New York Central swing chart',
    chart: 5,
    page: 96,
    image: 98,
    textImage: 97,
    span: '1896–1922',
    description:
      'A line joins successive turning points. Years and selected months are written beside the extrema, with price on the left scale.',
    context:
      'On printed p. 95, Gann points the reader to chart 5 and compares lows from different years. The plate on the following printed page connects the selected extremes.',
    reading:
      'This chart documents the historical drawing. GRATICULE’s strict two-close pivot has its own confirmation rule and implementation record.',
    method: 'swing',
  },
];

type Reference = {
  id: string;
  label: string;
  group: string;
  keywords: string;
  method?: Method;
  plate?: HistoricalPlate;
  reading?: SourceReading;
};
type Scope = 'all' | 'sources' | 'methods' | 'plates' | 'doctrine';

function references(): Reference[] {
  const manual = methods
    .filter((m) => m.group !== 'Desk' && m.group !== 'Archive')
    .map((m) => ({
      id: m.id,
      label: m.name,
      group: m.group,
      method: m,
      keywords: [
        m.id,
        m.name,
        m.group,
        m.description,
        m.formula,
        m.source,
        m.origin,
        ...m.aliases,
      ].join(' '),
    }));
  return [
    {
      id: 'research-library',
      label: 'Works and editions',
      group: 'Reading desk',
      keywords:
        'works and editions bibliography authorship coverage historical gann atlas research library',
    },
    ...sourceReadings.map((reading) => {
      const work = editionFor(reading);
      return {
        reading,
        id: reading.id,
        label: reading.title,
        group: 'Historical readings',
        keywords: [
          reading.id,
          reading.subject,
          reading.title,
          reading.locator,
          work.title,
          work.year,
          reading.observation,
          ...reading.methods,
        ].join(' '),
      };
    }),
    ...manual,
    ...plates.map((p) => ({
      id: p.id,
      label: p.title,
      group: 'Historical plates',
      plate: p,
      keywords: [
        p.title,
        'W. D. Gann 1923 Truth of the Stock Tape primary historical plate',
        p.span,
        `p. ${p.page}`,
        `chart ${p.chart}`,
      ].join(' '),
    })),
    {
      id: 'proposed-grids',
      label: 'Proposed grid conventions',
      group: 'Source pending',
      keywords:
        'Source pending proposed grid conventions Square of 4 Square of 52 Square of 90 Murrey frame selection',
    },
  ];
}

const fold = (value: string) =>
  value.normalize('NFKD').toLowerCase().replace(/[-–×]/g, ' ').replace(/\s+/g, ' ').trim();
const entryAction = (id: string, label: string) =>
  `<button type="button" class="sb-action" data-open-method="${esc(id)}">${esc(label)} ${icon('arrow', 17)}</button>`;
const fact = (term: string, definition: string) =>
  `<div><dt>${esc(term)}</dt><dd>${esc(definition)}</dd></div>`;

const jump = (id: string, label: string) =>
  `<button class="sb-reading-link" type="button" data-jump-ref="${esc(id)}">${esc(label)} ${icon('arrow', 16)}</button>`;

function libraryArticle(): string {
  const editions = sourceEditions.map((edition) => {
    const readings = sourceReadings.filter((source) => source.edition === edition.id);
    return `<section class="sb-work"><div class="sb-year">${esc(edition.year)}</div><div>
      <h3>${esc(edition.title)}</h3><p>${esc(edition.copy)}</p>
      <ul>${readings.map((source) => `<li>${jump(source.id, source.subject)}</li>`).join('')}</ul>
      ${outside(edition.url, 'Edition record')}</div></section>`;
  });
  return `<div class="sb-register"><span>Reading desk</span><span>W. D. Gann</span></div>
    <h2 tabindex="-1">Works and editions</h2><p class="sb-lead">Trace a chart, a calculation or a rule to the printing used here.</p>
    <div class="sb-works">${editions.join('')}</div>
    <section class="sb-scope-note"><h3>What the records cover</h3>
      <p>Published examples cover price, elapsed time, recorded volume and chart construction. The selected instrument supplies the precise inputs, comparison window and equal-value rules used by this edition.</p>
      <p>The continuous Square of Nine, confluence score and matched-control replay have their own construction records. Named grids with unresolved orientation or frame rules are listed separately.</p>
      ${jump('doctrine', 'Compare square-root conventions')} ${jump('proposed-grids', 'See unresolved grids')}</section>`;
}

function historicalArticle(source: SourceReading): string {
  const edition = editionFor(source);
  const actions = source.methods.map((id) => getMethod(id)).filter((m): m is Method => !!m);
  return `<div class="sb-register"><span>${esc(source.subject)}</span><span>${esc(edition.year)}</span></div>
    <h2 tabindex="-1">${esc(source.title)}</h2>
    <p class="sb-lead sb-imprint"><cite>${esc(edition.title)}</cite><br>${esc(source.locator)}</p>
    <div class="sb-reading-body"><section><h3>In the source</h3><p>${esc(source.observation)}</p></section>
    <section><h3>In the toolkit</h3><p>${esc(source.convention)}</p></section>
    <section class="sb-check"><h3>Reproduction check</h3><p>${esc(source.check)}</p></section></div>
    <div class="sb-links"><span class="sb-access">${esc(source.access)}</span>${source.links.map((link) => outside(link.url, link.label)).join('')}</div>
    <div class="sb-open">${actions.map((m) => entryAction(m.id, m.name)).join('')}</div>`;
}

function workingInputs(m: Method): string {
  const fields = m.fields.map((f) => [
    f.label,
    f.default || 'Optional',
    f.options?.join(' / ') ||
      (f.type === 'textarea' ? 'Local series' : f.type === 'date' ? 'Civil date' : 'Visible input'),
  ]);
  return fields.length
    ? `<details class="sb-detail"><summary>Inputs and defaults</summary>${table(['Field', 'Initial value', 'Accepted input'], fields, `${m.name} input conventions`)}</details>`
    : '';
}

function doctrine(): string {
  const answer = calculate('doctrine', { price: '100' });
  const step = answer.rows[0],
    turn = answer.rows[1];
  const old = getMethod('sq9')!,
    modern = getMethod('rotation')!;
  return `<div class="sb-comparison" aria-label="Two constructions at 100 points">
    <div><span>One integer root step</span><strong>${esc(step[3])}<small>points</small></strong><code>(10 + 1)²</code></div>
    <div><span>One positive full turn</span><strong>${esc(turn[3])}<small>points</small></strong><code>(10 + 360/180)²</code></div>
    </div><p class="sb-prose">At an anchor of 100 points the base root is 10. With unit quote scale and multiplier, each 180° advances the root by one. The two labels therefore describe displacements of +1 and +2.</p>
    ${table(['Convention', 'Executable source', 'Root shift', 'Constructed level · points'], answer.rows, 'Root-step comparison worked comparison')}
    <dl class="sb-facts">${fact('Integer-step source', old.source)}${fact('Continuous-turn source', modern.source)}${fact('Implementation', modern.author)}${fact('Evidence status', 'Mathematical example')}</dl>`;
}

function methodArticle(m: Method): string {
  if (m.id === 'doctrine') {
    return `<div class="sb-register"><span>Method comparison</span><span>v${esc(m.version)}</span></div>
      <h2 tabindex="-1">${esc(m.name)}</h2><p class="sb-lead">What does a full step mean at 100 points?</p>${doctrine()}
      ${entryAction(m.id, 'Open comparison')}`;
  }
  return `<div class="sb-register"><span>${esc(m.group)} / Method</span><span>v${esc(m.version)}</span></div>
    <h2 tabindex="-1">${esc(m.name)}</h2><p class="sb-lead">${esc(m.description)}</p>
    <div class="sb-formula"><span>Executable convention</span><code>${esc(m.formula)}</code></div>
    <dl class="sb-facts">${fact('Origin', m.origin)}${fact('Evidence status', m.evidence)}${fact('Source locator', m.source)}${fact('Implementation', m.author)}</dl>
    ${m.id === 'fan' ? `<p class="sb-citation">Chart scale reference · ${outside('https://www.tradingview.com/support/solutions/43000518151-gann-fan-drawing-tool/', 'Gann fan scale convention')}</p>` : ''}
    ${
      readingsForMethod(m.id).length
        ? `<section class="sb-related"><h3>Historical readings</h3>${readingsForMethod(m.id)
            .map((source) => jump(source.id, source.title))
            .join('')}</section>`
        : ''
    }
    ${workingInputs(m)}
    <details class="sb-detail" data-example="${esc(m.id)}"><summary>Worked example</summary><div class="sb-example"></div></details>
    ${entryAction(m.id, 'Open instrument')}`;
}

function plateArticle(p: HistoricalPlate): string {
  const related = getMethod(p.method)!;
  return `<div class="sb-register"><span>Historical plate</span><span>Chart ${p.chart} / p. ${p.page}</span></div>
    <h2 tabindex="-1">${esc(p.title)}</h2><p class="sb-lead">${esc(p.span)}</p>
    <div class="sb-formula sb-book"><span>Checked edition</span><strong>Truth of the Stock Tape</strong><p>W. D. Gann · Financial Guardian Publishing Company · 1923</p></div>
    <h3>Reading the plate</h3><p class="sb-prose">${esc(p.description)}</p><p class="sb-prose">${esc(p.context)}</p>
    <dl class="sb-facts">${fact('Origin', 'Gann primary · historical chart')}${fact('Printed locator', `Chart ${p.chart}, page ${p.page}`)}${fact('Edition copy', 'University of Georgia Libraries')}${fact('Empirical evidence', 'Unassessed')}</dl>
    <p class="sb-prose">${esc(p.reading)}</p><div class="sb-links">${outside(pageLink(p.image), `Plate, printed p. ${p.page}`)}${outside(pageLink(p.textImage), `Text, printed p. ${p.page - 1}`)}${outside(edition, 'Edition record')}</div>
    ${entryAction(related.id, `Open ${related.name}`)}`;
}

function proposedArticle(): string {
  return `<div class="sb-register"><span>Source pending</span><span>Research notes</span></div>
    <h2 tabindex="-1">Proposed grid conventions</h2><p class="sb-lead">These named variants require an edition, a convention, and an independently reproducible worked construction.</p>
    ${table(
      ['Proposed name', 'Open specification'],
      [
        ['Square of 4', 'Numbering, orientation, and a worked frame'],
        ['Square of 52', 'Numbering, orientation, units, and a worked frame'],
        ['Square of 90', 'Numbering, orientation, units, and a worked frame'],
        ['Murrey variants', 'Frame-selection rule, divisions, and a worked interval'],
      ],
      'Proposed methods awaiting a reproducible source',
    )}
    <p class="sb-prose">The configurable square grid accepts explicit price, time, scale, and division inputs.</p>${entryAction('square-grid', 'Open configurable square grid')}`;
}

function workedExample(container: Element, id: string): void {
  const example = container.querySelector('.sb-example');
  if (!example || example.childNodes.length) return;
  try {
    const inputs = defaultsFor(id);
    const result = calculate(id, inputs, {
      bars: syntheticBars('23450', 64),
      datasetId: 'sourcebook-example',
      symbol: 'SYNTH',
      zone: 'UTC',
    });
    const limit = 8;
    const label =
      result.rows.length > limit
        ? `First ${limit} of ${result.rows.length} rows`
        : `${result.rows.length} result rows`;
    example.innerHTML = `<p class="sb-caption">Synthetic example · ${esc(label)}</p>
      <ol>${result.steps.map((s) => `<li>${esc(s)}</li>`).join('')}</ol>${table(result.columns, result.rows.slice(0, limit), 'Worked construction using the displayed defaults')}`;
  } catch (err) {
    example.innerHTML = `<p class="sb-prose">The selected case needs additional input. ${esc(err instanceof Error ? err.message : '')}</p>`;
  }
}

function inScope(r: Reference, scope: Scope) {
  return (
    scope === 'all' ||
    (scope === 'sources' && (!!r.reading || r.id === 'research-library')) ||
    (scope === 'methods' && !!r.method) ||
    (scope === 'plates' && !!r.plate) ||
    (scope === 'doctrine' && r.id === 'doctrine')
  );
}

export function mountSourcebook(
  root: HTMLElement,
  openMethod: (id: string) => void,
  query = '',
): void {
  const records = references();
  let scope: Scope = 'all';
  const initial = records.find((record) => record.id === query)?.id || getMethod(query)?.id;
  let selected = initial || 'research-library';
  root.innerHTML = `<section class="sb-shell" aria-labelledby="sb-title">
    <header class="page-title page-head sb-heading"><div><h1 id="sb-title">Sourcebook</h1><p>Printed sources, chart readings and executable conventions.</p></div></header>
    <div class="sb-layout"><aside class="sb-index" aria-label="Reference index">
      <label class="sb-search-label" for="sb-search">Find a reference</label>
      <div class="sb-search">${icon('search', 18)}<input id="sb-search" type="search" autocomplete="off" spellcheck="false" placeholder="Subject, title, formula or page" value="${esc(initial ? '' : query)}"></div>
      <div class="sb-scopes" role="group" aria-label="Reference collection">
        ${(
          [
            ['all', 'All records'],
            ['sources', 'Source readings'],
            ['methods', 'Methods'],
            ['plates', 'Historical plates'],
            ['doctrine', 'Root-step comparison'],
          ] as const
        )
          .map(
            ([key, name]) =>
              `<button type="button" data-scope="${key}" aria-pressed="${key === scope}">${name}</button>`,
          )
          .join('')}
      </div><div class="sb-index-caption" role="status" aria-live="polite"></div>
      <p id="sb-keys" class="sr-only">Use the arrow keys to browse references. Press Enter to read a reference.</p>
      <div class="sb-list" role="group" aria-label="Reference list" aria-describedby="sb-keys"></div>
    </aside><article class="sb-paper" aria-label="Selected reference"></article></div></section>`;
  const shell = root.querySelector<HTMLElement>('.sb-shell')!;
  const search = shell.querySelector<HTMLInputElement>('#sb-search')!;
  const list = shell.querySelector<HTMLElement>('.sb-list')!;
  const paper = shell.querySelector<HTMLElement>('.sb-paper')!;
  const caption = shell.querySelector<HTMLElement>('.sb-index-caption')!;
  function refresh(focusReading = false) {
    const terms = fold(search.value).split(' ').filter(Boolean);
    const visible = records.filter(
      (r) => inScope(r, scope) && terms.every((t) => fold(r.keywords).includes(t)),
    );
    if (!visible.some((r) => r.id === selected)) selected = visible[0]?.id || '';
    const groups = [
      'Reading desk',
      'Historical readings',
      'Historical plates',
      ...workspaceGroups,
      'Source pending',
    ];
    list.innerHTML = groups
      .map((group) => {
        const matches = visible.filter((r) => r.group === group);
        return matches.length
          ? `<section><h2>${esc(group)}</h2>${matches
              .map(
                (
                  r,
                ) => `<button type="button" data-ref="${esc(r.id)}" aria-pressed="${r.id === selected}" tabindex="${r.id === selected ? 0 : -1}">
        <span>${esc(r.label)}</span>${icon('right', 15)}</button>`,
              )
              .join('')}</section>`
          : '';
      })
      .join('');
    caption.textContent = `${visible.length} ${visible.length === 1 ? 'reference' : 'references'}`;
    const record = visible.find((r) => r.id === selected);
    if (!record) {
      paper.innerHTML =
        '<h2 tabindex="-1">No matching references</h2><p class="sb-lead">Try a method name, historical chart title, or printed page.</p><button type="button" class="sb-action" data-clear>Clear filters</button>';
      return;
    }
    let article: string;
    if (record.id === 'research-library') article = libraryArticle();
    else if (record.reading) article = historicalArticle(record.reading);
    else if (record.plate) article = plateArticle(record.plate);
    else if (record.method) article = methodArticle(record.method);
    else article = proposedArticle();
    paper.innerHTML =
      article + '<button class="sb-back" type="button" data-return-index>Return to index</button>';
    const details = paper.querySelector<HTMLDetailsElement>('[data-example]');
    if (details)
      details.addEventListener('toggle', () => {
        if (details.open) workedExample(details, record.id);
      });
    if (focusReading) {
      const title = paper.querySelector<HTMLElement>('h2');
      title?.focus({ preventScroll: true });
      if (window.matchMedia('(max-width: 760px)').matches)
        title?.scrollIntoView({ block: 'start' });
    }
  }

  search.addEventListener('input', () => refresh());
  list.addEventListener('keydown', (event) => {
    const current = (event.target as Element).closest<HTMLButtonElement>('[data-ref]');
    if (!current) return;
    const buttons = Array.from(list.querySelectorAll<HTMLButtonElement>('[data-ref]'));
    const position = buttons.indexOf(current);
    let next: number;
    if (event.key === 'ArrowDown') next = Math.min(position + 1, buttons.length - 1);
    else if (event.key === 'ArrowUp') next = Math.max(position - 1, 0);
    else if (event.key === 'Home') next = 0;
    else if (event.key === 'End') next = buttons.length - 1;
    else return;
    event.preventDefault();
    current.tabIndex = -1;
    buttons[next].tabIndex = 0;
    buttons[next].focus();
  });
  function selectRecord(id: string, clearFilters: boolean) {
    if (clearFilters) {
      scope = 'all';
      search.value = '';
      shell
        .querySelectorAll<HTMLButtonElement>('[data-scope]')
        .forEach((button) =>
          button.setAttribute('aria-pressed', String(button.dataset.scope === scope)),
        );
    }
    selected = id;
    refresh(true);
    if (location.hash.startsWith('#/sourcebook')) {
      window.history.replaceState(null, '', '#/sourcebook/' + encodeURIComponent(id));
    }
  }
  shell.addEventListener('click', (event) => {
    const el = (event.target as Element).closest<HTMLButtonElement>('button');
    if (!el) return;
    if (el.dataset.scope || el.hasAttribute('data-clear')) {
      scope = (el.dataset.scope || 'all') as Scope;
      if (scope === 'doctrine') selected = 'doctrine';
      search.value = '';
      shell
        .querySelectorAll<HTMLButtonElement>('[data-scope]')
        .forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.scope === scope)));
      refresh();
      if (el.hasAttribute('data-clear')) search.focus();
    } else if (el.dataset.ref || el.dataset.jumpRef) {
      selectRecord(el.dataset.jumpRef || el.dataset.ref!, !!el.dataset.jumpRef);
    } else if (el.dataset.openMethod) {
      openMethod(el.dataset.openMethod);
    } else if (el.hasAttribute('data-return-index')) {
      search.focus();
    }
  });
  refresh();
}
