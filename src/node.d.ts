import type { Review, History } from './index.js';
export function collect(options?: {
  repo?: string;
  base?: string;
  limit?: number;
  staged?: boolean;
  file?: string[];
  follow?: boolean;
}): History;
export function htmlReport(report: Review): string;
