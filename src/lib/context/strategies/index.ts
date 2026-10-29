/** Strategy registry. */

import { slidingWindowStrategy } from "./sliding-window";
import { summarizeStrategy, mockSummarizer } from "./summarize";
import { hybridStrategy } from "./hybrid";
import type { TrimStrategy } from "./types";

const STRATEGIES: Record<TrimStrategy["name"], TrimStrategy> = {
  "sliding-window": slidingWindowStrategy,
  summarize: summarizeStrategy,
  hybrid: hybridStrategy,
};

/** Resolves a strategy by name (defaults to hybrid). */
export function getStrategy(name?: TrimStrategy["name"]): TrimStrategy {
  return STRATEGIES[name ?? "hybrid"];
}

export { slidingWindowStrategy } from "./sliding-window";
export { summarizeStrategy, mockSummarizer, summarizeAndWindow } from "./summarize";
export { hybridStrategy } from "./hybrid";
export { toUnits, unitSignature, lastUserUnits } from "./units";
export type { HistoryUnit, TrimInput, TrimResult, TrimStrategy } from "./types";
