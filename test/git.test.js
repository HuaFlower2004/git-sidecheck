import assert from 'node:assert/strict';
import { test } from 'node:test';
import { execFileSync, spawnSync } from 'node:child_process';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { writeFileSync, mkdtempSync, rmSync, mkdirSync } from 'node:fs';
import { collect } from '../src/git.js';
import { review } from '../src/core.js';

test('temporary Git repo: staged, working, manual, branch and CLI exit codes', (t) => {
  const repo = mkdtempSync(join(tmpdir(), 'sidecheck-test-'));
  t.after(() => rmSync(repo, { recursive: true, force: true }));
  const git = (...args) =>
    execFileSync('git', ['-C', repo, ...args], { encoding: 'utf8', windowsHide: true });
  const write = (name, v) => writeFileSync(join(repo, name), String(v) + '\n');
  git('init', '--initial-branch=main', '-q');
  git('config', 'user.name', 'Example');
  git('config', 'user.email', 'example@example.invalid');
  git('config', 'core.autocrlf', 'false');
  git('config', 'commit.gpgsign', 'false');
  git('config', 'core.hooksPath', join(repo, 'hooks-disabled'));
  mkdirSync(join(repo, 'src'));
  const a = 'src/driver.js',
    b = '测试 suite.js';
  for (let i = 0; i < 4; i++) {
    write(a, i);
    write(b, i);
    git('add', '--all');
    git('commit', '-qm', 'pair');
    write('other.txt', i);
    git('add', '--all');
    git('commit', '-qm', 'other');
  }
  git('commit', '--allow-empty', '-qm', 'empty');
  git('checkout', '-qb', 'feature');
  write(a, 5);
  git('add', a);
  write(b, 5);
  const status = git('status', '--porcelain');
  const data = collect({ repo: join(repo, 'src'), staged: true });
  assert.deepEqual(data.changed, [a]);
  const r = review(data);
  assert.equal(r.used, 8);
  assert.equal(r.suggestions[0].file, b);
  assert.equal(r.suggestions[0].unstaged, true);
  assert.equal(r.suggestions[0].support, 4);
  assert.equal(review(collect({ repo })).matches, 0);
  assert.equal(review(collect({ repo, file: [b] })).suggestions[0].file, a);
  assert.throws(() => collect({ repo, file: ['not-a-file'] }), /tracked/);
  const cli = (...args) =>
    spawnSync(process.execPath, ['cli.js', '--repo', repo, ...args], { encoding: 'utf8' });
  const flagged = cli('--staged', '--fail', '--json');
  assert.equal(flagged.status, 2, flagged.stderr);
  assert.equal(JSON.parse(flagged.stdout).suggestions[0].file, b);
  assert.equal(cli('--json').status, 0);
  assert.equal(cli('--base', 'main', '--staged').status, 1);
  assert.equal(git('status', '--porcelain'), status);
  git('commit', '-qm', 'only driver');
  const branch = collect({ repo, base: 'main' });
  assert.equal(branch.reference, git('rev-parse', 'main').trim().slice(0, 12));
  assert.deepEqual(branch.changed, [a]);
  assert.equal(review(branch).suggestions[0].confidence, 1);
  assert.equal(review(collect({ repo, file: [a] })).suggestions[0].confidence, 0.8);
});
