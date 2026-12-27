import { cardCanvas } from './card-art';
import { download, esc, icon } from './html';
import {
  hasFigure,
  hasRows,
  pageIndex,
  pageSize,
  tableView,
  type Card,
  type CardShape,
  type CardOptions,
} from './card-model';

export type { Card, CardShape, CardOptions } from './card-model';

export async function renderCard(card: Card, shape: CardShape, options: CardOptions = {}) {
  const canvas = await cardCanvas(card, shape, options);
  try {
    return await new Promise<Blob>((res, rej) =>
      canvas.toBlob((b) => (b ? res(b) : rej(Error('Image export failed.'))), 'image/png'),
    );
  } finally {
    canvas.width = canvas.height = 0;
  }
}

function save(card: Card, shape: CardShape, options: CardOptions, blob: Blob) {
  const table = tableView(card, options);
  const page =
    table && (card.rows?.length ?? 0) > pageSize(card, shape)
      ? '-p' + (pageIndex(card, shape, options) + 1)
      : '';
  download(
    [card.filename, options.theme ?? 'atelier', table ? 'table' : 'chart', shape + page].join('-') +
      '.png',
    blob,
  );
}
export async function saveCard(card: Card, shape: CardShape = 'landscape') {
  save(card, shape, {}, await renderCard(card, shape));
}

