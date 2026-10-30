/**
 * Token accounting for the agent. With the mock model every number is an
 * estimate (estimateTokens) and must be labeled "est." in the UI — never
 * show fake precision.
 */
import { estimateTokens } from "@/lib/utils/ai";

export interface StepUsage {
  stepId: string;
  inputTokens: number;
  outputTokens: number;
  cached?: boolean;
  source: "model" | "estimate";
}

/** USD per 1M tokens, for the Thinking tab's cost estimate. */
export const MODEL_PRICES: Record<string, { input: number; output: number }> = {
  "gpt-5-mini": { input: 0.25, output: 2 },
  "gpt-5": { input: 1.25, output: 10 },
  "claude-sonnet-4.5": { input: 3, output: 15 },
  "mock-local": { input: 0, output: 0 },
};

/** The model the Studio demo pretends to run. */
export const ACTIVE_MODEL = "gpt-5-mini";

export function estimateCostUsd(model: string, inputTokens: number, outputTokens: number): number {
  const price = MODEL_PRICES[model] ?? MODEL_PRICES["mock-local"];
  return (inputTokens * price.input + outputTokens * price.output) / 1_000_000;
}

export function usageForText(stepId: string, input: string, output: string): StepUsage {
  return { stepId, inputTokens: estimateTokens(input), outputTokens: estimateTokens(output), source: "estimate" };
}

/** Compact display: 420 -> "420", 4200 -> "4.2k", always suffixed "est." by the caller. */
export function formatTokens(n: number): string {
  if (n >= 10_000) return `${Math.round(n / 1000)}k`;
  if (n >= 1000) return `${(n / 1000).toFixed(1)}k`;
  return String(n);
}
