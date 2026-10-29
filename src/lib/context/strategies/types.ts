/** Trimming strategies: how history is shrunk to fit the history budget. */

import type { Message, Summarizer } from "../types";
import type { TokenCounter } from "../tokens/counter";

/**
 * A trim unit: one message, or an assistant tool_call message grouped with
 * its tool_result messages. Units are indivisible — a strategy may keep or
 * drop a unit, never split it.
 */
export interface HistoryUnit {
  messages: Message[];
  tokens: number;
  /** Pinned units (or the first user message stating the idea) are never dropped. */
  pinned: boolean;
  /** True when the unit contains a tool_call/tool_result pair. */
  isToolGroup: boolean;
}

export interface TrimInput {
  units: HistoryUnit[];
  /** Token budget available for kept history units + summary. */
  budgetTokens: number;
  counter: TokenCounter;
  summarizer?: Summarizer;
  /** Cached summary of a previously trimmed segment. */
  previousSummary?: { text: string; signature: string } | null;
  /** Fraction of the budget reserved for the summary text (hybrid). */
  summaryReserveRatio?: number;
}

export interface TrimResult {
  kept: HistoryUnit[];
  dropped: { id: string; reason: "budget" | "summarized" }[];
  summary?: string;
  /** Signature of the summarized segment, for reuse on the next build. */
  summarySignature?: string;
  warnings: string[];
}

export interface TrimStrategy {
  readonly name: "sliding-window" | "summarize" | "hybrid";
  trim(input: TrimInput): Promise<TrimResult>;
}
