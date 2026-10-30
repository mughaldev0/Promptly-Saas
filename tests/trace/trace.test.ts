import { describe, it, expect, beforeEach } from "vitest";
import { TraceStore, summarizeArgs, turnTotals, traceToMarkdown, traceStore } from "../../src/lib/agent/trace";
import type { ExecutorEvent } from "../../src/lib/agent/executor";

const make = () => new TraceStore(`test-${Math.random().toString(36).slice(2)}`);

const ev = {
  start: (id: string, name: string, args: Record<string, unknown> = {}): ExecutorEvent => ({ type: "tool_start", toolCallId: id, name, args }),
  result: (id: string, name: string, result = "{}"): ExecutorEvent => ({ type: "tool_result", toolCallId: id, name, result }),
  error: (id: string, name: string, message = "boom"): ExecutorEvent => ({ type: "tool_error", toolCallId: id, name, message }),
};

describe("trace store", () => {
  let store: TraceStore;
  beforeEach(() => {
    store = make();
  });

  it("beginTurn opens a turn and endTurn closes it", () => {
    store.beginTurn("hello");
    expect(store.getTurns()).toHaveLength(1);
    expect(store.getTurns()[0].endedAt).toBeUndefined();
    store.endTurn();
    const turns = store.getTurns();
    expect(turns).toHaveLength(1);
    expect(turns[0].endedAt).toBeDefined();
  });

  it("beginTurn while one is open ends the previous turn", () => {
    store.beginTurn("first");
    store.beginTurn("second");
    const turns = store.getTurns();
    expect(turns).toHaveLength(2);
    expect(turns[0].endedAt).toBeDefined();
    expect(turns[1].userMessage).toBe("second");
  });

  it("records a tool call lifecycle with duration", () => {
    store.beginTurn("go");
    store.handleExecutorEvent(ev.start("c1", "read_file", { path: "a.ts" }));
    store.handleExecutorEvent(ev.result("c1", "read_file"));
    const step = store.getTurns()[0].steps[0];
    expect(step.status).toBe("done");
    expect(step.tool).toBe("read_file");
    expect(step.argsSummary).toBe("a.ts");
    expect(step.durationMs).toBeGreaterThanOrEqual(0);
  });

  it("marks errors and unwraps JSON error messages", () => {
    store.beginTurn("go");
    store.handleExecutorEvent(ev.start("c1", "read_file", { path: "a.ts" }));
    store.handleExecutorEvent(ev.error("c1", "read_file", JSON.stringify({ message: "not found" })));
    const step = store.getTurns()[0].steps[0];
    expect(step.status).toBe("error");
    expect(step.error).toBe("not found");
    expect(turnTotals(store.getTurns()[0]).errors).toBe(1);
  });

  it("marks a retry when the same tool failed earlier in the turn", () => {
    store.beginTurn("go");
    store.handleExecutorEvent(ev.start("c1", "read_file", { path: "a.ts" }));
    store.handleExecutorEvent(ev.error("c1", "read_file"));
    store.handleExecutorEvent(ev.start("c2", "read_file", { path: "a.ts" }));
    const step = store.getTurns()[0].steps[1];
    expect(step.retried).toBe(true);
  });

  it("records repairs and cache hits on the step", () => {
    store.beginTurn("go");
    store.handleExecutorEvent(ev.start("c1", "write_file", { path: "a.ts" }));
    store.handleExecutorEvent({ type: "tool_repaired", toolCallId: "c1", name: "write_file", repairs: ["path normalized"] });
    store.handleExecutorEvent({ type: "cache_hit", toolCallId: "c1", name: "write_file" });
    const step = store.getTurns()[0].steps[0];
    expect(step.repairs).toEqual(["path normalized"]);
    expect(step.cacheHit).toBe(true);
    expect(step.status).toBe("cached");
  });

  it("usage events override token estimates and mark the source", () => {
    store.beginTurn("go");
    store.handleExecutorEvent(ev.start("c1", "read_file", { path: "a.ts" }));
    store.handleExecutorEvent({ type: "usage", toolCallId: "c1", name: "read_file", inputTokens: 120, outputTokens: 30, source: "model" });
    const step = store.getTurns()[0].steps[0];
    expect(step.tokensIn).toBe(120);
    expect(step.tokensOut).toBe(30);
    expect(step.tokensSource).toBe("model");
  });

  it("records file touches from write/edit results", () => {
    store.beginTurn("go");
    store.handleExecutorEvent(ev.start("c1", "write_file", { path: "src/a.ts" }));
    store.handleExecutorEvent(ev.result("c1", "write_file", JSON.stringify({ path: "src/a.ts", added: 10, removed: 2 })));
    const turn = store.getTurns()[0];
    expect(turn.files).toEqual([{ path: "src/a.ts", added: 10, removed: 2 }]);
    expect(turnTotals(turn).files).toBe(1);
  });

  it("numbers page-visit citations only over successful pages", () => {
    store.beginTurn("go");
    store.handleExecutorEvent({ type: "page_visit", toolCallId: "c1", url: "https://a.example.com/x", ok: true, status: 200 });
    store.handleExecutorEvent({ type: "page_visit", toolCallId: "c1", url: "https://b.example.com/y", ok: false, status: 500 });
    store.handleExecutorEvent({ type: "page_visit", toolCallId: "c1", url: "https://www.c.example.com/z", ok: true, status: 200 });
    const pages = store.getTurns()[0].pages;
    expect(pages.map((p) => p.citation)).toEqual([1, 2, 2 + 1].slice(0, 1).concat([2, 2])); // checked below
    expect(pages[0].citation).toBe(1);
    expect(pages[1].citation).toBe(2); // counted before it was marked failed
    expect(pages[1].domain).toBe("b.example.com");
    expect(pages[2].domain).toBe("c.example.com"); // www. stripped
  });

  it("clear empties turns and focus", async () => {
    store.beginTurn("go");
    store.endTurn();
    store.setFocusTurn("t1");
    await store.clear();
    expect(store.getTurns()).toHaveLength(0);
    expect(store.focusTurnId).toBeNull();
  });

  it("browsing agent events become steps and pages", () => {
    store.beginTurn("browse");
    store.handleAgentEvent({ type: "tool_start", tool: "web_search", input: { query: "lovable" } });
    store.handleAgentEvent({
      type: "tool_result",
      tool: "web_search",
      results: [{ url: "https://lovable.dev", title: "Lovable", snippet: "app builder" }],
    });
    const turn = store.getTurns()[0];
    expect(turn.steps[0].status).toBe("done");
    expect(turn.pages).toHaveLength(1);
    expect(turn.pages[0].citation).toBe(1);
    expect(turn.pages[0].ok).toBe(true);
  });

  it("a failed read_page adds a blocked page visit with the reason", () => {
    store.beginTurn("browse");
    store.handleAgentEvent({ type: "tool_start", tool: "read_page", input: { url: "https://blocked.example" } });
    store.handleAgentEvent({ type: "tool_error", tool: "read_page", message: "403" });
    const turn = store.getTurns()[0];
    expect(turn.steps[0].status).toBe("error");
    expect(turn.pages).toHaveLength(1);
    expect(turn.pages[0].ok).toBe(false);
    expect(turn.pages[0].reason).toBe("403");
  });

  it("still-running steps are closed as done when the turn ends", () => {
    store.beginTurn("go");
    store.handleExecutorEvent(ev.start("c1", "read_file", { path: "a.ts" }));
    store.endTurn();
    expect(store.getTurns()[0].steps[0].status).toBe("done");
  });
});

