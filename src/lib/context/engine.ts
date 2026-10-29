import type { ContextLayer, ContextMessage, ContextResult, ToolPair } from "./types";
import { buildSystemLayer } from "./layers/system";

export const CONTEXT_BUDGET = 32_000; // tokens

const estimate = (text: string) => Math.ceil(text.split(/\s+/).filter(Boolean).length * 1.33);

export interface ProjectFact {
  key: string;
  value: string;
}

/**
 * The context engine. Holds the conversation, atomic tool call/result pairs
 * and the project layer (facts the user confirmed, e.g. question answers).
 */
export class ContextEngine {
  private conversation: ContextMessage[] = [];
  private toolPairs: ToolPair[] = [];
  private projectFacts = new Map<string, string>();

  addMessage(role: ContextMessage["role"], content: string): void {
    this.conversation.push({ role, content });
  }

  /** Tool calls and results are appended only as an atomic pair. */
  addToolPair(pair: ToolPair): void {
    this.toolPairs.push({ ...pair, args: { ...pair.args } });
  }

  getToolPairs(): ToolPair[] {
    return [...this.toolPairs];
  }

  /** Write a confirmed fact into the project layer (e.g. an answered question). */
  setProjectFact(key: string, value: string): void {
    this.projectFacts.set(key, value);
  }

  getProjectFact(key: string): string | undefined {
    return this.projectFacts.get(key);
  }

  /** Assemble the full context for one request, respecting the token budget. */
  build(opts: { browsing?: boolean; mode?: string } = {}): ContextResult {
    const { layer, footer, stats } = buildSystemLayer({ browsing: opts.browsing, mode: opts.mode });
    const layers: ContextLayer[] = [layer];

    if (this.projectFacts.size > 0) {
      const facts = [...this.projectFacts.entries()].map(([k, v]) => `- ${k}: ${v}`).join("\n");
      layers.push({
        name: "project",
        cacheable: false,
        messages: [{ role: "system", content: `Confirmed project decisions:\n${facts}` }],
      });
    }

    const toolMessages: ContextMessage[] = this.toolPairs.flatMap((p) => [
      { role: "assistant" as const, content: `Called ${p.name}(${JSON.stringify(p.args)})` },
      { role: "tool" as const, content: p.result },
    ]);
    layers.push({ name: "tools", cacheable: false, messages: toolMessages });
    layers.push({ name: "conversation", cacheable: false, messages: [...this.conversation] });
    layers.push(footer);

    // Trim oldest conversation messages until within budget.
    let totalTokens = layers.reduce(
      (sum, l) => sum + l.messages.reduce((s, m) => s + estimate(m.content), 0),
      0,
    );
    const convo = layers.find((l) => l.name === "conversation")!;
    while (totalTokens > CONTEXT_BUDGET && convo.messages.length > 1) {
      const dropped = convo.messages.shift()!;
      totalTokens -= estimate(dropped.content);
    }

    return {
      messages: layers.flatMap((l) => l.messages),
      layers,
      totalTokens,
      budget: CONTEXT_BUDGET,
      stats: { systemWords: stats.systemWords, systemTokens: stats.systemTokens },
    };
  }

  /** One-line inspector summary, e.g. "System instruction: 18088 words / ~24057 tokens". */
  inspectorLine(opts: { browsing?: boolean } = {}): string {
    const { stats } = buildSystemLayer(opts);
    return `System instruction: ${stats.systemWords.toLocaleString()} words / ~${stats.systemTokens.toLocaleString()} tokens`;
  }
}

export const contextEngine = new ContextEngine();
