import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { review, backtest, demo } from '../src/core.js';
import { htmlReport } from '../src/report.js';
import { parseHistory } from '../src/git.js';

const rows = (...commits) => commits.map((files, i) => ({ id: 'hash' + i, files }));
const ab = ['api', 'test'],
  other = ['unrelated'];
test('directional frequency, support, lift and evidence', () => {
  const history = rows(ab, ab, ab, ['api'], other, other, other, other);
  const result = review({ history, changed: ['api'], unstaged: ['test'] });
  const s = result.suggestions[0];
  assert.equal(s.confidence, 0.75);
  assert.equal(s.lift, 2);
  assert.deepEqual(s.samples, ['hash0', 'hash1', 'hash2']);
  assert.equal(s.unstaged, true);
  assert.equal(review({ history, changed: ['test'] }).suggestions[0].confidence, 1);
  assert.equal(review({ history, changed: ['api'] }, { confidence: 76 }).matches, 0);
});
test('excludes previously changed paths, missing files, bulk changes and ubiquitous targets', () => {
  const all = Array.from({ length: 21 }, (_, i) => 'a' + i);
  const history = rows(ab, ab, ab, other, all, [], ab);
  assert.equal(review({ history, changed: ['api', 'test'] }).matches, 0);
  assert.equal(review({ history, changed: ['api'], eligible: ['api'] }).matches, 0);
  assert.equal(review({ history, changed: ['api'] }).used, 5);
  assert.equal(review({ history: rows(ab, ab, ab, ['test']), changed: ['api'] }).matches, 0);
  assert.equal(review({ history, changed: [] }).matches, 0);
});
test('best edge wins, ties and truncation are deterministic', () => {
  const group = ['test', 'api', 'doc', 'sdk'];
  const history = rows(group, group, group, other, other);
  const r = review({ history, changed: ['api', 'test'] }, { top: 1 });
  assert.equal(r.matches, 2);
  assert.equal(r.suggestions.length, 1);
  assert.equal(r.suggestions[0].file, 'doc');
  assert.equal(r.suggestions[0].source, 'api');
});
test('rolling holdout does not train on the hidden commit', () => {
  const first = rows(ab, ab, ab, other, other),
    last = rows(ab, ab, ab, ab, other, other);
  assert.deepEqual(backtest(first, 1), { commits: 1, trials: 2, suggested: 0, hits: 0, k: 5 });
  assert.equal(backtest(last, 1).hits, 2);
  assert.throws(() => backtest(last, -1), /1\.\.100/);
  assert.throws(() => review(demo(), { confidence: 101 }), /confidence/);
});
test('literal Git paths with newlines, tab, leading whitespace or hash-like spelling', () => {
  const h = 'a'.repeat(40);
  const raw = '\0' + h + '\0\n\nlead\0 space\t\0' + h + '\0\0' + h + '\0\0' + h + '\0\n汉字\0';
  const history = parseHistory(raw);
  assert.deepEqual(
    history.map((r) => r.files),
    [['\nlead', ' space\t', h], [], ['汉字']],
  );
});
test('report escapes untrusted paths and leaves out unrelated history', () => {
  const unsafe = '</script><img id="bad">';
  const history = rows([unsafe, 'test'], [unsafe, 'test'], [unsafe, 'test'], ['private-file']);
  const html = htmlReport(review({ history, changed: [unsafe] }));
  assert.ok(!html.includes(unsafe));
  assert.ok(!html.includes('private-file'));
  assert.match(html, /\\u003c\/script\\u003e/);
});
test('shipped demo is reproducible', () => {
  assert.deepEqual(JSON.parse(readFileSync('examples/review.json', 'utf8')), review(demo()));
});
