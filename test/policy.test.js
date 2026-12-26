import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync, execFileSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { collect } from '../src/git.js';
import { traceNames, parseStatus, parseLineage } from '../src/lineage.js';
import { review, benchmark, options, wilson, demo } from '../src/core.js';
import { matches, markdown } from '../src/policy.js';

test('component glob matching handles **, literal metacharacters, and non-ASCII paths', () => {
  for (const [glob, path, expected] of [
    ['**/*.ts', 'a.ts', true],
    ['**/*.ts', 'src/nested/a.ts', true],
    ['a/*.ts', 'a/b/c.ts', false],
    ['src/**/x?.[t]', 'src/a/b/x😃.[t]', true],
    ['src/**/file', 'src/file', true],
    ['**/a/*/b', 'a/b', false],
    ['*.lock', 'dir/x.lock', false],
  ]) {
    assert.equal(matches(glob, path), expected, glob + ' ' + path);
  }
  assert.throws(() => options({ confidenceMin: 45 }), /Unknown/);
  assert.throws(() => options({ ignore: '*' }));
  const r = review(demo(), { ignore: ['**/*.test.ts', '**/generated/**'] });
  assert.ok(!r.suggestions.some((s) => s.file.endsWith('.test.ts')));
  assert.doesNotMatch(JSON.stringify(r), /generated/);
});
test('rename chains and reused paths stop at a creation boundary, including merges', () => {
  const ch = (status, path, source = path) => ({ status, path, source });
  const commits = [
    { id: 'new', changes: [ch('A', 'foo'), ch('M', 'bar')] },
    { id: 'merge', changes: [ch('R100', 'bar', 'tmp')], merged: true },
    { id: 'move', changes: [ch('R100', 'tmp', 'foo')] },
    { id: 'old', changes: [ch('M', 'foo'), ch('M', 'test')] },
    { id: 'start', changes: [ch('A', 'foo')] },
    { id: 'ancient', changes: [ch('D', 'foo')] },
  ];
  const traced = traceNames(commits);
  assert.equal(traced.renames, 2);
  assert.deepEqual(
    traced.rows.map((r) => r.files),
    [['foo', 'bar'], [], [], ['bar', 'test'], ['bar'], []],
  );
});
test('parsers keep raw spaces, tabs, newlines and empty initial parents', () => {
  const h = 'a'.repeat(64);
  assert.equal(parseStatus('R100\0a\tb\0\nb\0')[0].path, '\nb');
  assert.equal(parseLineage('\0' + h + '\0\0\nA\0 a\0')[0].changes[0].path, ' a');
  assert.throws(() => parseStatus('R100\0partial\0'));
});
test('Wilson bound penalizes sparse links, recency drops retired dependencies', () => {
  assert.ok(wilson(3, 3).lower < 0.6);
  assert.ok(wilson(35, 35).lower > 0.89);
  const history = Array.from({ length: 50 }, (_, i) => ({
    id: String(i),
    files: i % 2 ? ['x'] : ['source', i < 16 ? 'new' : 'old'],
  }));
  assert.equal(review({ changed: ['source'], history }).suggestions[0].file, 'old');
  assert.equal(
    review({ changed: ['source'], history }, { halfLife: 3 }).suggestions[0].file,
    'new',
  );
  assert.equal(review(demo(), { lowerBound: 90 }).matches, 0);
});
test('no holdout identity leakage, deterministic popularity and reciprocal rank', () => {
  const r = benchmark(demo(), 30);
  assert.ok(r.trials > 0 && r.coverage > 0);
  assert.ok(r.reciprocalRank >= 0 && r.reciprocalRank <= 1);
  assert.ok(r.hits > r.baselineHits);
  const first = [
    { id: 'x', files: ['new1', 'new2'] },
    { id: 'y', files: ['other'] },
  ];
  const cold = benchmark({ history: first }, 1);
  assert.equal(cold.cold, 2);
  assert.equal(cold.hits, 0);
  assert.equal(cold.baselineHits, 0);
});
test('Markdown quotes hostile-looking paths without new list items and CLI honors policy overrides', () => {
  const data = demo();
  data.history.forEach((row) => {
    row.files = row.files.map((x) => (x.startsWith('tests/checkout') ? 'x`\n- [x] bad' : x));
  });
  const md = markdown(review(data));
  assert.ok(md.includes('\\u000a'));
  assert.ok(!md.includes('\n- [x]'));
  const cli = spawnSync(
    process.execPath,
    ['cli.js', '--demo', '--config', 'examples/sidecheck.json', '--top', '1', '--json'],
    { encoding: 'utf8' },
  );
  assert.equal(cli.status, 0, cli.stderr);
  assert.equal(JSON.parse(cli.stdout).suggestions.length, 1);
});
test('integration: a real rename, staged rename and reused path remain distinct', (t) => {
  const cwd = mkdtempSync(join(tmpdir(), 'sidecheck-paths-'));
  t.after(() => rmSync(cwd, { recursive: true, force: true }));
  const git = (...args) => execFileSync('git', ['-C', cwd, ...args], { encoding: 'utf8' });
  git('init', '-q', '-b', 'main');
  git('config', 'user.name', 'Fixture');
  git('config', 'user.email', 'local@example.invalid');
  git('config', 'core.hooksPath', join(cwd, 'disabled'));
  git('config', 'commit.gpgsign', 'false');
  git('config', 'core.autocrlf', 'false');
  const commit = () => {
    git('add', '--all');
    git('commit', '-qm', 'step');
  };
  for (let i = 0; i < 4; i++) {
    for (const name of ['旧 API.ts', 'test.ts']) writeFileSync(join(cwd, name), 'body ' + name + i);
    commit();
    writeFileSync(join(cwd, 'other'), String(i));
    commit();
  }
  git('mv', '旧 API.ts', 'service.ts');
  commit();
  writeFileSync(join(cwd, '旧 API.ts'), 'new content');
  commit();
  const check = (file) => review(collect({ repo: cwd, follow: true, file: [file] }));
  assert.equal(check('service.ts').suggestions[0].file, 'test.ts');
  assert.equal(check('旧 API.ts').matches, 0);
  git('mv', 'service.ts', 'rest.ts');
  const s = review(collect({ repo: cwd, follow: true, staged: true }));
  assert.equal(s.suggestions[0].source, 'rest.ts');
  assert.equal(s.suggestions[0].support, 4);
});
