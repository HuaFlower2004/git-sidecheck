// History must be newest first. Each entry has { id, files: string[] }.
// Confidence is directional. A → B need not mean B → A.
export const defaults = { support: 3, confidence: 60, maxFiles: 20, top: 5 };
const byName = (a, b) => (a < b ? -1 : a > b ? 1 : 0);

export function options(values = {}) {
  const o = { ...defaults, ...values };
  for (const [key, min, max] of [
    ['support', 1, 5000],
    ['confidence', 0, 100],
    ['maxFiles', 2, 100],
    ['top', 1, 50],
  ]) {
    if (!Number.isInteger(o[key]) || o[key] < min || o[key] > max)
      throw Error(key + ' must be an integer in ' + min + '..' + max + '.');
  }
  return o;
}

export function prepare(history, maxFiles) {
  const rows = [];
  for (const { id, files } of history) {
    const unique = [...new Set(files)];
    if (unique.length && unique.length <= maxFiles) rows.push({ id, files: unique });
  }
  return rows;
}

function learn(rows, anchors) {
  const counts = new Map();
  const links = new Map(anchors.map((a) => [a, new Map()]));
  for (const { id, files } of rows) {
    for (const file of files) {
      counts.set(file, (counts.get(file) || 0) + 1);
      const linked = links.get(file);
      if (!linked) continue;
      for (const target of files) {
        if (target === file) continue;
        const item = linked.get(target) || { support: 0, samples: [] };
        item.support++;
        if (item.samples.length < 5) item.samples.push(id.slice(0, 12));
        linked.set(target, item);
      }
    }
  }
  return { counts, links, total: rows.length };
}

// Score keeps raw evidence visible. A ubiquitous file has little lift.
function rank(model, changed, opt, eligible, unstaged) {
  const { counts, links, total } = model;
  const seen = new Set(changed),
    best = new Map();
  for (const source of changed) {
    const touched = counts.get(source) || 0;
    if (touched < opt.support) continue;
    for (const [file, pair] of links.get(source)) {
      const { support, samples } = pair;
      if (seen.has(file) || (eligible && !eligible.has(file)) || support < opt.support) continue;
      const confidence = support / touched,
        background = counts.get(file) / total;
      const lift = confidence / background;
      if (support * 100 < opt.confidence * touched || lift <= 1) continue;
      const score = confidence * (support / (support + 2)) * (1 - 1 / lift);
      const item = {
        file,
        source,
        support,
        touched,
        occurrences: counts.get(file),
        confidence,
        lift,
        score,
        samples,
        unstaged: unstaged?.has(file) ?? false,
      };
      const prior = best.get(file);
      if (!prior || compare(item, prior) < 0) best.set(file, item);
    }
  }
  return [...best.values()].sort(compare);
}

function compare(a, b) {
  return (
    b.score - a.score ||
    b.support - a.support ||
    byName(a.file, b.file) ||
    byName(a.source, b.source)
  );
}

export function review(data, settings = {}) {
  const opt = options(settings);
  const rows = prepare(data.history, opt.maxFiles);
  const changed = [...new Set(data.changed)].sort(byName);
  const model = learn(rows, changed);
  const suggestions = rank(
    model,
    changed,
    opt,
    data.eligible ? new Set(data.eligible) : null,
    new Set(data.unstaged || []),
  );
  return {
    version: 1,
    name: data.name || 'repository',
    mode: data.mode || 'working',
    reference: data.reference || '',
    shallow: !!data.shallow,
    scanned: data.history.length,
    used: model.total,
    settings: opt,
    changed: changed.map((file) => ({ file, touched: model.counts.get(file) || 0 })),
    matches: suggestions.length,
    suggestions: suggestions.slice(0, opt.top),
  };
}

// Rolling holdout: each historical example learns only from strictly older rows.
// The current working tree never determines which historical candidates exist.
export function backtest(history, n, settings = {}) {
  if (!Number.isInteger(n) || n < 1 || n > 100) throw Error('Backtest window must be 1..100.');
  const opt = options(settings),
    rows = prepare(history, opt.maxFiles);
  const metrics = { commits: 0, trials: 0, suggested: 0, hits: 0, k: opt.top };
  for (let i = 0; i < Math.min(n, rows.length - 1); i++) {
    const files = rows[i].files;
    if (files.length < 2) continue;
    const model = learn(rows.slice(i + 1), files);
    metrics.commits++;
    for (const missing of files) {
      const picks = rank(
        model,
        files.filter((f) => f !== missing),
        opt,
      ).slice(0, opt.top);
      metrics.trials++;
      if (picks.length) metrics.suggested++;
      if (picks.some((p) => p.file === missing)) metrics.hits++;
    }
  }
  return metrics;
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
