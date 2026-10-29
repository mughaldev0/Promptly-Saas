/**
 * Summarize strategy: compress the oldest non-pinned units into a rolling
 * summary via an injected Summarizer. The summary is cached by segment
 * signature — unchanged segments are never re-summarized. The last two
 * user turns are always kept verbatim to guard against summary drift.
 */

import type { Summarizer } from "../types";
import { lastUserUnits, unitSignature } from "./units";
import type { HistoryUnit, TrimInput, TrimResult, TrimStrategy } from "./types";

/** Deterministic mock summarizer — real ones call a model on the server later. */
export const mockSummarizer: Summarizer = {
  async summarize(messages, previousSummary) {
    const turns = messages.map((m) => `${m.role}: ${m.content.length} part(s)`).join("; ");
    const prefix = previousSummary ? `${previousSummary} | ` : "";
    return `${prefix}Earlier conversation (${messages.length} messages): ${turns}`.slice(0, 500);
  },
};

/**
 * Shared summarize-and-window routine used by both the `summarize` and
 * `hybrid` strategies. `summaryReserveRatio` sets aside budget for the
 * summary text (hybrid); 0 means the summary competes with history (summarize).
 */
export async function summarizeAndWindow(input: TrimInput, summaryReserveRatio: number): Promise<TrimResult> {
  const { units, budgetTokens, counter, summarizer = mockSummarizer, previousSummary } = input;
  const warnings: string[] = [];

  const pinned = units.filter((u) => u.pinned);
  const guard = lastUserUnits(units, 2);
  const pinnedTokens = pinned.reduce((s, u) => s + u.tokens, 0);
  const summaryReserve = Math.floor(budgetTokens * summaryReserveRatio);
  const windowBudget = Math.max(0, budgetTokens - pinnedTokens - summaryReserve);

  // Recent verbatim window: newest unpinned units that fit, always including the guard units.
  const unpinned = units.filter((u) => !u.pinned);
  let used = 0;
  const keptRecent: HistoryUnit[] = [];
  for (let i = unpinned.length - 1; i >= 0; i--) {
    const unit = unpinned[i];
    if (guard.has(unit) || used + unit.tokens <= windowBudget) {
      keptRecent.unshift(unit);
      used += unit.tokens;
    }
  }

  const toSummarize = unpinned.filter((u) => !keptRecent.includes(u));
  const dropped: TrimResult["dropped"] = [];
  let summary: string | undefined;
  let summarySignature: string | undefined;

  if (toSummarize.length > 0) {
    const signature = unitSignature(toSummarize);
    if (previousSummary && previousSummary.signature === signature) {
      // Segment unchanged — reuse, never recompute.
      summary = previousSummary.text;
    } else {
      summary = await summarizer.summarize(toSummarize.flatMap((u) => u.messages), previousSummary?.text ?? null);
    }
    summarySignature = signature;
    dropped.push(...toSummarize.flatMap((u) => u.messages.map((m) => ({ id: m.id, reason: "summarized" as const }))));
    if (counter.count(summary) > Math.max(summaryReserve, 64)) {
      warnings.push("Summary exceeds its reserved budget; consider a stricter budget.");
    }
  }

  const kept = units.filter((u) => u.pinned || keptRecent.includes(u));
  const total = kept.reduce((s, u) => s + u.tokens, 0) + (summary ? counter.count(summary) : 0);
  if (total > budgetTokens) {
    warnings.push(`Pinned and guarded turns (${total} tokens) exceed the history budget (${budgetTokens}).`);
  }
  return { kept, dropped, summary, summarySignature, warnings };
}

export const summarizeStrategy: TrimStrategy = {
  name: "summarize",
  trim(input) {
    return summarizeAndWindow(input, 0);
  },
};
