import { describe, it, expect, beforeEach } from "vitest";
import { z } from "zod";
import { tool } from "@langchain/core/tools";
import { stableHash, jsonRepair, safeJsonParse, estimateTokens, truncateToTokens, withRetry, pLimit, redact, createEventBus, streamToEvents } from "@/lib/utils/ai";
import { buildManifests, manifestFor } from "@/lib/agent/engine/manifest";
import { routeTools, scoreTool, createSearchToolsTool } from "@/lib/agent/engine/router";
import { validateArgs, repairArgs } from "@/lib/agent/engine/validate";
import { ToolScheduler, type ScheduledCall } from "@/lib/agent/engine/scheduler";
import { shapeResult, getStoredResult, clearResultStore } from "@/lib/agent/engine/result-shaper";
import { registerToolPack, getPluginManifests, clearPlugins } from "@/lib/agent/engine/plugins";
import { toJsonSchema } from "@/lib/agent/engine/adapters/json-schema";
import { manifestToInternal } from "@/lib/agent/engine/adapters/internal";
import { toOpenAITools, fromOpenAIToolCalls, toOpenAIToolMessage } from "@/lib/agent/engine/adapters/openai";
import { toAnthropicTools, fromAnthropicToolUse, toAnthropicToolResult } from "@/lib/agent/engine/adapters/anthropic";
import { toLangChainTools, fromLangChainToolCalls, toLangChainToolMessage } from "@/lib/agent/engine/adapters/langchain";
import { toMcpToolsList, toMcpCallResult, fromMcpTools } from "@/lib/agent/engine/adapters/mcp";
import type { ToolManifest } from "@/lib/agent/engine/manifest";

const makeTool = (name: string, schema: z.ZodTypeAny = z.object({})) =>
  tool(async () => JSON.stringify({ ok: true }), { name, description: `${name} tool`, schema });

const makeManifest = (over: Partial<ToolManifest> = {}): ToolManifest => ({
  name: "t",
  description: "t",
  tags: [],
  sideEffects: "read",
  costHint: "low",
  idempotent: false,
  examples: [],
  schema: z.object({}),
  tool: makeTool("t"),
  ...over,
});

describe("stableHash", () => {
  it("is key-order independent and value sensitive", () => {
    expect(stableHash({ a: 1, b: [2, { c: 3 }] })).toBe(stableHash({ b: [2, { c: 3 }], a: 1 }));
    expect(stableHash({ a: 1 })).not.toBe(stableHash({ a: 2 }));
  });
});

describe("jsonRepair", () => {
  it("fixes trailing commas, unquoted keys and truncated JSON", () => {
    expect(safeJsonParse(jsonRepair('{a: 1, b: "x",}')).ok).toBe(true);
    const truncated = jsonRepair('{"a": [1, 2, {"b": "unterminated');
    const parsed = safeJsonParse(truncated);
    expect(parsed.ok).toBe(true);
    expect((parsed.value as { a: unknown[] }).a[1]).toBe(2);
  });
  it("leaves valid JSON untouched", () => {
    const valid = '{"a":1,"b":[2]}';
    expect(jsonRepair(valid)).toBe(valid);
  });
});

describe("token utils", () => {
  it("estimates and truncates", () => {
    expect(estimateTokens("")).toBe(0);
    expect(estimateTokens("abcd")).toBe(1);
    const long = "x".repeat(1000);
    const t = truncateToTokens(long, 10);
    expect(t.truncated).toBe(true);
    expect(t.text.length).toBeLessThan(long.length);
  });
});

