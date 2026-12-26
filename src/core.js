// Histories are ordered newest first. A → B need not imply B → A.
import { filterPaths } from './policy.js';
import { traceNames } from './lineage.js';
export const defaults = {
  support: 3,
  confidence: 60,
  maxFiles: 20,
  top: 5,
  halfLife: 0,
  lowerBound: 0,
  minLift: 1,
  ignore: [],
};
const byName = (a, b) => (a < b ? -1 : a > b ? 1 : 0);

export function options(values = {}) {
  if (!values || typeof values !== 'object' || Array.isArray(values))
    throw Error('Expected an options object.');
  for (const name of Object.keys(values))
    if (!Object.hasOwn(defaults, name)) throw Error('Unknown policy option: ' + name);
  const o = { ...defaults, ...values };
  for (const [key, min, max] of [
    ['support', 1, 5000],
    ['confidence', 0, 100],
    ['maxFiles', 2, 100],
    ['top', 1, 50],
    ['lowerBound', 0, 100],
    ['halfLife', 0, 5000],
  ]) {
    if (!Number.isInteger(o[key]) || o[key] < min || o[key] > max)
      throw Error(key + ' must be an integer in ' + min + '..' + max + '.');
  }
  if (!Number.isFinite(o.minLift) || o.minLift < 1) throw Error('minLift must be at least one.');
  filterPaths(o.ignore);
  return o;
}

export function prepare(history, maxFiles, keep = () => true) {
  const rows = [];
  for (const { id, files, rawSize } of history) {
    const unique = [...new Set(files)];
    if ((rawSize ?? unique.length) > maxFiles) continue;
    const included = unique.filter(keep);
    if (included.length) rows.push({ id, files: included });
  }
  return rows;
}
export function wilson(successes, n) {
  if (!n) return { lower: 0, upper: 1 };
  const z = 1.95996398454,
    p = successes / n;
  const center = p + (z * z) / (2 * n),
    margin = z * Math.sqrt((p * (1 - p) + (z * z) / (4 * n)) / n);
  const denom = 1 + (z * z) / n;
  return {
    lower: Math.max(0, (center - margin) / denom),
    upper: Math.min(1, (center + margin) / denom),
  };
}
function learn(rows, anchors, opt) {
  const counts = new Map(),
    mass = new Map();
  const links = new Map(anchors.map((a) => [a, new Map()]));
  let totalWeight = 0;
  for (const [age, { id, files }] of rows.entries()) {
    const weight = opt.halfLife ? 2 ** (-age / opt.halfLife) : 1;
    totalWeight += weight;
    for (const file of files) {
      counts.set(file, (counts.get(file) || 0) + 1);
      mass.set(file, (mass.get(file) || 0) + weight);
      const linked = links.get(file);
      if (!linked) continue;
      for (const target of files) {
        if (target === file) continue;
        const item = linked.get(target) || { support: 0, weight: 0, samples: [] };
        item.support++;
        item.weight += weight;
        if (item.samples.length < 5) item.samples.push(id.slice(0, 12));
        linked.set(target, item);
      }
    }
  }
  return { counts, mass, links, total: rows.length, totalWeight };
}
function compare(a, b) {
  return (
    b.score - a.score ||
    b.support - a.support ||
    byName(a.file, b.file) ||
    byName(a.source, b.source)
  );
}

function rank(model, changed, opt, eligible, unstaged) {
  const { counts, links, total, mass, totalWeight } = model;
  const seen = new Set(changed),
    evidence = new Map();
  for (const source of changed) {
    const touched = counts.get(source) || 0;
    if (touched < opt.support) continue;
    for (const [file, pair] of links.get(source)) {
      const { support, samples, weight } = pair;
      if (seen.has(file) || (eligible && !eligible.has(file)) || support < opt.support || !weight)
        continue;
      const confidence = support / touched,
        background = counts.get(file) / total,
        lift = confidence / background;
      const frequency = weight / mass.get(source),
        prior = mass.get(file) / totalWeight;
      const { lower, upper } = wilson(support, touched);
      if (
        frequency * 100 + 1e-10 < opt.confidence ||
        frequency <= prior ||
        frequency < prior * opt.minLift ||
        lower * 100 < opt.lowerBound
      )
        continue;
      const score = frequency * (weight / (weight + 2)) * (1 - prior / frequency);
      if (!Number.isFinite(score) || score <= 0) continue;
      const item = {
        file,
        source,
        support,
        touched,
        occurrences: counts.get(file),
        confidence,
        lift,
        lower,
        upper,
        frequency,
        weightedLift: frequency / prior,
        score,
        samples,
        unstaged: unstaged?.has(file) ?? false,
      };
      const list = evidence.get(file) ?? [];
      list.push(item);
      evidence.set(file, list);
    }
  }
  return [...evidence.values()]
    .map((list) => {
      list.sort(compare);
      return {
        ...list[0],
        sources: list.length,
        additional: list
          .slice(1, 4)
          .map(({ source, support, touched }) => ({ source, support, touched })),
      };
    })
    .sort(compare);
}
export function review(data, settings = {}) {
  const opt = options(settings),
    keep = filterPaths(opt.ignore);
  const rows = prepare(data.history, opt.maxFiles, keep);
  const changed = [...new Set(data.changed)].filter(keep).sort(byName);
  const model = learn(rows, changed, opt);
  const suggestions = rank(
    model,
    changed,
    opt,
    data.eligible ? new Set(data.eligible) : null,
    new Set(data.unstaged || []),
  );
  // Do not echo ignore patterns or private historical paths into shared reports.
  const { ignore, ...visible } = opt;
  return {
    version: 2,
    name: data.name || 'repository',
    mode: data.mode || 'working',
    reference: data.reference || '',
    shallow: !!data.shallow,
    scanned: data.history.length,
    used: model.total,
    settings: { ...visible, ignorePatterns: ignore.length },
    skipped: data.history.length - model.total,
    lineage: data.lineage ?? null,
    changed: changed.map((file) => ({ file, touched: model.counts.get(file) || 0 })),
    matches: suggestions.length,
    suggestions: suggestions.slice(0, opt.top),
  };
}

