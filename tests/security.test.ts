import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, writeFile, symlink, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { readLocalFile, MAX_IMPORT_BYTES } from '../src/import-file';
import { parseOHLC, syntheticDataset } from '../src/data';
import { buildIntelligence, buildResearchPrompt } from '../src/intelligence-engine';
import { csv } from '../src/html';
import { plate } from '../src/exports';
import { snapshot } from '../src/model';
import { newStudy } from '../src/store';
import { createFixture } from '../src/evidence';
import { permittedFile, releaseInventory } from '../scripts/release-files.mjs';
import { releaseServer } from '../scripts/serve.mjs';
import { handleArchiveRequest } from '../adapters/readonly.mjs';

const textFile = (name: string, text: BlobPart, type = '') => new File([text], name, { type });

test('local file metadata is checked before the first byte is read', async () => {
  let reads = 0;
  const stub = (name: string, size: number, type = '') => ({
    name, size, type, arrayBuffer: () => { reads++; throw Error('Unexpected read'); },
  }) as unknown as File;
  await assert.rejects(readLocalFile(stub('tape.csv', MAX_IMPORT_BYTES + 1)), /32 MiB/);
  await assert.rejects(readLocalFile(stub('tape.csv', 0)), /nonempty/);
  await assert.rejects(readLocalFile(stub('tape.txt', 10)), /Choose a/);
  await assert.rejects(readLocalFile(stub('tape.csv', 10, 'application/json')), /type/);
  await assert.rejects(readLocalFile(stub('tape.csv', 10), 'json'), /\.json/);
  assert.equal(reads, 0);
});

test('both import paths reject invalid encoding, unsupported schema and excessive nesting', async () => {
  await assert.rejects(readLocalFile(textFile('x.csv', new Uint8Array([255]))), /UTF-8/);
  await assert.rejects(readLocalFile(textFile('x.csv', 'x\0y')), /binary/);
  await assert.rejects(readLocalFile(textFile('x.json', '  ')), /nonempty/);
  await assert.rejects(readLocalFile(textFile('x.json', 'measurements')), /invalid JSON/);
  await assert.rejects(readLocalFile(textFile('x.json', '{"schema":"draft"}')), /schema/);
  await assert.rejects(readLocalFile(textFile('x.json', '['.repeat(65) + ']'.repeat(65))), /nesting/);
  const note = { schema: 'cyphr.atelier-backup', sample: '[ brackets ] " in a label' };
  assert.deepEqual(await readLocalFile(textFile('X.JSON', JSON.stringify(note), 'text/plain'), 'json'),
    { kind: 'json', payload: note });
});

test('CSV columns, rows and diagnostics have independent limits', async () => {
  const header = 'timestamp,open,high,low,close';
  const raw = header + '\n2026-11-02T09:00:00Z,100,101,99,100';
  const file = await readLocalFile(textFile('Tape.CSV', raw, 'text/csv'));
  assert.ok(file.kind === 'csv');
  assert.equal((await parseOHLC(file.text)).validRows, 1);
  assert.match((await parseOHLC('v,'.repeat(129))).errors[0], /columns/);
  assert.match((await parseOHLC(header + '\n' + '0\n'.repeat(100_001))).errors[0], /100,000/);
  const bad = await parseOHLC(header + '\n' + 'short row\n'.repeat(80));
  assert.equal(bad.errors.length, 31);
  assert.match(bad.errors.at(-1)!, /50 additional/);
});

test('research labels round-trip as data inside a fixed number of Markdown blocks', async () => {
  const data = await syntheticDataset('100');
  const label = 'R&D <sample>\n' + String.fromCharCode(96).repeat(3) + '\u2028report';
  const report = buildIntelligence({ ...data, name: label }, 10);
  const prompt = buildResearchPrompt(report);
  const fence = String.fromCharCode(96).repeat(3);
  const blocks = [...prompt.matchAll(new RegExp(fence + 'json\\n([\\s\\S]*?)\\n' + fence, 'g'))];
  assert.equal(blocks.length, report.findings.length + 1);
  assert.equal(JSON.parse(blocks[0][1]).dataset.name, label);
  assert.ok(!prompt.includes('<sample>'));
  assert.equal(JSON.parse(blocks[1][1]).title, report.findings[0].title);
});

