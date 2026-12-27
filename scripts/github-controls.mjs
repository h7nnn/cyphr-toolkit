// Run locally with GitHub CLI. No credentials are accepted on the command line.
// Read-only by default. Does not change collaborators, main, or any existing rule.
import { spawnSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';

const repository = 'h7nnn/cyphr-toolkit';
const protection = {
  name: 'Protect version tags',
  target: 'tag',
  enforcement: 'active',
  conditions: { ref_name: { include: ['refs/tags/v*'], exclude: [] } },
  rules: [{ type: 'deletion' }, { type: 'update' }],
};

function github(path, method = 'GET', body) {
  const result = spawnSync(
    'gh',
    [
      'api',
      '--hostname',
      'github.com',
      '--method',
      method,
      'repos/' + repository + path,
      ...(body ? ['--input', '-'] : []),
    ],
    { encoding: 'utf8', input: body ? JSON.stringify(body) : undefined },
  );
  if (result.error) throw Error('GitHub CLI is required.');
  if (result.status !== 0) {
    const code = result.stderr.match(/HTTP (\d+)/)?.[1];
    // GitHub documents 404 for disabled immutability. A 403 is never a negative result.
    if (method === 'GET' && path === '/immutable-releases' && code === '404') return { enabled: false };
    throw Error(
      method +
        ' ' +
        path +
        ' failed' +
        (code ? ' (HTTP ' + code + ')' : '') +
        '. Use an owner-authorized GitHub CLI session with repository Administration permission.',
    );
  }
  return result.stdout.trim() ? JSON.parse(result.stdout) : null;
}

function inspect(api) {
  const settings = api('/immutable-releases');
  const list = api('/rulesets?includes_parents=false&per_page=100');
  if (list.length === 100) throw Error('Review the full ruleset inventory before applying.');
  const match = list.find((r) => r.name === protection.name);
  if (match) {
    const detail = api('/rulesets/' + match.id);
    const refs = detail.conditions?.ref_name;
    const active =
      detail.target === 'tag' &&
      detail.enforcement === 'active' &&
      refs?.include?.includes('refs/tags/v*') &&
      !refs.exclude?.length &&
      Array.isArray(detail.bypass_actors) &&
      !detail.bypass_actors.length &&
      protection.rules.every((rule) => detail.rules.some((r) => r.type === rule.type));
    if (!active) throw Error('Review the existing Protect version tags ruleset. It was not modified.');
  }
  return { immutable: settings.enabled === true, tags: Boolean(match) };
}

export function configure(api, apply = false) {
  const info = api('');
  if (info.full_name !== repository || !info.permissions?.admin)
    throw Error('An administrator of ' + repository + ' must run this command.');
  const current = inspect(api);
  if (!apply) return current;
  if (!current.tags) api('/rulesets', 'POST', protection);
  if (!current.immutable) api('/immutable-releases', 'PUT');
  const result = inspect(api);
  if (!result.immutable || !result.tags)
    throw Error('Both settings could not be verified. Check GitHub settings.');
  return result;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    const mode = process.argv[2] ?? '--check';
    if (!['--apply', '--check'].includes(mode) || process.argv.length > 3)
      throw Error('Usage: node scripts/github-controls.mjs [--check | --apply]');
    const status = configure(github, mode === '--apply');
    console.log(repository, status);
    if (!status.immutable || !status.tags) process.exitCode = 1;
  } catch (e) {
    console.error(e.message);
    process.exitCode = 1;
  }
}
