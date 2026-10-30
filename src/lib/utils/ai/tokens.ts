/**
 * Rough token estimation for the mock agent. ~4 chars per token with a
 * small overhead for JSON punctuation. Values are always labeled "est."
 * in the UI — never present them as exact.
 */
export function estimateTokens(text: string): number {
  if (!text) return 0;
  return Math.max(1, Math.ceil(text.length / 4));
}

/** Truncates text to approximately `maxTokens`, preferring line boundaries. */
export function truncateToTokens(text: string, maxTokens: number): { text: string; truncated: boolean } {
  const maxChars = maxTokens * 4;
  if (text.length <= maxChars) return { text, truncated: false };
  let cut = text.lastIndexOf("\n", maxChars);
  if (cut < maxChars * 0.5) cut = maxChars;
  return { text: text.slice(0, cut), truncated: true };
}
