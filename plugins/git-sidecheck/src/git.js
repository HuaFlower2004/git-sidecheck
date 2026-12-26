import { execFileSync } from 'node:child_process';
import { basename, resolve, relative, sep } from 'node:path';
import { parseLineage, parseStatus, traceNames } from './lineage.js';

const split = (text) => text.split('\0').filter(Boolean);
const hash = /^([a-f0-9]{40}|[a-f0-9]{64})$/;

// With --format=%x00%H -z, the empty NUL field introduces a commit.
// Git inserts a single LF before the first filename. Preserve all other bytes.
export function parseHistory(text) {
  const parts = text.split('\0'),
    history = [];
  let row;
  for (let i = 0; i < parts.length - 1; i++) {
    const part = parts[i];
    if (!part) {
      const id = parts[++i];
      if (!hash.test(id)) throw Error('Unexpected git log format.');
      row = { id, files: [] };
      history.push(row);
    } else {
      if (!row) throw Error('Missing commit boundary.');
      row.files.push(!row.files.length ? part.replace(/^\n/, '') : part);
    }
  }
  return history;
}

export function collect({
  repo = '.',
  limit = 500,
  base,
  staged = false,
  file = [],
  follow = false,
} = {}) {
  if (!Number.isInteger(limit) || limit < 1 || limit > 5000)
    throw Error('History limit must be 1..5000.');
  if ([!!base, staged, !!file.length].filter(Boolean).length > 1)
    throw Error('Choose only one of --staged, --base, or --file.');
  let cwd = resolve(repo);
  function git(...args) {
    try {
      return execFileSync(
        'git',
        [
          '--no-pager',
          '--no-optional-locks',
          '-c',
          'color.ui=false',
          '-c',
          'log.showSignature=false',
          '-c',
          'core.fsmonitor=false',
          ...args,
        ],
        {
          cwd,
          encoding: 'utf8',
          stdio: ['ignore', 'pipe', 'pipe'],
          maxBuffer: 64 * 1024 * 1024,
          timeout: 45000,
          windowsHide: true,
          env: { ...process.env, GIT_TERMINAL_PROMPT: '0', GIT_NO_LAZY_FETCH: '1' },
        },
      );
    } catch (e) {
      if (e.code === 'ENOENT') throw Error('Cannot find Git or repository directory.');
      if (e.code === 'ENOBUFS' || e.code === 'ETIMEDOUT')
        throw Error('Large history. Reduce --limit.');
      throw Error(
        'git ' +
          args[0] +
          ' failed. Check the repository and revision. At least one commit is required.',
      );
    }
  }
  cwd = git('rev-parse', '--show-toplevel').replace(/\r?\n$/, '');
  const verify = (rev) =>
    git('rev-parse', '--verify', '--end-of-options', rev + '^{commit}').trim();
  const head = verify('HEAD');
  const reference = base ? git('merge-base', verify(base), head).trim() : head;
  const diff = (...args) =>
    split(
      git(
        'diff',
        '--no-ext-diff',
        '--no-textconv',
        '--name-only',
        '--no-renames',
        '-z',
        ...args,
        '--',
      ),
    );
  const mode = base ? 'branch' : staged ? 'staged' : file.length ? 'manual' : 'working';
  const eligible = base
    ? split(git('ls-tree', '-r', '-z', '--name-only', head, '--'))
    : split(git('ls-files', '--cached', '-z', '--'));
  const changed = base
    ? diff(reference, head)
    : staged
      ? diff('--cached', head)
      : file.length
        ? file.map((path) => {
            const rel = relative(cwd, resolve(cwd, path)).split(sep).join('/');
            if (!eligible.includes(rel))
              throw Error(
                'Expected a tracked file relative to the repository root: ' + JSON.stringify(path),
              );
            return rel;
          })
        : diff(head);
  const unstaged = staged ? diff() : [];
  let timeline, lineage, history;
  if (follow) {
    const args = base ? [reference, head] : staged || file.length ? ['--cached', head] : [head];
    const current = parseStatus(
      git(
        'diff',
        '--no-ext-diff',
        '--no-textconv',
        '--name-status',
        '-z',
        '--find-renames=85%',
        ...args,
        '--',
      ),
    );
    timeline = parseLineage(
      git(
        'log',
        '--first-parent',
        '--diff-merges=first-parent',
        '--format=%x00%H%x00%P',
        '--no-notes',
        '--no-ext-diff',
        '--no-textconv',
        '--find-renames=85%',
        '-z',
        '--name-status',
        '--root',
        '-n',
        String(limit),
        reference,
        '--',
      ),
    );
    const result = traceNames(timeline, current);
    history = result.rows;
    lineage = {
      renames: result.renames,
      merges: timeline.filter((commit) => commit.merged).length,
    };
  } else
    history = parseHistory(
      git(
        'log',
        '--format=%x00%H',
        '--no-ext-diff',
        '--no-textconv',
        '--no-notes',
        '-z',
        '--name-only',
        '--no-renames',
        '--no-merges',
        '--date-order',
        '--root',
        '-n',
        String(limit),
        reference,
        '--',
      ),
    );
  return {
    name: basename(cwd),
    mode,
    changed,
    unstaged,
    history,
    timeline,
    lineage,
    eligible,
    reference: reference.slice(0, 12),
    shallow: git('rev-parse', '--is-shallow-repository').trim() === 'true',
  };
}
