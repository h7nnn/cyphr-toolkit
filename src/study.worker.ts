import { calculate } from './catalog';
self.onmessage = (e) => {
  try {
    self.postMessage({ result: calculate(e.data.id, e.data.values, e.data.context) });
  } catch (err) {
    const error = err as Error & { field?: string };
    self.postMessage({ error: { message: error.message, field: error.field } });
  }
};
