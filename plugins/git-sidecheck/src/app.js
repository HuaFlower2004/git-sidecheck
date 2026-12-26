const $ = (id) => document.getElementById(id);
const checked = new Set();
const items = report.suggestions;
const sources = new Map();
let selected = 0,
  zh = false;
const tr = (en, cn) => (zh ? cn : en);
const pct = (value) => Math.round(100 * value) + '%';
const clean = (path) =>
  path.replace(
    /[\u0000-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069]/gu,
    (c) => '\\u' + c.charCodeAt(0).toString(16).padStart(4, '0'),
  );
function el(tag, text) {
  const node = document.createElement(tag);
  if (text !== undefined) node.textContent = text;
  return node;
}

function graphNode(file, kind) {
  const node = el(kind),
    title = el('div');
  const parts = clean(file).split('/');
  node.title = clean(file);
  node.className = 'node';
  title.append(el('strong', parts.pop()), el('small', parts.join('/') || '/'));
  node.append(title);
  return node;
}

function connect() {
  const svg = $('wires');
  svg.replaceChildren();
  const rect = $('network').getBoundingClientRect();
  if (!rect.width) return;
  const draw = (i) => {
    const source = sources.get(items[i].source).getBoundingClientRect();
    const link = $('targets').children[i].getBoundingClientRect();
    const x1 = source.right - rect.left,
      y1 = source.top - rect.top + source.height / 2;
    const x2 = link.left - rect.left,
      y2 = link.top - rect.top + link.height / 2;
    const center = (x1 + x2) / 2;
    const line = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    line.setAttribute('d', `M${x1} ${y1} C${center} ${y1},${center} ${y2},${x2} ${y2}`);
    line.setAttribute('stroke', i === selected ? '#e7a138' : '#adc6b6');
    line.setAttribute('stroke-width', i === selected ? 3 : 2);
    svg.append(line);
  };
  items.forEach((_, i) => {
    if (i !== selected) draw(i);
  });
  if (items.length) draw(selected);
}

function choose(i, scroll = false) {
  selected = i;
  update();
  if (scroll) {
    $('targets').children[i].scrollIntoView({ block: 'nearest' });
    if (innerWidth < 865) $('detail').scrollIntoView({ block: 'nearest' });
  }
}
function makeGraph() {
  items.forEach((s, i) => {
    if (!sources.has(s.source)) {
      const a = graphNode(s.source, 'div');
      sources.set(s.source, a);
      $('anchors').append(a);
    }
    const target = graphNode(s.file, 'button');
    target.append(el('span'));
    target.lastChild.className = 'rate';
    target.onclick = () => choose(i);
    $('targets').append(target);
    const entry = el('div'),
      input = el('input'),
      path = el('button');
    entry.className = 'entry';
    input.type = 'checkbox';
    input.setAttribute('aria-label', clean(s.file));
    input.onchange = () => {
      if (input.checked) checked.add(i);
      else checked.delete(i);
      update();
    };
    path.append(
      el('span', clean(s.file)),
      el('span', s.support + '/' + s.touched + '  ·  ' + pct(s.confidence)),
    );
    path.onclick = () => choose(i, true);
    entry.append(input, path);
    $('list').append(entry);
  });
}

