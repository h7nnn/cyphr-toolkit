import type { CatalogResult, CatalogContext } from './catalog-types';
let worker: Worker | undefined;
let rejectLast: ((error: Error) => void) | undefined;
let turn = 0;
export function cancelJob() {
  turn++;
  worker?.terminate();
  worker = undefined;
  if (rejectLast) {
    rejectLast(new DOMException('Calculation superseded', 'AbortError'));
    rejectLast = undefined;
  }
}
export function catalogJob(
  id: string,
  values: Record<string, string>,
  context: CatalogContext,
): Promise<CatalogResult> {
  cancelJob();
  const ticket = turn;
  return new Promise((resolve, reject) => {
    rejectLast = reject;
    worker = new Worker(new URL('./study.worker.ts', import.meta.url), { type: 'module' });
    const finish = () => {
      worker?.terminate();
      worker = undefined;
      rejectLast = undefined;
    };
    worker.onmessage = (e) => {
      if (ticket !== turn) return;
      finish();
      if (e.data.error) {
        const err = Object.assign(new Error(e.data.error.message), { field: e.data.error.field });
        reject(err);
      } else resolve(e.data.result);
    };
    worker.onerror = () => {
      if (ticket !== turn) return;
      finish();
      reject(new Error('Calculation worker could not complete.'));
    };
    worker.postMessage({ id, values, context });
  });
}
