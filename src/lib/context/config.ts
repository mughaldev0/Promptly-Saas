/** Engine defaults. Every value can be overridden per request. */

import type { BudgetPlan, LayerName } from "./types";

export interface ContextConfig {
  maxContextTokens: number;
  reserveOutputTokens: number;
  /** 0..0.3 fraction of max held back as a safety margin. */
  safetyMargin: number;
  strategy: "sliding-window" | "summarize" | "hybrid";
  /** Above this fraction of the history budget, summarization kicks in. */
  summaryTriggerRatio: number;
  /** Fraction of available tokens each layer may use (history gets the rest). */
  layerShares: Record<Exclude<LayerName, "history">, number>;
  /** Strip emails / keys / phone numbers before storing messages. */
  redactOnWrite: boolean;
  /** Max user message size in characters. */
  maxInputChars: number;
  /** Milliseconds within which duplicate idempotency keys are ignored. */
  idempotencyWindowMs: number;
  /** Per-request timeout. */
  requestTimeoutMs: number;
  maxRetries: number;
}

export const DEFAULT_CONFIG: ContextConfig = {
  maxContextTokens: 16_000,
  reserveOutputTokens: 2_000,
  safetyMargin: 0.1,
  strategy: "hybrid",
  summaryTriggerRatio: 0.7,
  layerShares: { system: 0.3, project: 0.08, chain: 0.12, memory: 0.08, retrieval: 0.08 },
  redactOnWrite: false,
  maxInputChars: 8_000,
  idempotencyWindowMs: 2_000,
  requestTimeoutMs: 30_000,
  maxRetries: 3,
};

/** Builds a BudgetPlan from config: allocates caps per layer, history gets the remainder. */
export function makeBudgetPlan(config: Partial<ContextConfig> = {}): BudgetPlan {
  const cfg: ContextConfig = { ...DEFAULT_CONFIG, ...config };
  const margin = Math.ceil(cfg.maxContextTokens * Math.min(0.3, Math.max(0, cfg.safetyMargin)));
  const available = cfg.maxContextTokens - cfg.reserveOutputTokens - margin;
  const layerCaps = {} as Record<LayerName, number>;
  let used = 0;
  for (const [name, share] of Object.entries(cfg.layerShares) as [Exclude<LayerName, "history">, number][]) {
    layerCaps[name] = Math.floor(available * share);
    used += layerCaps[name];
  }
  layerCaps.history = available - used;
  return {
    maxContextTokens: cfg.maxContextTokens,
    reserveOutputTokens: cfg.reserveOutputTokens,
    safetyMargin: cfg.safetyMargin,
    layerCaps,
    available,
  };
}