// Train against the past only. In lineage mode reconstruct each split's path
// identities from that split, never from today's file list or future renames.
export function benchmark(data, n, settings = {}) {
  if (!Number.isInteger(n) || n < 1 || n > 100) throw Error('Backtest window must be 1..100.');
  const opt = options(settings),
    keep = filterPaths(opt.ignore);
  const history = data.timeline ?? data.history;
  const metrics = {
    commits: 0,
    trials: 0,
    suggested: 0,
    hits: 0,
    k: opt.top,
    baselineHits: 0,
    cold: 0,
    reciprocalRank: 0,
    baselineReciprocalRank: 0,
  };
  let inspected = 0;
  for (let i = 0; i < history.length - 1 && inspected < n; i++) {
    const current = data.timeline ? traceNames([history[i]]).rows : [history[i]];
    const files = prepare(current, opt.maxFiles, keep)[0]?.files;
    if (!files) continue;
    inspected++;
    if (files.length < 2) continue;
    const older = history.slice(i + 1);
    const train = prepare(
      data.timeline ? traceNames(older, history[i].changes).rows : older,
      opt.maxFiles,
      keep,
    );
    if (!train.length) continue;
    const model = learn(train, files, opt);
    const popularity = [...model.counts]
      .sort((a, b) => b[1] - a[1] || byName(a[0], b[0]))
      .map(([file]) => file);
    metrics.commits++;
    for (const missing of files) {
      const observed = files.filter((f) => f !== missing);
      const picks = rank(model, observed, opt).slice(0, opt.top);
      const common = [];
      for (const file of popularity) {
        if (!observed.includes(file)) common.push(file);
        if (common.length === opt.top) break;
      }
      metrics.trials++;
      if (!model.counts.has(missing)) metrics.cold++;
      if (picks.length) metrics.suggested++;
      const pos = picks.findIndex((p) => p.file === missing),
        fallback = common.indexOf(missing);
      if (pos !== -1) {
        metrics.hits++;
        metrics.reciprocalRank += 1 / (pos + 1);
      }
      if (fallback !== -1) {
        metrics.baselineHits++;
        metrics.baselineReciprocalRank += 1 / (fallback + 1);
      }
    }
  }
  const divide = (v) => (metrics.trials ? v / metrics.trials : null);
  metrics.reciprocalRank = divide(metrics.reciprocalRank);
  metrics.baselineReciprocalRank = divide(metrics.baselineReciprocalRank);
  metrics.coverage = divide(metrics.suggested);
  metrics.hitRate = divide(metrics.hits);
  metrics.baselineRate = divide(metrics.baselineHits);
  return metrics;
}
export function backtest(history, n, settings = {}) {
  const { commits, trials, suggested, hits, k } = benchmark({ history }, n, settings);
  return { commits, trials, suggested, hits, k };
}

export function demo() {
  const source = 'src/billing/checkout.ts',
    api = 'src/api/orders.ts';
  const tests = 'tests/checkout.test.ts',
    schema = 'api/order.schema.json';
  const docs = 'docs/checkout.md',
    client = 'sdk/orders.ts';
  const rows = [];
  let seed = 820;
  const random = () => {
    seed = (seed * 16807) % 2147483647;
    return seed.toString(16).padStart(8, '0');
  };
  function add(files) {
    rows.push({ id: random() + random(), files });
  }
  for (let i = 0; i < 12; i++) {
    add([
      source,
      ...(i === 2 ? [] : [tests]),
      ...(i % 4 ? [docs] : []),
      ...(i % 3 ? [schema] : []),
    ]);
    add(['src/ui/cart.ts', 'tests/cart.test.ts']);
    add([api, ...(i % 5 ? [client] : []), ...(i % 6 ? [schema] : [])]);
    add(['src/health.ts']);
    add(['src/totals.ts', 'tests/totals.test.ts']);
    add(['README.md', ...(i % 3 ? [] : [docs])]);
    add(['src/promo.ts', 'tests/promo.test.ts']);
    add(['CHANGELOG.md', ...(i % 4 ? [] : [tests])]);
  }
  return {
    name: 'checkout-kit',
    mode: 'demo',
    history: rows,
    changed: [source, api],
    unstaged: [tests],
  };
}
