#!/usr/bin/env node
import { parseArgs } from 'node:util';
import { writeFileSync } from 'node:fs';
import { collect } from './src/git.js';
import { defaults, review, backtest, demo } from './src/core.js';
import { htmlReport } from './src/report.js';

const usage = `git-sidecheck · find files that usually change together

  git sidecheck                      tracked changes against HEAD
  git sidecheck --staged             review the index
  git sidecheck --base main          branch commits since the merge base
  git sidecheck --file src/api.ts    simulate one or more tracked paths
  git sidecheck --demo --html sidecheck.html

  --repo PATH        repository or subdirectory (default: current directory)
  --limit 500        up to 5,000 non-merge commits
  --max-files 20     ignore commits touching more than N paths
  --support 3        minimum number of joint commits
  --confidence 60    minimum conditional frequency, in percent
  --top 5            at most 50 recommendations
  --backtest 20      hide one path at a time in recent eligible commits
  --html FILE        write a standalone interactive report
  --json             machine-readable output
  --fail             exit 2 when suggestions exist (default: advisory)`;

function print(r) {
  console.log(
    `git-sidecheck · ${r.mode} · ${r.used}/${r.scanned} commits · ${r.changed.length} changed`,
  );
  if (r.shallow) console.log('Shallow clone. Earlier history may be missing.');
  if (!r.changed.length) console.log('No tracked changes. Try --file path/to/file or --base main.');
  else if (!r.suggestions.length) console.log('No other path met the evidence thresholds.');
  for (const s of r.suggestions) {
    console.log(`\n  ${s.unstaged ? 'UNSTAGED' : 'CHECK'}  ${JSON.stringify(s.file)}`);
    console.log(
      `  ${s.support}/${s.touched} with ${JSON.stringify(s.source)} (${Math.round(s.confidence * 100)}%, ${s.lift.toFixed(1)}× baseline)`,
    );
    console.log('  ' + s.samples.join('  '));
  }
  if (r.matches > r.suggestions.length)
    console.log('\nAdditional matches: ' + (r.matches - r.suggestions.length));
  const t = r.backtest;
  if (t)
    console.log(
      `\nHoldout top ${t.k} · ${t.hits}/${t.trials} hidden paths found · suggestions in ${t.suggested} trials`,
    );
}

function main() {
  const options = { file: { type: 'string', multiple: true } };
  for (const k of ['demo', 'staged', 'json', 'fail', 'help']) options[k] = { type: 'boolean' };
  for (const k of [
    'repo',
    'limit',
    'base',
    'max-files',
    'support',
    'confidence',
    'top',
    'backtest',
    'html',
  ])
    options[k] = { type: 'string' };
  const { values: v } = parseArgs({ options });
  if (v.help) return console.log(usage);
  if (v.demo && ['repo', 'base', 'file', 'staged', 'limit'].some((k) => v[k] !== undefined))
    throw Error('Demo mode cannot use repository options.');
  if (v.base === '' || v.repo === '') throw Error('A repository or base cannot be empty.');
  const settings = {
    support: Number(v.support ?? defaults.support),
    confidence: Number(v.confidence ?? defaults.confidence),
    maxFiles: Number(v['max-files'] ?? defaults.maxFiles),
    top: Number(v.top ?? defaults.top),
  };
  const data = v.demo ? demo() : collect({ ...v, limit: Number(v.limit ?? 500) });
  const result = review(data, settings);
  if (v.backtest !== undefined)
    result.backtest = backtest(data.history, Number(v.backtest), settings);
  if (v.html !== undefined) {
    if (!/\.html?$/i.test(v.html)) throw Error('Report path must end in .html or .htm.');
    writeFileSync(v.html, htmlReport(result));
  }
  if (v.json) console.log(JSON.stringify(result, null, 2));
  else print(result);
  if (v.fail && result.matches) process.exitCode = 2;
}
try {
  main();
} catch (e) {
  console.error('git-sidecheck:', e.message);
  process.exitCode = 1;
}
