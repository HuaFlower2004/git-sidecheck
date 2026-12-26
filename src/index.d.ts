export type Row = { id: string; files: string[]; rawSize?: number };
export type Change = { source: string; path: string; status: string };
export type Edge = { id: string; changes: Change[]; merged: boolean };
export type History = {
  history: Row[];
  timeline?: Edge[];
  name?: string;
  mode?: string;
  changed: string[];
  eligible?: string[];
  unstaged?: string[];
  reference?: string;
  shallow?: boolean;
  lineage?: { renames: number; merges: number };
};
export interface Policy {
  support: number;
  confidence: number;
  maxFiles: number;
  top: number;
  halfLife: number;
  lowerBound: number;
  minLift: number;
  ignore: string[];
}
export type Suggestion = {
  file: string;
  source: string;
  support: number;
  touched: number;
  occurrences: number;
  confidence: number;
  lift: number;
  lower: number;
  upper: number;
  frequency: number;
  weightedLift: number;
  score: number;
  samples: string[];
  unstaged: boolean;
  sources: number;
  additional: { source: string; support: number; touched: number }[];
};
export type Performance = {
  commits: number;
  trials: number;
  suggested: number;
  hits: number;
  k: number;
};
export type Benchmark = Performance & {
  baselineHits: number;
  cold: number;
  reciprocalRank: number | null;
  baselineReciprocalRank: number | null;
  coverage: number | null;
  hitRate: number | null;
  baselineRate: number | null;
};
export interface Review {
  version: 2;
  name: string;
  mode: string;
  reference: string;
  shallow: boolean;
  scanned: number;
  used: number;
  skipped: number;
  lineage: { renames: number; merges: number } | null;
  settings: Omit<Policy, 'ignore'> & { ignorePatterns: number };
  changed: { file: string; touched: number }[];
  matches: number;
  suggestions: Suggestion[];
  backtest?: Benchmark;
}
export const defaults: Policy;
export function options(input?: Partial<Policy>): Policy;
export function prepare(history: Row[], maxFiles: number, keep?: (path: string) => boolean): Row[];
export function wilson(successes: number, n: number): { lower: number; upper: number };
export function review(data: History, options?: Partial<Policy>): Review;
export function backtest(history: Row[], n: number, options?: Partial<Policy>): Performance;
export function benchmark(
  data: Pick<History, 'history' | 'timeline'>,
  n: number,
  options?: Partial<Policy>,
): Benchmark;
export function demo(): History;
export function matches(pattern: string, path: string): boolean;
export function markdown(report: Review): string;
