// Name-status records use separate NUL-terminated status, source, and target fields.
// Never split filenames on whitespace. No file bodies or author identities are stored.
function readChange(parts, i) {
  const status = parts[i++].replace(/^\n/, '');
  if (!/^(?:R\d{1,3}|[MADUTX])$/.test(status)) throw Error('Unexpected name-status entry.');
  const source = parts[i++],
    path = status[0] === 'R' ? parts[i++] : source;
  if (!path || !source) throw Error('Incomplete Git path entry.');
  return [{ status, source, path }, i];
}
export function parseStatus(input) {
  const tokens = input.split('\0'),
    entries = [];
  let i = 0;
  while (i < tokens.length - 1) {
    const [entry, next] = readChange(tokens, i);
    entries.push(entry);
    i = next;
  }
  return entries;
}
export function parseLineage(log) {
  const parts = log.split('\0'),
    list = [];
  let i = 0;
  while (i < parts.length - 1) {
    if (parts[i++] !== '') throw Error('Invalid Git history boundary.');
    const id = parts[i++],
      parents = parts[i++],
      changes = [];
    if (!/^(?:[a-f0-9]{40}|[a-f0-9]{64})$/.test(id) || parents == null)
      throw Error('Missing Git identity.');
    while (i < parts.length - 1 && parts[i]) {
      const [entry, next] = readChange(parts, i);
      i = next;
      changes.push(entry);
    }
    list.push({ id, changes, merged: parents.includes(' ') });
  }
  return list;
}

// Translate each edge from child to parent using one immutable view. An added file
// cuts off earlier uses of the same path. Merges transport identity only.
export function traceNames(commits, current = []) {
  const alias = new Map(),
    rows = [];
  const resolve = (path) => (alias.has(path) ? alias.get(path) : path);
  let renames = 0;
  function cross(changes) {
    const moved = [];
    for (const c of changes)
      if (c.status.startsWith('R')) {
        moved.push([c.source, resolve(c.path)]);
        renames++;
      }
    for (const c of changes)
      if (c.status === 'A' || c.status === 'D' || c.status.startsWith('R')) alias.set(c.path, null);
    for (const [old, path] of moved) alias.set(old, path);
  }
  cross(current);
  for (const { id, changes, merged } of commits) {
    const files = [];
    if (!merged)
      for (const c of changes) {
        if (c.status === 'D' || c.status === 'R100') continue;
        const name = resolve(c.path);
        if (name !== null) files.push(name);
      }
    rows.push({ id, files, rawSize: changes.length });
    cross(changes);
  }
  return { rows, renames };
}
