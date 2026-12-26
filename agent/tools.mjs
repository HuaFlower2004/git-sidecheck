import { tool, str, pick, int, bool } from './schema.mjs';
import { collect } from '../src/git.js';
import { review, benchmark } from '../src/core.js';
import { isAbsolute, join } from 'node:path';
import { existsSync } from 'node:fs';
const repository = str(
  'Absolute root of the local Git repository the user asked to review. No URLs.',
  2048,
);
const maxHistory = int(10, 2000, 'Maximum commits, default 500.');
const follow = bool('Track Git rename edges along the first parent.');
function read(repo, options) {
  if (
    !isAbsolute(repo) ||
    repo.startsWith('\\\\') ||
    repo.startsWith('//') ||
    !existsSync(join(repo, '.git'))
  )
    throw Error();
  return collect({ repo, ...options });
}
const help =
  'Supply an absolute local Git root containing .git and at least one commit. Branch mode requires a valid base.';
export const tools = [
  tool(
    'review_change',
    'Read Git metadata in a user-designated local repository and recommend omitted paths with co-change evidence. Does not stage or edit files.',
    {
      repository,
      mode: pick(['staged', 'working', 'branch'], 'Defaults to the staged index.'),
      base: str('Branch or commit to compare against in branch mode.', 256),
      maxHistory,
      follow,
      top: int(1, 20, 'Maximum suggestions, defaults to 5.'),
    },
    ['repository'],
    ({ repository, mode = 'staged', base, maxHistory, follow, top = 5 }) => {
      if ((mode === 'branch') !== !!base || (base && (/^[\-]/.test(base) || /[\r\n\0]/.test(base))))
        throw Error();
      const data = read(repository, { staged: mode === 'staged', base, limit: maxHistory, follow });
      const result = review(data, { top });
      return {
        ...result,
        totalChanged: result.changed.length,
        changed: result.changed.slice(0, 30),
      };
    },
    help,
  ),
  tool(
    'backtest_pairs',
    'Hide past files one at a time and compare retrieval with a frequency baseline. Only aggregate metrics are returned.',
    {
      repository,
      maxHistory,
      follow,
      window: int(1, 60, 'Number of recent commits to test.'),
      top: int(1, 20, 'Cutoff rank for retrieval.'),
    },
    ['repository'],
    ({ repository, maxHistory, follow, window = 20, top = 5 }) =>
      benchmark(read(repository, { limit: maxHistory, follow }), window, { top }),
    help,
  ),
];
