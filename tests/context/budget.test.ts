import { describe, it, expect } from "vitest";
import {
  ConversationHistory,
  buildContext,
  getStrategy,
  makeBudgetPlan,
  toUnits,
  estimateCounter,
  mockSummarizer,
  type Message,
} from "@/lib/context";

let seq = 0;
const msg = (role: Message["role"], text: string, extra: Partial<Message> = {}): Message => ({
  id: `m${++seq}`,
  parentId: null,
  role,
  content: [{ type: "text", text }],
  createdAt: Date.now() + seq,
  ...extra,
});

/** Property-style: 200 randomized histories never exceed the budget. */
describe("token budget", () => {
  it("never exceeds the budget across 200 randomized histories", async () => {
    for (let run = 0; run < 200; run++) {
      const count = 5 + Math.floor(Math.random() * 40);
      const history = Array.from({ length: count }, (_, i) =>
        msg(i % 2 === 0 ? "user" : "assistant", "word ".repeat(Math.floor(Math.random() * 200) + 5)),
      );
      const plan = makeBudgetPlan({ maxContextTokens: 4000, reserveOutputTokens: 500 });
      const result = await buildContext({
        history,
        systemText: "You are helpful.",
        config: { maxContextTokens: 4000, reserveOutputTokens: 500 },
        strategy: getStrategy("hybrid"),
        summarizer: mockSummarizer,
      });
      // Kept (non-pinned) history + layers must fit the plan, unless pinned messages alone overflow.
      const byLayer = result.tokens.byLayer;
      const nonHistory = byLayer.system + byLayer.project + byLayer.chain + byLayer.memory + byLayer.retrieval;
      expect(nonHistory).toBeLessThanOrEqual(plan.available);
      const historyBudget = plan.available - nonHistory;
      const keptTokens = byLayer.history;
      const hasPinnedOverflow = result.warnings.some((w) => w.includes("Pinned"));
      if (!hasPinnedOverflow) {
        expect(keptTokens).toBeLessThanOrEqual(Math.max(historyBudget, 1));
      }
    }
  });
});

describe("strategies", () => {
  it("pinned messages survive every strategy", async () => {
    for (const name of ["sliding-window", "summarize", "hybrid"] as const) {
      const pinned = msg("user", "the original idea", { pinned: true });
      const filler = Array.from({ length: 30 }, (_, i) => msg("assistant", `filler ${i} `.repeat(50)));
      const result = await buildContext({
        history: [pinned, ...filler],
        systemText: "sys",
        config: { maxContextTokens: 2000, reserveOutputTokens: 200 },
        strategy: getStrategy(name),
        summarizer: mockSummarizer,
      });
      expect(result.messages.some((m) => m.id === pinned.id)).toBe(true);
      expect(result.dropped.some((d) => d.id === pinned.id)).toBe(false);
    }
  });

  it("the first user message survives even without an explicit pin", async () => {
    const idea = msg("user", "my app idea");
    const filler = Array.from({ length: 30 }, (_, i) => msg("assistant", `filler ${i} `.repeat(60)));
    for (const name of ["sliding-window", "summarize", "hybrid"] as const) {
      const result = await buildContext({
        history: [idea, ...filler],
        systemText: "sys",
        config: { maxContextTokens: 1500, reserveOutputTokens: 200 },
        strategy: getStrategy(name),
      });
      expect(result.messages.some((m) => m.id === idea.id)).toBe(true);
    }
  });

  it("tool_call / tool_result pairs are never split or orphaned", async () => {
    const toolCall = msg("assistant", "", {
      content: [{ type: "tool_call", toolCallId: "tc1", name: "write_file", args: { path: "a.ts" } }],
    });
    const toolResult = msg("tool", "", {
      content: [{ type: "tool_result", toolCallId: "tc1", name: "write_file", result: "ok", ok: true }],
    });
    const path = [
      msg("user", "start"),
      toolCall,
      toolResult,
      ...Array.from({ length: 20 }, (_, i) => msg("assistant", `x `.repeat(100) + i)),
    ];
    const units = toUnits(path, estimateCounter);
    // Units must group the pair.
    const group = units.find((u) => u.messages.some((m) => m.id === toolCall.id));
    expect(group?.messages.some((m) => m.id === toolResult.id)).toBe(true);
    // After trimming, a result is present only if its call is present.
    for (const name of ["sliding-window", "summarize", "hybrid"] as const) {
      const result = await buildContext({
        history: path,
        systemText: "sys",
        config: { maxContextTokens: 1500, reserveOutputTokens: 200 },
        strategy: getStrategy(name),
      });
      const ids = new Set(result.messages.map((m) => m.id));
      expect(ids.has(toolResult.id)).toBe(ids.has(toolCall.id));
    }
  });

  it("summarize reuses an unchanged segment's summary (summarizer called once)", async () => {
    let calls = 0;
    const counting = {
      summarize: async (messages: Message[], previous: string | null) => {
        calls++;
        return mockSummarizer.summarize(messages, previous);
      },
    };
    const history = [
      msg("user", "idea"),
      ...Array.from({ length: 30 }, (_, i) => msg(i % 2 ? "user" : "assistant", `turn ${i} `.repeat(60))),
    ];
    const opts = {
      history,
      systemText: "sys",
      config: { maxContextTokens: 1500, reserveOutputTokens: 200 },
      strategy: getStrategy("summarize"),
      summarizer: counting,
    } as const;
    const first = await buildContext(opts);
    expect(calls).toBe(1);
    expect(first.summary).toBeTruthy();
    const second = await buildContext({
      ...opts,
      previousSummary: { text: first.summary ?? "", signature: first.summarySignature ?? "" },
    });
    expect(calls).toBe(1); // unchanged segment — not recomputed
    expect(second.summary).toBe(first.summary);
  });

  it("keeps the last 2 user turns verbatim under summarization", async () => {
    const history = [
      msg("user", "first idea"),
      ...Array.from({ length: 10 }, (_, i) => msg("assistant", `reply ${i} `.repeat(80))),
      msg("user", "penultimate user turn marker"),
      msg("assistant", "answer ".repeat(80)),
      msg("user", "latest user turn marker"),
    ];
    const result = await buildContext({
      history,
      systemText: "sys",
      config: { maxContextTokens: 1200, reserveOutputTokens: 200 },
      strategy: getStrategy("summarize"),
    });
    const texts = result.messages.map((m) => m.content.map((p) => (p.type === "text" ? p.text : "")).join(""));
    expect(texts.some((t) => t.includes("penultimate user turn marker"))).toBe(true);
    expect(texts.some((t) => t.includes("latest user turn marker"))).toBe(true);
  });
});
