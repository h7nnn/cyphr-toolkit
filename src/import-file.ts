// Both import dialogs use this boundary before checksum, CSV or replay processing.
export const MAX_IMPORT_BYTES = 32 * 1024 * 1024;
export const MAX_IMPORT_BARS = 100_000;
const supported = new Set(['cyphr.study/1', 'cyphr.evidence/1', 'cyphr.atelier-backup', 'cyphr.market-setup/1', 'cyphr.blind-replay/1', 'cyphr.market-review/1']);
const mediaTypes = {
  csv: ['text/csv', 'application/csv', 'text/comma-separated-values', 'application/vnd.ms-excel'],
  json: ['application/json', 'text/json'],
};

type LocalInput =
  | { kind: 'csv'; text: string }
  | { kind: 'json'; payload: Record<string, unknown> };

function parseRecord(text: string): Record<string, unknown> {
  // Bound the shape before JSON.parse allocates objects or recursive checksums touch them.
  let depth = 0, tokens = 0, quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c === '\\') i++;
      else if (c === '"') quoted = false;
    } else if (c === '"') quoted = true;
    else if (c === '[' || c === '{') {
      if (++depth > 64) throw Error('JSON nesting exceeds 64 levels.');
      tokens++;
    } else if (c === ']' || c === '}') depth--;
    else if (c === ',' || c === ':') tokens++;
    if (tokens > 2_000_000) throw Error('The JSON record is too large to process.');
  }
  let value;
  try {
    value = JSON.parse(text);
  } catch {
    throw Error('The selected file contains invalid JSON.');
  }
  if (!value || typeof value !== 'object' || Array.isArray(value) || !supported.has(value.schema))
    throw Error('Unrecognized JSON schema.');
  if(value.schema==='cyphr.market-review/1' && (!Array.isArray(value.bars)||value.bars.length>100))throw Error('A market replay supports up to 100 observed candles.');
  for (const dataset of [value.dataset, value.evidence?.dataset]) {
    if (Array.isArray(dataset?.bars) && dataset.bars.length > MAX_IMPORT_BARS)
      throw Error('A local import supports up to 100,000 bars.');
  }
  return value;
}

export async function readLocalFile(file: File, required?: 'json'): Promise<LocalInput> {
  const suffix = /\.([^.]+)$/.exec(file.name.toLowerCase())?.[1];
  if ((suffix !== 'csv' && suffix !== 'json') || (required && suffix !== required))
    throw Error(required ? 'Choose a .json file.' : 'Choose a .csv or .json file.');
  if (!file.size || file.size > MAX_IMPORT_BYTES)
    throw Error('Choose a nonempty file up to 32 MiB.');
  const mime = file.type.split(';', 1)[0].trim().toLowerCase();
  if (mime && !['application/octet-stream', 'text/plain', ...mediaTypes[suffix]].includes(mime))
    throw Error('The reported file type differs from its extension.');
  let text: string;
  try {
    text = new TextDecoder('utf-8', { fatal: true }).decode(await file.arrayBuffer());
  } catch {
    throw Error('The selected file must be readable UTF-8 text.');
  }
  if (!text.trim() || /[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/.test(text))
    throw Error('Choose a nonempty text file without binary control characters.');
  return suffix === 'csv' ? { kind: 'csv', text } : { kind: 'json', payload: parseRecord(text) };
}
