// Glob grammar: ? is one Unicode character, * is within one component,
// and a component consisting of ** can cross any number of directories.
function component(pattern, name) {
  const p = Array.from(pattern),
    s = Array.from(name);
  let i = 0,
    j = 0,
    star = -1,
    mark = 0;
  while (j < s.length) {
    if (p[i] === '*') {
      star = i++;
      mark = j;
    } else if (p[i] === '?' || p[i] === s[j]) {
      i++;
      j++;
    } else if (star !== -1) {
      i = star + 1;
      j = ++mark;
    } else return false;
  }
  while (p[i] === '*') i++;
  return i === p.length;
}
export function matches(pattern, path) {
  const keys = pattern.split('/'),
    segments = path.split('/');
  let i = 0,
    j = 0,
    star = -1,
    mark = 0;
  while (j < segments.length) {
    if (keys[i] === '**') {
      star = i++;
      mark = j;
    } else if (i < keys.length && component(keys[i], segments[j])) {
      i++;
      j++;
    } else if (star !== -1) {
      i = star + 1;
      j = ++mark;
    } else return false;
  }
  while (keys[i] === '**') i++;
  return i === keys.length;
}
export function filterPaths(patterns) {
  if (
    !Array.isArray(patterns) ||
    patterns.length > 64 ||
    patterns.some((x) => typeof x !== 'string' || !x.length || x.length > 256)
  )
    throw Error('ignore must be an array of up to 64 nonempty glob patterns.');
  const cache = new Map();
  return (path) => {
    if (!patterns.length) return true;
    if (!cache.has(path)) cache.set(path, !patterns.some((pattern) => matches(pattern, path)));
    return cache.get(path);
  };
}
function literal(path) {
  const text = path.replace(
    /[\x00-\x1f\x7f-\x9f\u2028\u2029\u202a-\u202e\u2066-\u2069]/gu,
    (ch) => '\\u' + ch.charCodeAt(0).toString(16).padStart(4, '0'),
  );
  const fence = '`'.repeat(1 + Math.max(0, ...(text.match(/`+/g) || []).map((x) => x.length)));
  return fence + ' ' + text + ' ' + fence;
}
export function markdown(report) {
  const lines = [
    '## git-sidecheck',
    '',
    report.used +
      ' eligible commits · ' +
      report.matches +
      ' suggestions · ' +
      report.changed.length +
      ' changed paths',
    '',
  ];
  if (report.shallow) lines.push('Shallow repository. Earlier evidence is missing.', '');
  for (const item of report.suggestions) {
    lines.push(
      '- [ ] ' +
        literal(item.file) +
        (item.unstaged ? ' **Unstaged**' : '') +
        ' ← ' +
        literal(item.source) +
        ' (' +
        item.support +
        '/' +
        item.touched +
        ', ' +
        item.lift.toFixed(2) +
        '× baseline, Wilson lower bound ' +
        Math.round(item.lower * 100) +
        '%)',
      '  - Evidence ' + item.samples.map(literal).join(' '),
    );
  }
  if (!report.matches) lines.push('No candidates met the current thresholds.');
  const b = report.backtest;
  if (b)
    lines.push(
      '',
      'Top ' +
        b.k +
        ' retrieval · ' +
        b.hits +
        '/' +
        b.trials +
        ' hits · frequency baseline ' +
        b.baselineHits +
        '/' +
        b.trials +
        ' · ' +
        b.cold +
        ' cold starts.',
    );
  return lines.join('\n') + '\n';
}