function update() {
  filterQueue();
  $('reviewCount').textContent = checked.size + ' / ' + items.length + tr(' checked', ' 已检查');
  $('reviewProgress').style.width = (items.length ? (100 * checked.size) / items.length : 0) + '%';
  $('pending').textContent = items.length - checked.size;
  $('reset').disabled = !checked.size;
  if (!items.length) return;
  const s = items[selected],
    done = checked.has(selected);
  for (const [file, node] of sources) node.classList.toggle('active', file === s.source);
  items.forEach((entry, i) => {
    const target = $('targets').children[i];
    target.classList.toggle('active', i === selected);
    target.classList.toggle('checked', checked.has(i));
    target.lastChild.textContent = checked.has(i) ? '✓' : pct(entry.confidence);
    target.setAttribute('aria-pressed', i === selected);
    const row = $('list').children[i];
    row.firstChild.checked = checked.has(i);
    row.lastChild.classList.toggle('selected', i === selected);
  });
  $('path').textContent = clean(s.file);
  $('state').textContent = done
    ? tr('Checked', '已检查')
    : s.unstaged
      ? tr('Unstaged', '未暂存')
      : tr('Review', '待检查');
  $('state').className = done ? '' : 'untouched';
  $('metric').replaceChildren(pct(s.confidence), el('small', s.support + ' / ' + s.touched));
  const n = Math.min(s.touched, 40);
  $('scale').replaceChildren();
  for (let j = 0; j < n; j++) {
    const cell = el('i');
    if (j < Math.round(s.confidence * n)) cell.className = 'on';
    $('scale').append(cell);
  }
  $('reason').replaceChildren(
    tr('Changed together in ' + s.support + ' of ' + s.touched + ' commits touching ', '在修改 '),
    el('code', clean(s.source)),
    tr('.', ' 的 ' + s.touched + ' 次提交中，有 ' + s.support + ' 次也修改了这个文件。'),
  );
  $('lift').textContent = tr(
    s.lift.toFixed(1) + '× its usual frequency of ' + pct(s.occurrences / report.used),
    '该文件在全部提交中出现 ' +
      pct(s.occurrences / report.used) +
      '，共现频率为其 ' +
      s.lift.toFixed(1) +
      ' 倍',
  );
  $('hashes').replaceChildren(
    ...s.samples.map((hash) => {
      const chip = el('span', hash.slice(0, 7));
      chip.title = hash;
      return chip;
    }),
  );
  $('uncertainty').textContent =
    tr('95% Wilson range ', 'Wilson 95% 区间 ') +
    pct(s.lower) +
    '–' +
    pct(s.upper) +
    (report.settings.halfLife ? tr(' · Weighted ', ' · 加权 ') + pct(s.frequency) : '');
  $('sources').textContent = s.additional
    .map((v) => clean(v.source) + ' (' + v.support + '/' + v.touched + ')')
    .join(' · ');
  $('check').textContent = done
    ? tr('Undo check', '取消勾选')
    : tr('Mark as checked', '标记为已检查');
  connect();
}

function draw() {
  $('name').textContent = clean(report.name);
  $('mode').textContent = {
    demo: tr('Demo history', '示例历史'),
    manual: tr('Simulated change', '模拟改动'),
    staged: tr('Staged', '暂存区'),
    branch: tr('Branch', '分支'),
    working: tr('Working tree', '工作区'),
  }[report.mode];
  $('history').textContent = report.used;
  $('changed').textContent = report.changed.length;
  const opt = report.settings;
  $('query').placeholder = tr('Filter by file or source', '筛选文件或来源');
  $('threshold').textContent = tr(
    'At least ' +
      opt.support +
      ' joint commits · ' +
      opt.confidence +
      '% frequency · up to ' +
      opt.maxFiles +
      ' files per commit',
    '至少共同提交 ' +
      opt.support +
      ' 次 · 共现率 ≥ ' +
      opt.confidence +
      '% · 每次提交最多 ' +
      opt.maxFiles +
      ' 个文件',
  );
  $('network').hidden = !items.length;
  $('empty').hidden = !!items.length;
  $('empty').textContent = report.changed.length
    ? tr(
        'No paths met the thresholds. Review manually if history is short.',
        '没有符合条件的文件。若历史较短，请手动检查。',
      )
    : tr(
        'No tracked changes. Try --file with a tracked path.',
        '没有已跟踪文件的改动。可用 --file 模拟修改。',
      );
  document.querySelector('.evidence').hidden = !items.length;
  document.querySelector('.queue').hidden = !items.length;
  if (!items.length) document.querySelector('.layout').style.gridTemplateColumns = '1fr';
  $('alert').hidden = !report.shallow;
  $('alert').textContent = tr(
    'Shallow clone. Some earlier history is missing.',
    '浅克隆仓库，部分历史提交缺失。',
  );
  $('note').textContent = tr(
    'Showing ' +
      items.length +
      ' of ' +
      report.matches +
      ' matches. Checks stay in this tab. Git files and staging are untouched.',
    '展示 ' +
      items.length +
      ' / ' +
      report.matches +
      ' 个候选。勾选仅在本页生效，Git 文件和暂存区均保持原样。',
  );
  const t = report.backtest;
  if (t) {
    $('holdout').hidden = false;
    $('holdout').replaceChildren(
      el('b', tr('Historical holdout', '历史回测') + ' · ' + t.hits + ' / ' + t.trials),
      el(
        'span',
        tr(
          'Hidden files found in the top ' + t.k + '. Each trial used only older commits.',
          '命中前 ' + t.k + ' 名的隐藏文件。每次测试仅使用更早的提交。',
        ),
      ),
    );
    $('holdout').append(
      el(
        'span',
        tr('Popularity baseline ', '高频文件基线 ') +
          t.baselineHits +
          '/' +
          t.trials +
          tr(' · Cold starts ', ' · 历史未见 ') +
          t.cold +
          ' · MRR ' +
          (t.reciprocalRank?.toFixed(3) ?? '—'),
      ),
    );
  }
  update();
}

