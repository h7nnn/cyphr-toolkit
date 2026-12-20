// Generate the portable reference from the registered calculation functions.
import { mkdir, writeFile } from 'node:fs/promises';
import { methods, calculate, defaultsFor, workspaceGroups } from '../src/catalog.ts';

const lines = [
  '# CYPHR · 53 research methods',
  '',
  'Edition 3.0.0 · Generated with the shipped decimal engine',
  '',
  'Open Methods and search the title or the short ID. Choose Workspace to edit a construction or Sourcebook to inspect the convention. The first seven chart tools have a separate shorter path in the quick start. Numerology stays outside the 53 market studies.',
  '',
  'The numbers below are teaching examples using each method’s defaults. The first three rows show how to read the result. Use the application to see all rows and trace the remaining steps. “Unassessed” means that the method has no established empirical edge in this register. A source identifies a convention or an inspiration.',
  '',
];
const cell = (x) =>
  String(x ?? '')
    .replaceAll('|', '\\|')
    .replace(/\s+/g, ' ')
    .trim();
let count = 0;
for (const group of workspaceGroups) {
  const members = methods.filter((m) => m.group === group);
  lines.push(
    '## ' + group + ' · ' + members.length,
    '',
    members.map((m) => '[' + m.name + '](#method-' + m.id + ')').join(' · '),
    '',
  );
  for (const m of members) {
    const values = defaultsFor(m.id),
      result = calculate(m.id, values);
    const title = String(++count).padStart(2, '0') + ' · ' + m.name;
    const inputs = m.fields.map((f) => f.label + ' = ' + (values[f.key] || 'automatic')).map(cell);
    lines.push(
      '<a id="method-' + m.id + '"></a>',
      '',
      '### ' + title,
      '',
      '**' + m.id + '** · ' + m.origin + ' · ' + m.version + ' · ' + m.evidence,
      '',
      m.description,
      '',
      m.formula,
      '',
      '**Inputs**',
      '',
      ...(inputs.length
        ? inputs.map((x) => '- ' + (x.length > 180 ? x.slice(0, 178) + '… (full sample in the app)' : x))
        : ['Uses the attached observations.']),
      '',
      '**Worked result** · ' + result.rows.length + ' rows total',
      '',
      '| ' + result.columns.map(cell).join(' | ') + ' |',
      '|' + result.columns.map(() => ' --- ').join('|') + '|',
      ...result.rows.slice(0, 3).map((row) => '| ' + row.map(cell).join(' | ') + ' |'),
      '',
      ...result.steps.slice(0, 2).map((x) => '- ' + cell(x)),
      '',
      '**Source** · ' + m.source,
      '',
      '[Open in CYPHR](https://cyphrlabs.net/#/workspace/' + m.id + ')',
      '',
    );
  }
}
if (count !== 53) throw Error('Review the reference when the market register changes.');
await mkdir('release', { recursive: true });
await writeFile('release/CYPHR-53-Methods.md', lines.join('\n'));
console.log('Prepared ' + count + ' worked research entries.');
