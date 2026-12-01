import type { Dataset } from './data';
import { buildIntelligence, type IntelligenceReport } from './intelligence-engine';
import { intelligenceFigure } from './intelligence-figure';

export type IntelligenceReply =
  | { index: number; report: IntelligenceReport; figure: string }
  | { index: number; error: string };

let tape: Dataset | undefined;
self.onmessage = (event: MessageEvent<{ dataset?: Dataset; index: number }>) => {
  const { dataset, index } = event.data;
  if (dataset) tape = dataset;
  let reply: IntelligenceReply;
  try {
    if (!tape) throw Error('The replay worker needs a dataset.');
    reply = {
      index,
      report: buildIntelligence(tape, index),
      figure: intelligenceFigure(tape, index),
    };
  } catch (error) {
    reply = { index, error: error instanceof Error ? error.message : String(error) };
  }
  self.postMessage(reply);
};