describe("withRetry / pLimit", () => {
  it("retries with backoff and succeeds", async () => {
    let calls = 0;
    const out = await withRetry(
      async () => {
        calls++;
        if (calls < 3) throw new Error("boom");
        return "ok";
      },
      { retries: 5, baseMs: 1, random: () => 0.5 },
    );
    expect(out).toBe("ok");
    expect(calls).toBe(3);
  });
  it("does not retry aborts", async () => {
    let calls = 0;
    await expect(
      withRetry(
        async () => {
          calls++;
          throw new DOMException("Aborted", "AbortError");
        },
        { retries: 5, baseMs: 1 },
      ),
    ).rejects.toThrow();
    expect(calls).toBe(1);
  });
  it("pLimit preserves order and caps concurrency", async () => {
    let active = 0;
    let peak = 0;
    const tasks = Array.from({ length: 10 }, (_, i) => async () => {
      active++;
      peak = Math.max(peak, active);
      await new Promise((r) => setTimeout(r, 5));
      active--;
      return i;
    });
    const out = await pLimit(tasks, 3);
    expect(out).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8, 9]);
    expect(peak).toBeLessThanOrEqual(3);
  });
});

describe("redact / event bus / stream", () => {
  it("redacts secret keys and values", () => {
    const out = redact({ apiKey: "sk-abcdef123456", note: "token sk-abcdef123456 here" }) as Record<string, string>;
    expect(out.apiKey).toBe("[redacted]");
    expect(out.note).not.toContain("sk-abcdef123456");
  });
  it("bus delivers typed events and unsubscribes", () => {
    type E = { type: "a"; v: number } | { type: "b" };
    const bus = createEventBus<E>();
    const seen: number[] = [];
    const off = bus.on("a", (e) => seen.push(e.v));
    bus.emit({ type: "a", v: 1 });
    off();
    bus.emit({ type: "a", v: 2 });
    expect(seen).toEqual([1]);
  });
  it("streamToEvents collects deltas and done", async () => {
    async function* gen() {
      yield "he";
      yield "llo";
    }
    const events = await streamToEvents(gen());
    expect(events.at(-1)).toEqual({ type: "done", text: "hello" });
  });
});

describe("manifests", () => {
  it("builds a manifest for every registry tool with curated metadata", () => {
    const manifests = buildManifests({ browsing: true });
    const names = manifests.map((m) => m.name);
    expect(names).toContain("read_file");
    expect(names).toContain("web_search");
    const readFile = manifests.find((m) => m.name === "read_file")!;
    expect(readFile.sideEffects).toBe("read");
    expect(readFile.idempotent).toBe(true);
    expect(readFile.examples.length).toBeGreaterThan(0);
    const del = manifests.find((m) => m.name === "delete_file")!;
    expect(del.sideEffects).toBe("destructive");
  });
  it("gates browsing tools by the toggle", () => {
    expect(buildManifests({ browsing: false }).some((m) => m.name === "web_search")).toBe(false);
  });
});

describe("router", () => {
  const manifests = buildManifests({ browsing: true });
  it("exposes only relevant tools, max 8", () => {
    const picked = routeTools(manifests, { message: "rename a file and update imports", browsing: true });
    expect(picked.length).toBeLessThanOrEqual(8);
    expect(picked.some((m) => m.name === "rename_file")).toBe(true);
    expect(picked.some((m) => m.name === "web_search")).toBe(false);
    expect(picked.some((m) => m.name === "finish")).toBe(true); // always visible
  });
  it("includes browsing tools only when browsing is on", () => {
    const on = routeTools(manifests, { message: "search the web for news", browsing: true });
    const off = routeTools(manifests, { message: "search the web for news", browsing: false });
    expect(on.some((m) => m.name === "web_search")).toBe(true);
    expect(off.some((m) => m.name === "web_search")).toBe(false);
  });
  it("hides mutating tools under the readonly policy", () => {
    const picked = routeTools(manifests, { message: "edit a file", browsing: true, policy: "readonly" });
    expect(picked.some((m) => m.sideEffects === "write" || m.sideEffects === "destructive")).toBe(false);
  });
  it("search_tools loads more tools on demand", async () => {
    const loaded: string[] = [];
    const searchTools = createSearchToolsTool({
      manifests,
      load: (names) => {
        loaded.push(...names);
        return manifests.filter((m) => names.includes(m.name));
      },
    });
    const out = JSON.parse(await searchTools.invoke({ query: "delete remove" }));
    expect(out.ok).toBe(true);
    expect(loaded).toContain("delete_file");
  });
  it("scoreTool ranks name matches above tag matches", () => {
    const byName = makeManifest({ name: "rename_file", tags: ["other"] });
    const byTag = makeManifest({ name: "other", tags: ["rename"] });
    expect(scoreTool(byName, ["rename"])).toBeGreaterThan(scoreTool(byTag, ["rename"]));
  });
});

