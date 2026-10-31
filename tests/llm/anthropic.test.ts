import { describe, expect, it } from "vitest";
import type { SseEvent } from "@/lib/llm/sse";
import { buildAnthropicRequest, mergeAlternating, parseAnthropicStream } from "@/lib/llm/protocols/anthropic";
import type { LlmEvent, LlmProviderConfig } from "@/lib/llm/types";

async function* sseOf(events: [string, Record<string, unknown>][]): AsyncGenerator<SseEvent> {
  for (const [event, data] of events) yield { event, data: JSON.stringify(data) };
}

async function collect(events: [string, Record<string, unknown>][]): Promise<LlmEvent[]> {
  const out: LlmEvent[] = [];
  for await (const ev of parseAnthropicStream(sseOf(events))) out.push(ev);
  return out;
}

const provider: LlmProviderConfig = {
  id: "anthropic",
  protocol: "anthropic",
  baseUrl: "https://api.anthropic.com/v1",
  authStyle: "x-api-key",
  chatPath: "messages",
  modelsPath: "models",
};

describe("anthropic protocol", () => {
  it("streams text and usage", async () => {
    const events = await collect([
      ["message_start", { type: "message_start", message: { usage: { input_tokens: 12, output_tokens: 1 } } }],
      ["content_block_start", { type: "content_block_start", index: 0, content_block: { type: "text", text: "" } }],
      ["content_block_delta", { type: "content_block_delta", index: 0, delta: { type: "text_delta", text: "Hi" } }],
      ["content_block_stop", { type: "content_block_stop", index: 0 }],
      ["message_delta", { type: "message_delta", delta: { stop_reason: "end_turn" }, usage: { output_tokens: 3 } }],
      ["message_stop", { type: "message_stop" }],
    ]);
    expect(events).toContainEqual({ type: "text_delta", text: "Hi" });
    expect(events).toContainEqual({ type: "finish", reason: "stop" });
    const usages = events.filter((e) => e.type === "usage");
    expect(usages[0]).toMatchObject({ usage: { inputTokens: 12 } });
  });

  it("maps thinking deltas to reasoning_delta", async () => {
    const events = await collect([
      ["content_block_start", { index: 0, content_block: { type: "thinking" } }],
      ["content_block_delta", { index: 0, delta: { type: "thinking_delta", thinking: "hmm" } }],
      ["message_delta", { delta: { stop_reason: "end_turn" } }],
    ]);
    expect(events[0]).toEqual({ type: "reasoning_delta", text: "hmm" });
  });

  it("assembles tool_use from input_json_delta chunks", async () => {
    const events = await collect([
      ["content_block_start", { index: 0, content_block: { type: "tool_use", id: "toolu_1", name: "get_time" } }],
      ["content_block_delta", { index: 0, delta: { type: "input_json_delta", partial_json: '{"tz"' } }],
      ["content_block_delta", { index: 0, delta: { type: "input_json_delta", partial_json: ':"UTC"}' } }],
      ["content_block_stop", { index: 0 }],
      ["message_delta", { delta: { stop_reason: "tool_use" } }],
    ]);
    expect(events).toContainEqual({ type: "tool_call_start", id: "toolu_1", name: "get_time" });
    expect(events).toContainEqual({ type: "tool_call_end", id: "toolu_1", args: { tz: "UTC" }, rawArgs: '{"tz":"UTC"}' });
    expect(events.at(-1)).toEqual({ type: "finish", reason: "tool_calls" });
  });

  it("surfaces error events", async () => {
    const events = await collect([["error", { type: "error", error: { type: "overloaded_error", message: "Overloaded" } }]]);
    expect(events[0]).toMatchObject({ type: "error", error: { code: "overloaded_error" } });
  });

  it("merges consecutive same-role messages", () => {
    const merged = mergeAlternating([
      { role: "user", content: [{ type: "text", text: "a" }] },
      { role: "user", content: [{ type: "tool_result", tool_use_id: "1", content: "ok", is_error: false }] },
      { role: "assistant", content: [{ type: "text", text: "b" }] },
    ]);
    expect(merged).toHaveLength(2);
    expect(merged[0].content).toHaveLength(2);
  });

  it("builds a request with browser header, system blocks and cache_control only on cacheable", () => {
    const built = buildAnthropicRequest(
      {
        providerId: "anthropic",
        model: "claude-x",
        system: [
          { text: "Stable instructions.", cacheable: true },
          { text: "Volatile context." },
        ],
        messages: [
          { role: "user", parts: [{ type: "text", text: "hi" }] },
          { role: "tool", parts: [{ type: "tool_result", id: "toolu_1", name: "t", ok: true, content: "done" }] },
        ],
        tools: [{ name: "get_time", description: "Time", parameters: { type: "object" } }],
      },
      provider,
      "sk-ant-test",
      { stream: true },
    );
    expect(built.headers["x-api-key"]).toBe("sk-ant-test");
    expect(built.headers["anthropic-version"]).toBe("2023-06-01");
    expect(built.headers["anthropic-dangerous-direct-browser-access"]).toBe("true");
    const body = JSON.parse(built.body);
    expect(body.max_tokens).toBe(4096);
    expect(body.system[0].cache_control).toEqual({ type: "ephemeral" });
    expect(body.system[1].cache_control).toBeUndefined();
    // tool result merged into the preceding user message
    expect(body.messages).toHaveLength(1);
    expect(body.messages[0].content[1].type).toBe("tool_result");
    expect(body.tools[0]).toEqual({ name: "get_time", description: "Time", input_schema: { type: "object" } });
  });

  it("maps images to base64 sources", () => {
    const built = buildAnthropicRequest(
      {
        providerId: "anthropic",
        model: "claude-x",
        messages: [{ role: "user", parts: [{ type: "image", mimeType: "image/png", dataBase64: "QUJD" }] }],
      },
      provider,
      null,
      { stream: true },
    );
    const body = JSON.parse(built.body);
    expect(body.messages[0].content[0]).toEqual({
      type: "image",
      source: { type: "base64", media_type: "image/png", data: "QUJD" },
    });
  });
});
