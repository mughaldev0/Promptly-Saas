/** Human-readable report of a buildContext decision — powers the dev inspector. */

import type { ContextResult } from "../types";

export interface ExplainReport {
  lines: string[];
  keptCount: number;
  droppedCount: number;
  summarizedCount: number;
  totalTokens: number;
  byLayer: Record<string, number>;
}

/** Explains what was kept, summarized or dropped, and why. */
export function explainContext(result: ContextResult): ExplainReport {
  const lines: string[] = [];
  lines.push(`Total: ~${result.tokens.total} tokens`);
  for (const [layer, tokens] of Object.entries(result.tokens.byLayer)) {
    if (tokens > 0) lines.push(`  ${layer}: ~${tokens} tokens`);
  }
  const real = result.messages.filter((m) => !m.meta?.synthetic);
  lines.push(`Kept ${real.length} message(s) verbatim.`);
  const summarized = result.dropped.filter((d) => d.reason === "summarized");
  const budgeted = result.dropped.filter((d) => d.reason === "budget");
  if (summarized.length > 0) lines.push(`Summarized ${summarized.length} older message(s) into the rolling summary.`);
  if (budgeted.length > 0) lines.push(`Dropped ${budgeted.length} message(s) that did not fit the budget.`);
  if (result.summary) lines.push(`Summary: ${result.summary.slice(0, 160)}${result.summary.length > 160 ? "…" : ""}`);
  for (const warning of result.warnings) lines.push(`Warning: ${warning}`);
  return {
    lines,
    keptCount: real.length,
    droppedCount: result.dropped.length,
    summarizedCount: summarized.length,
    totalTokens: result.tokens.total,
    byLayer: result.tokens.byLayer,
  };
}
