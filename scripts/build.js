import { writeFileSync, mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { review, demo, benchmark } from '../src/core.js';
import { htmlReport } from '../src/report.js';

process.chdir(fileURLToPath(new URL('../', import.meta.url)));
mkdirSync('docs', { recursive: true });
mkdirSync('examples', { recursive: true });
const result = review(demo());
writeFileSync('docs/index.html', htmlReport({ ...result, backtest: benchmark(demo(), 20) }));
writeFileSync('examples/review.json', JSON.stringify(result, null, 2) + '\n');