test('the plate escapes persisted replay values even when their browser types have changed', async () => {
  const ev = await createFixture('tie');
  const study = newStudy('R&D <sample>', 'manual');
  Object.assign(ev.result, { methodTouches: 'A <sample> & "B"' });
  const html = plate(study, snapshot(study), undefined, ev);
  assert.ok(html.includes('A &lt;sample&gt; &amp; &quot;B&quot;'));
  assert.ok(!html.includes('<sample>'));
});

test('CSV export preserves signed numbers and makes formula-like labels literal', () => {
  assert.equal(csv([['-2.50', '+1e2', '=note', ' @label', '\trow', 'R&D "units"']]),
    '"-2.50","+1e2","\'=note","\' @label","\'\trow","R&D ""units"""');
});

test('release inventory rejects extra source files, debug files and symlinks', async () => {
  for (const name of ['.env', '.git/config', 'study.bak', 'assets/index-12345678.js.map', 'debug', 'docs/notes.md'])
    assert.equal(permittedFile(name), false);
  const dir = await mkdtemp(join(tmpdir(), 'atlas-inventory-'));
  try {
    await writeFile(join(dir, 'index.html'), 'demo');
    assert.deepEqual(await releaseInventory(dir), ['index.html']);
    await writeFile(join(dir, 'backup.txt'), 'sample');
    await assert.rejects(releaseInventory(dir), /Unexpected/);
    await rm(join(dir, 'backup.txt'));
    await symlink(join(dir, 'index.html'), join(dir, 'sw.js'));
    await assert.rejects(releaseInventory(dir), /Unexpected/);
    await assert.rejects(releaseInventory(dir, true), /Unexpected/);
  } finally { await rm(dir, { recursive: true, force: true }); }
});

test('local release server resolves only enumerated files and sets browser security headers', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'atlas-server-'));
  let server;
  try {
    await mkdir(join(dir, 'assets'));
    await writeFile(join(dir, 'index.html'), '<title>Atlas</title>');
    await writeFile(join(dir, 'sw.js'), '// offline');
    server = await releaseServer(dir);
    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
    const base = 'http://127.0.0.1:' + server.address().port;
    const home = await fetch(base + '/');
    assert.equal(home.status, 200);
    assert.equal(home.headers.get('X-Content-Type-Options'), 'nosniff');
    assert.match(home.headers.get('Content-Security-Policy')!, /frame-ancestors 'none'/);
    assert.equal((await fetch(base + '/example.txt')).status, 404);
    assert.equal((await fetch(base, { method: 'POST' })).status, 405);
    await writeFile(join(dir, 'backup.txt'), 'sample');
    assert.equal((await fetch(base + '/backup.txt')).status, 404);
  } finally {
    if (server) await new Promise<void>((resolve) => server.close(() => resolve()));
    await rm(dir, { recursive: true, force: true });
  }
});

test('both host adapters share a closed route set without legacy owner actions', async () => {
  for (const route of ['rules', 'alert', 'admin', 'proxy']) {
    const result = await handleArchiveRequest(new Request('https://atlas.invalid/api/' + route), { CYPHR_ENABLE_READONLY: '1' });
    assert.equal(result.status, 404);
  }
  const write = await handleArchiveRequest(new Request('https://atlas.invalid/api/health', { method: 'POST' }));
  assert.equal(write.status, 405);
});

test('legacy containment closes HTTP handlers and stops the scheduled sender', async () => {
  for (const entry of ['rules', 'alert', 'proxy']) {
    const cf = await import('../adapters/atelier-containment/functions/api/' + entry + '.js');
    const nf = await import('../adapters/atelier-containment/netlify/functions/' + entry + '.mjs');
    assert.equal(cf.onRequest().status, 410);
    assert.equal(nf.default().status, 410);
    assert.equal(nf.config.path, '/api/' + entry);
  }
  const scheduled = await import('../adapters/atelier-containment/netlify/functions/cron-alerts.mjs');
  assert.equal(scheduled.default().status, 204);
});
