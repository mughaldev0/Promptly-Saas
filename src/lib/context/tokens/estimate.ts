/** Default token counter: ~4 chars/token heuristic. Good enough for budgeting; swap for a real tokenizer later. */

import { makeTokenCounter, type TokenCounter } from "./counter";

/** ~4 characters per token, matching common English/code averages. */
export function estimateTokens(text: string): number {
  if (!text) return 0;
  return Math.ceil(text.length / 4);
}

/** Default heuristic counter used across the engine and tests. */
export const estimateCounter: TokenCounter = makeTokenCounter(estimateTokens);
