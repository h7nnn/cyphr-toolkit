import { runLive, type LiveJob } from './live-job';
self.onmessage = async (event: MessageEvent<LiveJob>) => {
  try {
    self.postMessage({ sheet: await runLive(event.data) });
  } catch (err) {
    self.postMessage({ error: err instanceof Error ? err.message : 'Calculation failed.' });
  }
};
