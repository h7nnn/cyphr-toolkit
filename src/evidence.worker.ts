import {
  createFixture,
  createWalkForward,
  runFromRecord,
  type EvidenceDatasetInput,
  type ReplaySettings,
} from './evidence';

export type EvidenceJob =
  | { type: 'fixture'; mode: 'reversed' | 'tie' }
  | { type: 'walk'; dataset: EvidenceDatasetInput; settings: ReplaySettings }
  | { type: 'rerun'; record: unknown };

self.onmessage = async (event: MessageEvent<EvidenceJob>) => {
  try {
    const job = event.data;
    const record =
      job.type === 'fixture'
        ? await createFixture(job.mode)
        : job.type === 'walk'
          ? await createWalkForward(job.dataset, job.settings)
          : await runFromRecord(job.record);
    self.postMessage({ record });
  } catch (error) {
    self.postMessage({
      error: error instanceof Error ? error.message : 'Could not run this experiment.',
    });
  }
};
