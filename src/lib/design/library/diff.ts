import type { TokenDoc, Category } from "./types";
import { getAt, requiredKeys } from "./schema";

export interface TokenChange { key: string; old: unknown; new: unknown }
export type SetDiff = Partial<Record<Category, TokenChange[]>> & { total: number };

const categoryOf = (key: string): Category => {
  const g = key.split(".")[0];
  return (g === "breakpoint" ? "z" : g) as Category;
};

function allKeys(a: TokenDoc, b: TokenDoc): string[] {
  const set = new Set([...requiredKeys(a), ...requiredKeys(b)]);
  return [...set];
}

/** Changed keys grouped by category with old and new values. */
export function diffSets(a: TokenDoc, b: TokenDoc): SetDiff {
  const out: SetDiff = { total: 0 };
  for (const key of allKeys(a, b)) {
    const av = getAt(a, key)?.value ?? getAt(a, key);
    const bv = getAt(b, key)?.value ?? getAt(b, key);
    if (JSON.stringify(av) === JSON.stringify(bv)) continue;
    const cat = categoryOf(key);
    (out[cat] ??= []).push({ key, old: av, new: bv });
    out.total++;
  }
  return out;
}

export const formatValue = (v: unknown): string =>
  v === undefined ? "(none)" : typeof v === "object" ? JSON.stringify(v) : String(v);
