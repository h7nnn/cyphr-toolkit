import type { Dataset } from './data';
import type { AnchorOptions } from './anchor-choice';
import type { LegacyImport } from './legacy';
export interface MarketRecord {
  venue: 'Kraken'; symbol: string; minutes: number; anchorStart: string; anchorKnownThrough: string;
  cutoff: string; rule: string; anchorPrice: string; anchorOptions?: AnchorOptions;
}
export interface Study {
  id: string;
  schema: 1;
  name: string;
  method: string;
  created: number;
  updated: number;
  source: 'synthetic' | 'manual' | 'local' | 'market';
  marketRecord?: MarketRecord;
  marketWaiting?: Record<string,string>;
  datasetId: string | null;
  fields: Record<string, string>;
  forms: Record<string, Record<string, string>>;
  projection: 'oblique' | 'plan';
  figureTable: boolean;
  terrainBand?: string;
  showOHLC?: boolean;
  fanSign: 1 | -1;
  zoom: number;
  pan: number;
}
export interface Prefs {
  theme: 'dark' | 'light' | 'system' | 'contrast';
  active?: string;
  advanced?: boolean;
  countBasis?: string;
  exportTheme?: string;
  exportHandle?: string;
}
export const newStudy = (
  name = 'Synthetic index',
  source: Study['source'] = 'synthetic',
): Study => ({
  id: crypto.randomUUID(),
  schema: 1,
  name,
  method: 'rotation',
  created: Date.now(),
  updated: Date.now(),
  source,
  datasetId: null,
  fields: {
    price: '23450',
    angle: '90',
    q: '1',
    m: '1',
    u: '2.50',
    bars: '24',
    tick: '0.05',
    places: '2',
    low: '23000',
    high: '25000',
    date: '2026-10-02',
  },
  forms: {},
  projection: 'oblique',
  figureTable: false,
  fanSign: 1,
  zoom: 1,
  pan: 0,
});
export interface Watch {
  id: string;
  symbol: string;
  manualPrice: string | null;
  lastPrice: string | null;
  updatedAt: number | null;
  feedStatus: string;
}
type Store = 'studies' | 'datasets' | 'settings' | 'history' | 'watchlist' | 'research';
const buckets: Store[] = ['studies', 'datasets', 'settings', 'history', 'watchlist', 'research'];
let opening: Promise<IDBDatabase> | undefined;
export function openDB(): Promise<IDBDatabase> {
  return (opening ??= new Promise((resolve, reject) => {
    const req = indexedDB.open('cyphr-graticule', 1);
    req.onupgradeneeded = () => {
      for (const k of buckets) req.result.createObjectStore(k);
    };
    req.onsuccess = () => {
      req.result.onversionchange = () => {
        req.result.close();
        opening = undefined;
      };
      resolve(req.result);
    };
    req.onerror = () => {
      opening = undefined;
      reject(req.error);
    };
  }));
}
export async function read<T>(bucket: Store, key: string): Promise<T | undefined> {
  const db = await openDB();
  return new Promise((res, rej) => {
    const r = db.transaction(bucket).objectStore(bucket).get(key);
    r.onsuccess = () => res(r.result);
    r.onerror = () => rej(r.error);
  });
}
export async function list<T>(bucket: Store): Promise<T[]> {
  const db = await openDB();
  return new Promise((res, rej) => {
    const r = db.transaction(bucket).objectStore(bucket).getAll();
    r.onsuccess = () => res(r.result);
    r.onerror = () => rej(r.error);
  });
}
type Change = { bucket: Store; key: string; value?: unknown; remove?: boolean };
export async function commit(changes: Change[]) {
  if (!changes.length) return;
  const snapshot = structuredClone(changes);
  const db = await openDB();
  return new Promise<void>((res, rej) => {
    const tx = db.transaction([...new Set(snapshot.map((c) => c.bucket))], 'readwrite');
    for (const c of snapshot) {
      const store = tx.objectStore(c.bucket);
      if (c.remove) store.delete(c.key);
      else store.put(c.value, c.key);
    }
    tx.oncomplete = () => res();
    tx.onabort = tx.onerror = () =>
      rej(tx.error ?? new Error('Local storage could not complete the save.'));
  });
}
export function saveStudy(study: Study, dataset?: Dataset) {
  return commit([
    { bucket: 'studies', key: study.id, value: study },
    ...(dataset ? [{ bucket: 'datasets' as const, key: dataset.id, value: dataset }] : []),
  ]);
}
export async function migrate(records: LegacyImport) {
  const db = await openDB();
  return new Promise<void>((res, rej) => {
    const tx = db.transaction(['history', 'watchlist', 'settings'], 'readwrite');
    const prefs = tx.objectStore('settings');
    const existing = prefs.get('preferences');
    existing.onsuccess = () => {
      const current = existing.result ?? {};
      prefs.put({ ...records.preferences, ...current }, 'preferences');
    };
    for (const row of records.history) tx.objectStore('history').put(row, row.id);
    for (const row of records.watchlist) tx.objectStore('watchlist').put(row, row.id);
    prefs.put(records.backup, 'legacy-backup');
    tx.oncomplete = () => res();
    tx.onerror = tx.onabort = () => rej(tx.error ?? new Error('Migration interrupted.'));
  });
}
export function updatePref(key: keyof Prefs, value: unknown) {
  return openDB().then(
    (db) =>
      new Promise<void>((res, rej) => {
        const tx = db.transaction('settings', 'readwrite');
        const s = tx.objectStore('settings');
        const r = s.get('preferences');
        r.onsuccess = () => s.put({ ...r.result, [key]: value }, 'preferences');
        tx.oncomplete = () => res();
        tx.onerror = tx.onabort = () => rej(tx.error);
      }),
  );
}