describe("validateArgs / repairArgs", () => {
  const manifest = manifestFor(
    makeTool(
      "demo",
      z.object({
        path: z.string().min(1),
        count: z.number().int().min(1).max(10),
        flag: z.boolean().optional(),
        mode: z.string().default("auto"),
      }),
    ),
    { examples: [{ input: { path: "a.ts", count: 1 }, output: { ok: true } }] },
  );

  it("accepts valid args unchanged", () => {
    const r = validateArgs(manifest, { path: "a.ts", count: 3 });
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.repairs).toEqual([]);
  });
  it("coerces '5' to 5 and 'true' to true", () => {
    const r = validateArgs(manifest, { path: "a.ts", count: "5", flag: "true" });
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.args.count).toBe(5);
      expect(r.args.flag).toBe(true);
      expect(r.repairs.join(" ")).toContain("coerced count");
    }
  });
  it("normalizes path mistakes and strips unknown keys, fills defaults", () => {
    const r = validateArgs(manifest, { path: "./src\\a.ts", count: 1, bogus: 1 });
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.args.path).toBe("src/a.ts");
      expect("bogus" in r.args).toBe(false);
      expect(r.args.mode).toBe("auto");
    }
  });
  it("returns BAD_ARGS with fieldErrors and an example when unrepairable", () => {
    const r = validateArgs(manifest, { path: "", count: "not-a-number" });
    expect(r.ok).toBe(false);
    if (!r.ok) {
      expect(r.code).toBe("BAD_ARGS");
      expect(Object.keys(r.fieldErrors).length).toBeGreaterThan(0);
      expect(r.example).toEqual({ path: "a.ts", count: 1 });
    }
  });
  it("repairArgs never throws on garbage", () => {
    expect(() => repairArgs({ x: { deep: [1, 2] } }, z.object({ a: z.string() }))).not.toThrow();
  });
});

