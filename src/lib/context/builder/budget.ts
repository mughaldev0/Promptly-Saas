/** Budget helpers. The plan itself lives in config.ts (makeBudgetPlan). */

import type { BudgetPlan, ContextResult, LayerName } from "../types";
import type { TokenCounter } from "../tokens/counter";

/** Truncates layer text to its token cap (by characters, matching the heuristic counter). */
export function truncateToCap(text: string, capTokens: number, counter: TokenCounter): string {
  if (capTokens <= 0 || counter.count(text) <= capTokens) return text;
  const maxChars = capTokens * 4;
  return `${text.slice(0, Math.max(0, maxChars - 1))}…`;
}

/** Total tokens of a built context — must never exceed the plan's available budget. */
export function totalTokens(result: Pick<ContextResult, "tokens">): number {
  return result.tokens.total;
}

/** Recomputes byLayer totals after trimming. */
export function sumLayers(byLayer: Record<LayerName, number>): number {
  return Object.values(byLayer).reduce((a, b) => a + b, 0);
}