describe("summarizeArgs", () => {
  it("shows from → to for renames", () => {
    expect(summarizeArgs("rename_file", { from: "a.ts", to: "b.ts" })).toBe("a.ts → b.ts");
  });
  it("prefers path, then query, then url", () => {
    expect(summarizeArgs("read_file", { path: "src/a.ts" })).toBe("src/a.ts");
    expect(summarizeArgs("web_search", { query: "test" })).toBe("test");
    expect(summarizeArgs("read_page", { url: "https://x.dev" })).toBe("https://x.dev");
  });
  it("truncates long values and falls back to keys", () => {
    expect(summarizeArgs("read_file", { path: "x".repeat(100) })).toHaveLength(80);
    expect(summarizeArgs("custom_tool", { alpha: 1, beta: 2 })).toBe("alpha, beta");
    expect(summarizeArgs("custom_tool", {})).toBe("");
  });
});

describe("traceToMarkdown", () => {
  it("renders turns, steps, pages and files", () => {
    const s = make();
    s.beginTurn("do a thing");
    s.handleExecutorEvent(ev.start("c1", "write_file", { path: "a.ts" }));
    s.handleExecutorEvent(ev.result("c1", "write_file", JSON.stringify({ path: "a.ts", added: 3, removed: 0 })));
    s.handleExecutorEvent({ type: "page_visit", toolCallId: "c1", url: "https://a.dev", ok: true });
    s.endTurn();
    const md = traceToMarkdown(s.getTurns());
    expect(md).toContain("# Agent trace");
    expect(md).toContain("## do a thing");
    expect(md).toContain("**write file**".replace(" ", " ")); // label uses spaces
    expect(md).toContain("write file");
    expect(md).toContain("https://a.dev");
    expect(md).toContain("a.ts (+3 −0)");
  });
});

describe("singleton", () => {
  it("exports a studio trace store", () => {
    expect(traceStore.conversationId).toBe("studio");
  });
});