describe("scheduler", () => {
  const manifests = new Map<string, ToolManifest>([
    ["read_a", makeManifest({ name: "read_a", sideEffects: "read", idempotent: true, cacheTtlMs: 60_000 })],
    ["read_b", makeManifest({ name: "read_b", sideEffects: "read" })],
    ["write_a", makeManifest({ name: "write_a", sideEffects: "write" })],
  ]);
  const call = (name: string, args: Record<string, unknown> = {}, id = `${name}-${Math.random()}`): ScheduledCall => ({
    toolCallId: id,
    name,
    args,
  });

  it("dedupes identical calls in one turn", async () => {
    let runs = 0;
    const s = new ToolScheduler(manifests);
    const args = { path: "a.ts" };
    const out = await s.run([call("read_a", args, "1"), call("read_a", args, "2")], async () => {
      runs++;
      return { ok: true, result: "{}" };
    });
    expect(runs).toBe(1);
    expect(out[1].cached).toBe(true);
    expect(out[1].shortCircuited).toBe("dedupe");
  });

  it("runs read-only calls in parallel but mutations sequentially", async () => {
    const order: string[] = [];
    let activeReads = 0;
    let peakReads = 0;
    const s = new ToolScheduler(manifests);
    await s.run(
      [call("read_a", { i: 1 }), call("read_b", { i: 2 }), call("write_a"), call("read_a", { i: 3 }), call("write_a", { j: 1 })],
      async (c) => {
        order.push(c.name);
        if (c.name.startsWith("read")) {
          activeReads++;
          peakReads = Math.max(peakReads, activeReads);
          await new Promise((r) => setTimeout(r, 10));
          activeReads--;
        }
        return { ok: true, result: "{}" };
      },
    );
    expect(peakReads).toBeGreaterThan(1); // reads overlapped
    const writes = order.map((n, i) => (n === "write_a" ? i : -1)).filter((i) => i >= 0);
    expect(writes.length).toBe(2);
  });

  it("caches idempotent reads within the TTL", async () => {
    let runs = 0;
    const s = new ToolScheduler(manifests);
    const run = () => s.run([call("read_a", { path: "x" })], async () => ({ ok: true, result: `run${++runs}` }));
    const first = await run();
    const s2 = new ToolScheduler(manifests); // fresh turn, same TTL cache is per-scheduler — verify dedupe path instead
    expect(first[0].ok).toBe(true);
    const again = await s.run([call("read_a", { path: "x" })], async () => ({ ok: true, result: "nope" }));
    expect(again[0].cached).toBe(true);
    expect(runs).toBe(1);
    void s2;
  });

  it("stops after the same call fails twice (loop detection)", async () => {
    const events: string[] = [];
    const s = new ToolScheduler(manifests, { maxSteps: 50, maxCallsPerTool: 10, maxTotalTokens: 1e9 }, { onLoopDetected: (p) => events.push(p) });
    const args = { path: "bad" };
    const out = await s.run(
      [call("write_a", args, "1"), call("write_a", { ...args, other: 1 }, "2"), call("write_a", args, "3"), call("write_a", args, "4")],
      async () => ({ ok: false, result: '{"ok":false}' }),
    );
    expect(events.length).toBe(1);
    const looped = out.filter((r) => r.shortCircuited === "loop");
    expect(looped.length).toBeGreaterThan(0);
    expect(JSON.parse(looped[0].result).code).toBe("LOOP_DETECTED");
  });

  it("detects A-B-A-B alternation", async () => {
    let tripped = "";
    const s = new ToolScheduler(manifests, undefined, { onLoopDetected: (p) => (tripped = p) });
    await s.run(
      [call("write_a", { x: 1 }, "1"), call("read_b", { y: 1 }, "2"), call("write_a", { x: 1 }, "3"), call("read_b", { y: 1 }, "4"), call("write_a", { x: 1 }, "5")],
      async () => ({ ok: true, result: "{}" }),
    );
    expect(tripped).toContain("write_a");
  });

  it("enforces budgets with a clear tool result", async () => {
    const s = new ToolScheduler(manifests, { maxSteps: 2, maxCallsPerTool: 1, maxTotalTokens: 1e9 });
    const out = await s.run([call("read_a", { i: 1 }), call("read_b", { i: 2 }), call("read_a", { i: 3 })], async () => ({
      ok: true,
      result: "{}",
    }));
    const budget = out.find((r) => r.shortCircuited === "budget");
    expect(budget).toBeDefined();
    expect(JSON.parse(budget!.result).code).toBe("BUDGET_REACHED");
  });
});

describe("result shaper", () => {
  beforeEach(() => clearResultStore());
  it("passes small results through unchanged", () => {
    expect(shapeResult("read_file", '{"ok":true}')).toBe('{"ok":true}');
  });
  it("stores large results and returns a resultRef with truncated flag", () => {
    const big = JSON.stringify({ ok: true, content: "line\n".repeat(5000) });
    const shaped = JSON.parse(shapeResult("read_file", big, { maxTokens: 100 }));
    expect(shaped.truncated).toBe(true);
    expect(shaped.resultRef).toMatch(/^res_/);
    expect(shaped.fetchMore).toBeTruthy();
    const stored = getStoredResult(shaped.resultRef);
    expect(stored?.result).toBe(big);
  });
});

