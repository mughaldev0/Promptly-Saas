/**
 * Result shaper: keeps tool results compact for the model's context.
 * Large results are truncated by tokens with head/tail/key-lines kept;
 * the full raw result goes into a result store and is referenced as
 * resultRef so the UI (Thinking tab) can show the full output.
 */
import { estimateTokens, truncateToTokens, stableHash } from "@/lib/utils/ai";

export interface StoredResult {
  id: string;
  tool: string;
  result: string;
  tokens: number;
  at: number;
}

/** In-memory result store, keyed by id. Cleared with the conversation. */
const store = new Map<string, StoredResult>();

export function putResult(tool: string, result: string): StoredResult {
  const id = `res_${stableHash(`${tool}:${result.length}:${result.slice(0, 64)}`).slice(0, 12)}`;
  const entry: StoredResult = { id, tool, result, tokens: estimateTokens(result), at: Date.now() };
  store.set(id, entry);
  return entry;
}

export function getStoredResult(id: string): StoredResult | undefined {
  return store.get(id);
}

export function clearResultStore(): void {
  store.clear();
}

export interface ShapeOptions {
  /** Token budget for the model-visible result. */
  maxTokens?: number;
}

const DEFAULT_MAX_TOKENS = 1200;

/**
 * Summarizes a large text: keeps the head, the tail and lines matching
 * "key" patterns (errors, paths, numbers), joined with elision markers.
 */
export function summarizeText(text: string, maxTokens: number): string {
  const lines = text.split("\n");
  if (lines.length <= 40) {
    return truncateToTokens(text, maxTokens).text;
  }
  const head = lines.slice(0, 20);
  const tail = lines.slice(-10);
  const key = lines
    .slice(20, -10)
    .filter((l) => /error|fail|warn|\.tsx?:\d+|^\s*[-*+]|\b\d+(\.\d+)?\s?(ms|s|kb|bytes)\b/i.test(l))
    .slice(0, 10);
  const middle = key.length ? [`… (${lines.length - 30} lines elided; key lines:)`, ...key, "…"] : [`… (${lines.length - 30} lines elided) …`];
  return truncateToTokens([...head, ...middle, ...tail].join("\n"), maxTokens).text;
}

/**
 * Shapes a raw tool result for the model. If it fits the budget it is
 * returned as-is; otherwise the full result is stored and the model gets
 * a compact summary with a resultRef and instructions to fetch more.
 */
export function shapeResult(tool: string, rawResult: string, options: ShapeOptions = {}): string {
  const maxTokens = options.maxTokens ?? DEFAULT_MAX_TOKENS;
  if (estimateTokens(rawResult) <= maxTokens) return rawResult;

  const stored = putResult(tool, rawResult);
  let summary: string;
  try {
    const parsed: unknown = JSON.parse(rawResult);
    if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
      const obj = parsed as Record<string, unknown>;
      const compact: Record<string, unknown> = {};
      for (const [k, v] of Object.entries(obj)) {
        compact[k] = typeof v === "string" && estimateTokens(v) > maxTokens / 2 ? summarizeText(v, Math.floor(maxTokens / 2)) : v;
      }
      summary = JSON.stringify(compact);
    } else {
      summary = summarizeText(rawResult, maxTokens);
    }
  } catch {
    summary = summarizeText(rawResult, maxTokens);
  }

  return JSON.stringify({
    truncated: true,
    resultRef: stored.id,
    approxTokens: stored.tokens,
    summary,
    fetchMore: `Ask for this result again with a narrower query, or read the ${tool} output in the Thinking tab (result ${stored.id}).`,
  });
}
