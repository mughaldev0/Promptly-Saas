/** Token counter access point. */

import { estimateCounter } from "./estimate";
import type { TokenCounter } from "./counter";

let active: TokenCounter = estimateCounter;

/** Returns the active token counter (heuristic by default). */
export function getTokenCounter(): TokenCounter {
  return active;
}

/**
 * Installs a custom counter.
 * TODO: add a tiktoken/gpt-tokenizer adapter here (loaded lazily so the
 * WASM/bundle cost only lands when a real tokenizer is configured).
 */
export function setTokenCounter(counter: TokenCounter): void {
  active = counter;
}

export { estimateCounter, estimateTokens } from "./estimate";
export { makeTokenCounter, MESSAGE_OVERHEAD_TOKENS, type TokenCounter } from "./counter";