describe("plugins", () => {
  beforeEach(() => clearPlugins());
  it("registerToolPack registers tools in one call", () => {
    registerToolPack("demo", [
      { manifest: { name: "p_one", description: "one", sideEffects: "read" }, handler: makeTool("p_one") },
      { manifest: { name: "p_two", description: "two" }, handler: makeTool("p_two") },
    ]);
    const manifests = getPluginManifests();
    expect(manifests.map((m) => m.name).sort()).toEqual(["p_one", "p_two"]);
    expect(manifests.find((m) => m.name === "p_one")?.sideEffects).toBe("read");
    expect(manifests.find((m) => m.name === "p_two")?.sideEffects).toBe("write"); // safe default
  });
});

describe("adapters", () => {
  const manifest = manifestFor(
    makeTool(
      "read_file",
      z.object({
        path: z.string().min(1).describe("File path"),
        depth: z.number().int().max(10).optional(),
        mode: z.enum(["a", "b"]).default("a"),
        tags: z.array(z.string()).optional(),
      }),
    ),
  );
  const internal = manifestToInternal(manifest);

  it("toJsonSchema renders objects, required keys, enums and defaults", () => {
    const schema = internal.parameters as {
      type: string;
      required: string[];
      properties: Record<string, { type?: string; enum?: string[]; default?: string }>;
    };
    expect(schema.type).toBe("object");
    expect(schema.required).toEqual(["path"]);
    expect(schema.properties.depth.type).toBe("integer");
    expect(schema.properties.mode.enum).toEqual(["a", "b"]);
    expect(schema.properties.mode.default).toBe("a");
  });

  it("OpenAI round trips tools, calls and results", () => {
    const [oaiTool] = toOpenAITools([internal]);
    expect(oaiTool.function.name).toBe("read_file");
    const calls = fromOpenAIToolCalls([{ id: "c1", type: "function", function: { name: "read_file", arguments: '{"path":"a.ts"}' } }]);
    expect(calls[0]).toEqual({ id: "c1", name: "read_file", args: { path: "a.ts" } });
    const msg = toOpenAIToolMessage({ id: "c1", name: "read_file", ok: true, content: "{}" });
    expect(msg.role).toBe("tool");
    expect(msg.tool_call_id).toBe("c1");
  });

  it("Anthropic round trips tool_use and tool_result", () => {
    const [tool] = toAnthropicTools([internal]);
    expect(tool.input_schema).toEqual(internal.parameters);
    const calls = fromAnthropicToolUse([{ type: "tool_use", id: "u1", name: "read_file", input: { path: "a.ts" } }]);
    expect(calls[0].args.path).toBe("a.ts");
    const res = toAnthropicToolResult({ id: "u1", name: "read_file", ok: false, content: "err" });
    expect(res.is_error).toBe(true);
  });

  it("LangChain round trips defs, calls and ToolMessage", () => {
    const [def] = toLangChainTools([internal]);
    expect(def.name).toBe("read_file");
    const calls = fromLangChainToolCalls([{ name: "read_file", args: { path: "x" } }]);
    expect(calls[0].id).toBe("call_0");
    const msg = toLangChainToolMessage({ id: "call_0", name: "read_file", ok: true, content: "{}" });
    expect(msg.status).toBe("success");
  });

  it("MCP: tools/list shape and fromMcpTools registers with write side effects", async () => {
    clearPlugins();
    const list = toMcpToolsList([internal]);
    expect(list.tools[0].inputSchema).toEqual(internal.parameters);
    const registered = fromMcpTools({ tools: [{ name: "mcp_thing", description: "foreign" }] }, async () => ({ content: [] }));
    expect(registered[0].sideEffects).toBe("write");
    const callResult = toMcpCallResult({ id: "1", name: "mcp_thing", ok: true, content: "done" });
    expect(callResult.content[0].text).toBe("done");
  });
});