export function previewCard(card: Card, initial: CardShape, onClose?: () => void) {
  const dialog = document.createElement('dialog');
  dialog.className = 'export-dialog';
  dialog.setAttribute('aria-labelledby', 'export-card-title');
  const previous = document.activeElement;
  dialog.innerHTML = `<header class="dialog-head"><h2 id="export-card-title">Export card</h2><button class="icon-btn" data-x-close aria-label="Close export preview">${icon('close')}</button></header>
  <div class="export-proof"><img alt="${esc([card.title, card.subtitle, card.readingLabel, card.reading, card.unit, card.source].join(' · '))}"></div>
  <div class="export-controls">
    <div class="x-options">
      <div role="group" aria-label="Card theme" class="x-pair"><button data-x-theme="atelier" aria-pressed="true">Atelier</button><button data-x-theme="noir" aria-pressed="false">Noir</button></div>
      <div role="group" aria-label="Card content" class="x-pair" ${hasRows(card) && hasFigure(card) ? '' : 'hidden'}><button data-x-view="table">Table</button><button data-x-view="chart">Chart</button></div>
      <label>Format <select data-x-shape><option value="landscape">Landscape · 3840 × 2160</option><option value="square">Square · 2160 × 2160</option><option value="portrait">Portrait · 2160 × 2700</option></select></label>
      <label>Signature <input data-x-signature placeholder="@handle (optional)" maxlength="32" autocomplete="off" spellcheck="false"></label>
      <div class="x-pages" hidden><button data-x-back aria-label="Previous table page">←</button><span aria-live="polite"></span><button data-x-next aria-label="Next table page">→</button></div>
    </div>
    <div class="x-actions">
      <p class="export-state" role="status"></p>
      <button class="primary-btn" data-x-save disabled>Save PNG ${icon('download', 16)}</button>
      <button class="btn" data-x-copy disabled>Copy PNG</button><button class="btn" data-x-print disabled>Print / PDF</button>
    </div>
  </div>`;
  document.body.append(dialog);
  const button = (key: string) => dialog.querySelector<HTMLButtonElement>('[data-x-' + key + ']')!;
  const field = dialog.querySelector<HTMLSelectElement>('[data-x-shape]')!,
    signature = dialog.querySelector<HTMLInputElement>('[data-x-signature]')!,
    im = dialog.querySelector('img')!,
    pages = dialog.querySelector<HTMLElement>('.x-pages')!,
    state = dialog.querySelector<HTMLElement>('[role=status]')!,
    copy = button('copy');
  copy.hidden = !navigator.clipboard?.write || typeof ClipboardItem === 'undefined';
  const options: CardOptions = { theme: 'atelier', view: tableView(card, {}) ? 'table' : 'chart' };
  let shape = initial,
    blob: Blob | undefined,
    url = '',
    ticket = 0,
    timer = 0;
  const actions = [button('print'), button('save'), copy];
  function refresh(delay = 0) {
    const own = ++ticket;
    clearTimeout(timer);
    blob = undefined;
    actions.forEach((b) => (b.disabled = true));
    dialog.querySelectorAll<HTMLButtonElement>('[data-x-theme],[data-x-view]').forEach((b) => {
      b.setAttribute(
        'aria-pressed',
        String(b.dataset.xTheme === options.theme || b.dataset.xView === options.view),
      );
    });
    const page = pageIndex(card, shape, options),
      total = Math.ceil((card.rows?.length ?? 0) / pageSize(card, shape));
    pages.hidden = options.view !== 'table' || total <= 1;
    pages.querySelector('span')!.textContent = 'Page ' + (page + 1) + ' / ' + total;
    button('back').disabled = page === 0;
    button('next').disabled = page >= total - 1;
    document.body.dataset.cardPrint = shape;
    state.textContent = 'Preparing image…';
    im.setAttribute('aria-busy', 'true');
    timer = window.setTimeout(async () => {
      try {
        const result = await renderCard(card, shape, { ...options });
        if (own !== ticket || !dialog.open) return;
        if (url) URL.revokeObjectURL(url);
        url = URL.createObjectURL(result);
        im.src = url;
        await im.decode();
        if (own !== ticket || !dialog.open) return;
        blob = result;
        actions.forEach((b) => (b.disabled = false));
        im.removeAttribute('aria-busy');
        state.textContent = '';
      } catch (e) {
        if (own === ticket && dialog.open) {
          im.removeAttribute('src');
          state.textContent = e instanceof Error ? e.message : 'Could not create this image.';
        }
      }
    }, delay);
  }
  field.value = initial;
  field.onchange = () => {
    shape = field.value as CardShape;
    options.page = undefined;
    refresh();
  };
  signature.oninput = () => {
    options.signature = signature.value.trim();
    refresh(220);
  };
  dialog.querySelectorAll<HTMLButtonElement>('[data-x-theme]').forEach(
    (b) =>
      (b.onclick = () => {
        options.theme = b.dataset.xTheme as CardOptions['theme'];
        refresh();
      }),
  );
  dialog.querySelectorAll<HTMLButtonElement>('[data-x-view]').forEach(
    (b) =>
      (b.onclick = () => {
        options.view = b.dataset.xView as CardOptions['view'];
        refresh();
      }),
  );
  for (const [key, step] of [
    ['back', -1],
    ['next', 1],
  ] as const)
    button(key).onclick = () => {
      options.page = pageIndex(card, shape, options) + step;
      refresh();
    };
  button('close').onclick = () => dialog.close();
  button('print').onclick = () => {
    if (blob) window.print();
  };
  button('save').onclick = () => {
    if (blob) save(card, shape, options, blob);
  };
  copy.onclick = async () => {
    if (!blob) return;
    const own = ticket;
    try {
      await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
      if (own === ticket) state.textContent = 'PNG copied.';
    } catch {
      if (own === ticket) state.textContent = 'Clipboard blocked. Use Save PNG.';
    }
  };
  const leave = () => dialog.close();
  window.addEventListener('hashchange', leave);
  dialog.addEventListener(
    'close',
    () => {
      clearTimeout(timer);
      ticket++;
      window.removeEventListener('hashchange', leave);
      if (url) URL.revokeObjectURL(url);
      dialog.remove();
      delete document.body.dataset.cardPrint;
      if (previous instanceof HTMLElement && previous.isConnected) previous.focus();
      onClose?.();
    },
    { once: true },
  );
  dialog.showModal();
  refresh();
  return dialog;
}
