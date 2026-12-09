import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseOHLC, validateDataset } from '../src/data';
import { newStudy } from '../src/store';
import { snapshot } from '../src/model';
import { portable, reopen } from '../src/exports';
test('identical price bars with different units or adjustment status have independent storage identities', async () => {
  const sample = 'timestamp,open,high,low,close\n2026-10-02T09:00:00Z,100,103,99,102';
  const a = (await parseOHLC(sample, { symbol: 'A', unit: 'points', adjustment: 'unadjusted' }))
    .dataset!;
  const b = (await parseOHLC(sample, { symbol: 'B', unit: 'cents', adjustment: 'adjusted' }))
    .dataset!;
  assert.equal(a.checksum, b.checksum);
  assert.notEqual(a.id, b.id);
  assert.equal((await validateDataset({ ...b, id: a.id })).id, b.id);
});
test('price-only exports have null time coordinates and a fresh copy reproduces the raw calculation', async () => {
  const st = newStudy('Manual', 'manual');
  st.fields.angle = '112.5';
  const output = snapshot(st);
  const file = await portable(st, output);
  assert.equal(file.record.anchorTimestamp, null);
  assert.equal(file.record.calendarId, null);
  assert.equal(file.record.pricePerBar, null);
  assert.ok(!('bars' in output.inputs));
  assert.equal(file.record.display, '23641.81');
  const copy = await reopen(file);
  assert.notEqual(copy.study.id, st.id);
  assert.deepEqual(copy.snapshot.rawRows, output.rawRows);
});

test('only evidence computed on these exact study bars is attached or re-exported',async()=>{
  const {syntheticDataset} = await import('../src/data');
  const {createWalkForward,createFixture} = await import('../src/evidence');
  const {studyEvidence} = await import('../src/study-evidence');
  const data=await syntheticDataset('100',80), st=newStudy('Attached tape','synthetic');
  st.datasetId=data.id;
  const good=await createWalkForward(data,{horizon:4});
  assert.equal(studyEvidence(good,data),good);
  const example=await createFixture('tie');
  assert.equal(studyEvidence(example,data),undefined);
  const altered=structuredClone(good);
  altered.dataset.bars[2].close='1';
  assert.equal(studyEvidence(altered,data),undefined);
  const output=snapshot(st,data);
  assert.equal((await portable(st,output,data,example)).evidence,null);
  const opened=await reopen(await portable(st,output,data,good));
  assert.equal(opened.evidence?.manifestChecksum,good.manifestChecksum);
});
