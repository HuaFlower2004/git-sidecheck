import { decorate } from './decorate.js';
import { readFileSync } from 'node:fs';
const read = (file) => readFileSync(new URL(file, import.meta.url), 'utf8').replace(/\r\n/g, '\n');

export function htmlReport(report) {
  // Escape script terminators in file names. Never embed the entire Git history.
  const data = JSON.stringify(report)
    .replaceAll('<', '\\u003c')
    .replaceAll('>', '\\u003e')
    .replaceAll('&', '\\u0026')
    .replaceAll('\u2028', '\\u2028')
    .replaceAll('\u2029', '\\u2029');
  return decorate(
    read('page.html')
      .replace('/* css */', () => read('style.css'))
      .replace('/* js */', () => 'const report = ' + data + ';\n' + read('app.js')),
  );
}
