export const HEADROOM: number;
export interface SizeRow {
  key: string;
  path: string;
  raw: number;
  gzip: number;
}
export interface Budget {
  note?: string;
  totalGzip: number;
  gzip: Record<string, number>;
}
export function budgetKey(path: string): string;
export function measure(dir: string): SizeRow[];
export function makeBudget(sizes: SizeRow[]): Budget;
export function checkBudget(
  sizes: SizeRow[],
  budget: Budget,
): { violations: string[]; notes: string[]; total: number };
export function kb(bytes: number): string;
