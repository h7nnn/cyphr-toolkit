// One continuous square turn. Shared by masthead and export sheets.
export const brandImage =
  'data:image/svg+xml,' +
  encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 40 40" width="320" height="320"><path fill="none" stroke="#62ffd4" stroke-width="5.1" d="M39 37H3V3h34v25H12V12h16v7h-7"/></svg>',
  );
import { signed } from './core';
export const esc = (s: unknown) =>
  String(s ?? '').replace(
    /[&<>"']/g,
    (x) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[x]!,
  );
export function grouped(value: unknown) {
  const s = String(value ?? 'N/A');
  if (!/^-?\d+(?:\.\d+)?$/.test(s)) return s;
  const [w, f] = s.split('.');
  return w.replace(/\B(?=(\d{3})+(?!\d))/g, ',') + (f === undefined ? '' : '.' + f);
}
export function angleText(a: string | number) {
  return signed(a) + '°';
}
const paths: Record<string, string> = {
  search: '<circle cx="10" cy="10" r="6"/><path d="m15 15 5 5"/>',
  settings:
    '<path d="M3 7h6m4 0h8M3 17h11m4 0h3"/><circle cx="11" cy="7" r="2"/><circle cx="16" cy="17" r="2"/>',
  upRight: '<path d="M5 19 18 6M7 6h11v11"/>',
  arrow: '<path d="M4 12h15m-6-6 6 6-6 6"/>',
  chev: '<path d="m6 9 6 6 6-6"/>',
  left: '<path d="m14 5-7 7 7 7"/>',
  right: '<path d="m9 5 7 7-7 7"/>',
  plus: '<path d="M12 4v16M4 12h16"/>',
  minus: '<path d="M4 12h16"/>',
  close: '<path d="m6 6 12 12M18 6 6 18"/>',
  target: '<circle cx="12" cy="12" r="7"/><path d="M12 1v6m0 10v6M1 12h6m10 0h6"/>',
  dial: '<circle cx="12" cy="12" r="8"/><path d="m12 12 5-5m-12 5h2m5-7v2"/>',
  fan: '<path d="M3 4v16h18M4 19 17 3M4 19 21 8M4 19l17-5"/>',
  grid: '<rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/><rect x="14" y="14" width="7" height="7"/>',
  book: '<path d="M3 5c3-1 6-1 9 1 3-2 6-2 9-1v14c-3-1-6-1-9 1-3-2-6-2-9-1zM12 6v14"/>',
  plate: '<path d="M5 2h10l4 4v16H5zM14 2v5h5M8 13h8m-8 4h6"/>',
  evidence: '<path d="M3 20h18M5 16v-4m5 4V6m5 10v-7m5 7V3"/>',
  home: '<path d="m2 11 10-8 10 8m-17-1v11h14V10"/>',
  check: '<path d="m4 12 5 5L20 6"/>',
  download: '<path d="M12 3v12m-5-5 5 5 5-5M4 16v5h16v-5"/>',
  upload: '<path d="M12 16V4m-5 5 5-5 5 5M4 16v5h16v-5"/>',
  layers: '<path d="m12 3 10 5-10 5L2 8zM2 12l10 5 10-5M2 16l10 5 10-5"/>',
  table: '<rect x="2" y="4" width="20" height="16"/><path d="M2 9h20M8 4v16m-6-6h20"/>',
  print: '<path d="M6 9V3h12v6m0 7h3V9H3v7h3"/><path d="M6 14h12v7H6z"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 6v6l4 3"/>',
  folder: '<path d="M2 5h7l2 3h11v12H2z"/>',
  cross: '<path d="M4 12h16M12 4v16"/><circle cx="12" cy="12" r="3"/>',
};
export function icon(name: string, size = 18) {
  return `<svg aria-hidden="true" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round">${paths[name] || paths.grid}</svg>`;
}
export const mark = (height = 32) =>
  `<img class="brandmark" src="${brandImage}" alt="" width="${height}" height="${height}" />`;
export function table(columns: string[], rows: string[][], caption: string) {
  return `<div class="table-scroll" role="region" tabindex="0" aria-label="${esc(caption)}"><table><caption class="sr-only">${esc(caption)}</caption><thead><tr>${columns.map((x) => `<th scope="col">${esc(x)}</th>`).join('')}</tr></thead><tbody>${rows.map((row) => `<tr>${row.map((x, i) => (i ? `<td>${esc(x)}</td>` : `<th scope="row">${esc(x)}</th>`)).join('')}</tr>`).join('')}</tbody></table></div>`;
}
export function download(name: string, body: Blob | string, type = 'application/json') {
  const href = URL.createObjectURL(body instanceof Blob ? body : new Blob([body], { type }));
  const a = document.createElement('a');
  a.download = name;
  a.href = href;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(href), 30_000);
}
function csvCell(value: unknown) {
  const text = String(value ?? '');
  const numeric = /^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?$/.test(text.trim());
  // A spreadsheet interprets formulas even inside a quoted CSV cell.
  const protectedText = !numeric && /^(?:[\t\r\n]|\s*[=+@-])/.test(text) ? "'" + text : text;
  return '"' + protectedText.replace(/"/g, '""') + '"';
}
export function csv(rows: unknown[][]) {
  return rows.map((row) => row.map(csvCell).join(',')).join('\r\n');
}
export const prettyDate = (v: number) =>
  new Intl.DateTimeFormat('en', { month: 'short', day: 'numeric', year: 'numeric' }).format(v);
