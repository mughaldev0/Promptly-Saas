/**
 * The context builder: assembles layered context (system, project, chain,
 * memory, retrieval, history) under a strict token budget. Unused layer
 * tokens flow to history; overflow is handled by the configured strategy.
 */

import { createId } from "../ids";
import { makeBudgetPlan, DEFAULT_CONFIG, type ContextConfig } from "../config";
import { getTokenCounter, type TokenCounter } from "../tokens";
import { getStrategy, toUnits, type TrimStrategy } from "../strategies";
import { renderProjectLayer, type ProjectFacts } from "../layers/project";
import { renderChainLayer } from "../layers/chain";
import { renderMemoryLayer } from "../layers/memory";
import { renderRetrievalLayer, type RetrievedSnippet } from "../layers/retrieval";
import { truncateToCap } from "./budget";
import type { PromptNode } from "../../chain";
import type { ContextResult, LayerName, Message, Summarizer } from "../types";

export interface BuildContextInput {
  /** Active linear history (oldest first), excluding the new user message. */
  history: Message[];
  /** The new user message being sent (always kept). */
  userMessage?: Message;
  /** Pre-rendered system prompt (byte-stable part). */
  systemText: string;
  project?: ProjectFacts;
  chain?: PromptNode[];
  memoryFacts?: import("../store/types").MemoryFact[];
  retrieval?: RetrievedSnippet[];
  config?: Partial<ContextConfig>;
  strategy?: TrimStrategy;
  counter?: TokenCounter;
  summarizer?: Summarizer;
  previousSummary?: { text: string; signature: string } | null;
}

const EMPTY_LAYERS: Record<LayerName, string> = {
  system: "",
  project: "",
  chain: "",
  memory: "",
  retrieval: "",
  history: "",
};

/** Assembles the final context for one request. */
export async function buildContext(input: BuildContextInput): Promise<ContextResult> {
  const cfg: ContextConfig = { ...DEFAULT_CONFIG, ...input.config };
  const plan = makeBudgetPlan(cfg);
  const counter = input.counter ?? getTokenCounter();
  const strategy = input.strategy ?? getStrategy(cfg.strategy);
  const warnings: string[] = [];

  const latestUserText = input.userMessage
    ? input.userMessage.content.map((p) => (p.type === "text" ? p.text : "")).join(" ")
    : "";

  // Render + truncate each layer to its cap.
  const layers: Record<LayerName, string> = { ...EMPTY_LAYERS };
  layers.system = truncateToCap(input.systemText, plan.layerCaps.system, counter);
  if (input.systemText && layers.system !== input.systemText) {
    warnings.push("System layer exceeded its cap and was truncated.");
  }
  layers.project = truncateToCap(renderProjectLayer(input.project ?? {}), plan.layerCaps.project, counter);
  layers.chain = renderChainLayer(input.chain ?? [], plan.layerCaps.chain, counter, latestUserText);
  layers.memory = renderMemoryLayer(input.memoryFacts ?? [], plan.layerCaps.memory, counter);
  layers.retrieval = renderRetrievalLayer(input.retrieval ?? [], plan.layerCaps.retrieval, counter);

  const byLayer: Record<LayerName, number> = {
    system: counter.count(layers.system),
    project: counter.count(layers.project),
    chain: counter.count(layers.chain),
    memory: counter.count(layers.memory),
    retrieval: counter.count(layers.retrieval),
    history: 0,
  };

  // Unused layer tokens flow to history.
  const layersUsed = byLayer.system + byLayer.project + byLayer.chain + byLayer.memory + byLayer.retrieval;
  const historyBudget = Math.max(0, plan.available - layersUsed);

  const historyMessages = [...input.history, ...(input.userMessage ? [input.userMessage] : [])];
  const units = toUnits(historyMessages, counter);
  const totalHistoryTokens = units.reduce((s, u) => s + u.tokens, 0);

  let kept = units;
  let dropped: ContextResult["dropped"] = [];
  let summary: string | undefined;
  let summarySignature: string | undefined;

  if (totalHistoryTokens > historyBudget) {
    const trimmed = await strategy.trim({
      units,
      budgetTokens: historyBudget,
      counter,
      ...(input.summarizer ? { summarizer: input.summarizer } : {}),
      previousSummary: input.previousSummary ?? null,
    });
    kept = trimmed.kept;
    dropped = trimmed.dropped;
    summary = trimmed.summary;
    summarySignature = trimmed.summarySignature;
    warnings.push(...trimmed.warnings);
  }

  byLayer.history = kept.reduce((s, u) => s + u.tokens, 0) + (summary ? counter.count(summary) : 0);

  // Assemble: synthetic system messages first, then the kept history.
  const systemBlocks = [
    layers.system,
    layers.project,
    layers.chain,
    layers.memory,
    layers.retrieval,
    summary ? `Conversation so far (summary):\n${summary}` : "",
  ].filter(Boolean);
  const system = systemBlocks.join("\n\n");
  const systemMessage: Message = {
    id: createId("sys"),
    parentId: null,
    role: "system",
    content: [{ type: "text", text: system }],
    createdAt: Date.now(),
    meta: { synthetic: true },
  };

  const messages: Message[] = [systemMessage, ...kept.flatMap((u) => u.messages)];
  const total = counter.count(system) + counter.countMessages(kept.flatMap((u) => u.messages));

  return {
    messages,
    system,
    tokens: { total, byLayer },
    dropped,
    ...(summary !== undefined ? { summary } : {}),
    ...(summarySignature !== undefined ? { summarySignature } : {}),
    warnings,
  };
}