$('check').onclick = () => {
  if (checked.has(selected)) checked.delete(selected);
  else checked.add(selected);
  update();
};
$('reset').onclick = () => {
  checked.clear();
  update();
};
$('lang').onclick = () => {
  zh = !zh;
  document.documentElement.lang = zh ? 'zh-CN' : 'en';
  for (const node of document.querySelectorAll('[data-zh]')) {
    node.dataset.en ??= node.textContent;
    node.textContent = tr(node.dataset.en, node.dataset.zh);
  }
  $('lang').textContent = tr('中文', 'EN');
  draw();
};
$('how').onclick = () => $('guide').showModal();
// Use a variable-length Markdown code fence so path punctuation stays literal.
function inline(file) {
  const fence = String.fromCharCode(96);
  const delimiter = fence.repeat(
    1 + Math.max(0, ...(file.match(/`+/g) || []).map((s) => s.length)),
  );
  return delimiter + ' ' + clean(file) + ' ' + delimiter;
}
$('download').onclick = () => {
  const lines = [
    '# git-sidecheck · ' + inline(report.name),
    '',
    tr('Mode', '模式') + ' · ' + report.mode,
    '',
    ...items.map(
      (s, i) =>
        '- [' +
        (checked.has(i) ? 'x' : ' ') +
        '] ' +
        inline(s.file) +
        ' ← ' +
        inline(s.source) +
        ' (' +
        s.support +
        '/' +
        s.touched +
        ')' +
        (s.unstaged ? tr(' · unstaged', ' · 未暂存') : ''),
    ),
  ];
  const a = el('a');
  a.href = URL.createObjectURL(new Blob([lines.join('\n') + '\n'], { type: 'text/markdown' }));
  a.download = 'sidecheck.md';
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 30000);
};
function filterQueue() {
  const needle = $('query').value.trim().toLowerCase();
  let visible = 0;
  items.forEach((item, i) => {
    const show =
      (!$('unstaged').checked || item.unstaged) &&
      (!$('openOnly').checked || !checked.has(i)) &&
      (!needle ||
        [item.file, item.source, ...item.additional.map((x) => x.source)].some((f) =>
          f.toLowerCase().includes(needle),
        ));
    $('list').children[i].hidden = !show;
    visible += Number(show);
  });
  $('visible').textContent = visible + ' / ' + items.length;
}
for (const key of ['query', 'unstaged', 'openOnly']) $(key).oninput = filterQueue;
document.addEventListener('keydown', (event) => {
  if (
    !items.length ||
    event.altKey ||
    event.metaKey ||
    event.ctrlKey ||
    document.querySelector('dialog[open]') ||
    event.target.closest('input,textarea,select')
  )
    return;
  if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
    event.preventDefault();
    const next = (selected + (event.key === 'ArrowDown' ? 1 : items.length - 1)) % items.length;
    choose(next);
    $('targets').children[next].focus();
  }
  if (event.key.toLowerCase() === 'x') $('check').click();
});
makeGraph();
draw();
if (new URLSearchParams(location.search).get('lang') === 'zh') $('lang').click();
new ResizeObserver(connect).observe($('network'));
