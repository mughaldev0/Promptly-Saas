import { describe, expect, it } from "vitest";
import type { SseEvent } from "@/lib/llm/sse";
import { parseOpenAiStream, buildOpenAiRequest, isStreamOptionsRejection } from "@/lib/llm/protocols/openai";
import type { LlmEvent, LlmProviderConfig } from "@/lib/llm/types";

async function* sseOf(datas: (string | Record<string, unknown>)[]): AsyncGenerator<SseEvent> {
  for (const d of datas) yield { data: typeof d === "string" ? d : JSON.stringify(d) };
}

async function collect(datas: (string | Record<string, unknown>)[]): Promise<LlmEvent[]> {
  const out: LlmEvent[] = [];
  for await (const ev of parseOpenAiStream(sseOf(datas))) out.push(ev);
  return out;
}

const provider: LlmProviderConfig = {
  id: "openai",
  protocol: "openai",
  baseUrl: "https://api.openai.com/v1",
  authStyle: "bearer",
  chatPath: "chat/completions",
  modelsPath: "models",
};

describe("openai protocol", () => {
  it("streams text deltas and stop finish", async () => {
    const events = await collect([
      { choices: [{ delta: { content: "Hello" }, finish_reason: null }] },
      { choices: [{ delta: { content: " world" }, finish_reason: "stop" }] },
      "[DONE]",
    ]);
    expect(events).toEqual([
      { type: "text_delta", text: "Hello" },
      { type: "text_delta", text: " world" },
      { type: "finish", reason: "stop" },
    ]);
  });

  it("maps reasoning_content to reasoning_delta", async () => {
    const events = await collect([{ choices: [{ delta: { reasoning_content: "thinking…" } }] }, "[DONE]"]);
    expect(events[0]).toEqual({ type: "reasoning_delta", text: "thinking…" });
  });

  it("assembles parallel tool calls with args split across chunks", async () => {
    const events = await collect([
      {
        choices: [
          {
            delta: {
              tool_calls: [
                { index: 0, id: "call_a", function: { name: "get_time", arguments: '{"tz":' } },
                { index: 1, id: "call_b", function: { name: "get_date", arguments: "{}" } },
              ],
            },
            finish_reason: null,
          },
        ],
      },
      { choices: [{ delta: { tool_calls: [{ index: 0, function: { arguments: '"UTC"}' } }] }, finish_reason: "tool_calls" }] },
      "[DONE]",
    ]);
    const starts = events.filter((e) => e.type === "tool_call_start");
    const ends = events.filter((e) => e.type === "tool_call_end");
    expect(starts).toHaveLength(2);
    expect(ends).toHaveLength(2);
    expect(ends.find((e) => e.type === "tool_call_end" && e.id === "call_a")).toMatchObject({ args: { tz: "UTC" } });
    expect(events.at(-1)).toEqual({ type: "finish", reason: "tool_calls" });
  });

  it("emits usage including cached tokens", async () => {
    const events = await collect([
      { choices: [], usage: { prompt_tokens: 10, completion_tokens: 5, prompt_tokens_details: { cached_tokens: 4 } } },
      "[DONE]",
    ]);
    expect(events[0]).toEqual({ type: "usage", usage: { inputTokens: 10, outputTokens: 5, cachedTokens: 4 } });
  });

  it("maps finish reasons", async () => {
    for (const [wire, reason] of [
      ["length", "length"],
      ["content_filter", "content_filter"],
    ] as const) {
      const events = await collect([{ choices: [{ delta: {}, finish_reason: wire }] }, "[DONE]"]);
      expect(events[0]).toEqual({ type: "finish", reason });
    }
  });

  it("surfaces mid-stream errors", async () => {
    const events = await collect([{ error: { message: "boom", code: "server_error" } }]);
    expect(events[0]).toMatchObject({ type: "error", error: { code: "server_error", message: "boom" } });
  });

  it("builds a request with bearer auth, tools and stream_options", () => {
    const built = buildOpenAiRequest(
      {
        providerId: "openai",
        model: "gpt-x",
        system: "Be brief.",
        messages: [{ role: "user", parts: [{ type: "text", text: "hi" }] }],
        tools: [{ name: "get_time", description: "Time", parameters: { type: "object" } }],
      },
      provider,
      "sk-test",
      { stream: true, streamOptions: true },
    );
    expect(built.url).toBe("https://api.openai.com/v1/chat/completions");
    expect(built.headers.authorization).toBe("Bearer sk-test");
    const body = JSON.parse(built.body);
    expect(body.stream).toBe(true);
    expect(body.stream_options).toEqual({ include_usage: true });
    expect(body.messages[0]).toEqual({ role: "system", content: "Be brief." });
    expect(body.tools[0].function.name).toBe("get_time");
  });

  it("detects stream_options rejections", () => {
    expect(isStreamOptionsRejection(400, '{"error":{"message":"Unknown parameter: stream_options"}}')).toBe(true);
    expect(isStreamOptionsRejection(400, '{"error":{"message":"bad model"}}')).toBe(false);
    expect(isStreamOptionsRejection(401, "stream_options")).toBe(false);
  });
});
