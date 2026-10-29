import { describe, it, expect } from "vitest";
import { AIMessage, HumanMessage, SystemMessage, ToolMessage } from "@langchain/core/messages";
import {
  toAnthropicMessages,
  toLangChainMessages,
  toOpenAIMessages,
  type ContextResult,
  type Message,
} from "@/lib/context";

let seq = 0;
const msg = (role: Message["role"], content: Message["content"]): Message => ({
  id: `s${++seq}`,
  parentId: null,
  role,
  content,
  createdAt: Date.now() + seq,
});

const context: ContextResult = {
  system: "You are helpful.",
  messages: [
    msg("system", [{ type: "text", text: "You are helpful." }]),
    msg("user", [{ type: "text", text: "hi" }]),
    msg("assistant", [
      { type: "text", text: "let me check" },
      { type: "tool_call", toolCallId: "tc1", name: "read_file", args: { path: "a.ts" } },
    ]),
    msg("tool", [{ type: "tool_result", toolCallId: "tc1", name: "read_file", result: "file contents", ok: true }]),
    msg("assistant", [{ type: "text", text: "done" }]),
    msg("user", [{ type: "text", text: "thanks" }]),
    msg("user", [{ type: "text", text: "one more" }]),
  ],
  tokens: { total: 0, byLayer: {} },
  dropped: [],
  warnings: [],
};

describe("serializers", () => {
  it("LangChain output uses the correct message classes", () => {
    const out = toLangChainMessages(context);
    expect(out[0]).toBeInstanceOf(SystemMessage);
    expect(out[1]).toBeInstanceOf(HumanMessage);
    expect(out[2]).toBeInstanceOf(AIMessage);
    expect((out[2] as AIMessage).tool_calls).toEqual([{ id: "tc1", name: "read_file", args: { path: "a.ts" } }]);
    expect(out[3]).toBeInstanceOf(ToolMessage);
    expect((out[3] as ToolMessage).tool_call_id).toBe("tc1");
  });

  it("OpenAI output has provider-shaped tool calls", () => {
    const out = toOpenAIMessages(context);
    expect(out[0]).toEqual({ role: "system", content: "You are helpful." });
    expect(out[2].tool_calls?.[0]).toEqual({
      id: "tc1",
      type: "function",
      function: { name: "read_file", arguments: JSON.stringify({ path: "a.ts" }) },
    });
    expect(out[3]).toEqual({ role: "tool", content: "file contents", tool_call_id: "tc1" });
  });

  it("Anthropic output separates system and strictly alternates roles", () => {
    const out = toAnthropicMessages(context);
    expect(out.system).toBe("You are helpful.");
    expect(out.messages[0].role).toBe("user");
    for (let i = 1; i < out.messages.length; i++) {
      expect(out.messages[i].role).not.toBe(out.messages[i - 1].role);
    }
    // Consecutive user messages were merged.
    const last = out.messages[out.messages.length - 1];
    expect(last.role).toBe("user");
    expect(last.content.filter((b) => b.type === "text").map((b) => b.text)).toEqual(["thanks", "one more"]);
    // Tool use / result blocks preserved.
    const assistant = out.messages.find((m) => m.content.some((b) => b.type === "tool_use"));
    expect(assistant?.content.find((b) => b.type === "tool_use")).toMatchObject({ id: "tc1", name: "read_file" });
    const toolResult = out.messages.find((m) => m.content.some((b) => b.type === "tool_result"));
    expect(toolResult?.role).toBe("user");
  });
});
