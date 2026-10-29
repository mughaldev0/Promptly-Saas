/** OpenAI-style serialization: plain { role, content } objects with tool_calls / tool messages. */

import { textOf, type ContextResult, type Message } from "../types";

export interface OpenAIMessage {
  role: "system" | "user" | "assistant" | "tool";
  content: string;
  tool_calls?: { id: string; type: "function"; function: { name: string; arguments: string } }[];
  tool_call_id?: string;
}

function convert(message: Message): OpenAIMessage | null {
  if (message.role === "system") return { role: "system", content: textOf(message) };
  if (message.role === "user") return { role: "user", content: textOf(message) };
  if (message.role === "assistant") {
    const toolCalls = message.content
      .filter((p) => p.type === "tool_call")
      .map((p) =>
        p.type === "tool_call"
          ? { id: p.toolCallId, type: "function" as const, function: { name: p.name, arguments: JSON.stringify(p.args) } }
          : null,
      )
      .filter((c): c is NonNullable<typeof c> => c !== null);
    const text = message.content
      .filter((p) => p.type === "text")
      .map((p) => (p.type === "text" ? p.text : ""))
      .join("\n");
    return { role: "assistant", content: text, ...(toolCalls.length > 0 ? { tool_calls: toolCalls } : {}) };
  }
  if (message.role === "tool") {
    const result = message.content.find((p) => p.type === "tool_result");
    return {
      role: "tool",
      content: result && result.type === "tool_result" ? result.result : textOf(message),
      tool_call_id: result && result.type === "tool_result" ? result.toolCallId : message.id,
    };
  }
  return null;
}

/** Converts a ContextResult into the OpenAI chat-messages array shape. */
export function toOpenAIMessages(context: ContextResult): OpenAIMessage[] {
  const out: OpenAIMessage[] = [];
  for (const message of context.messages) {
    const converted = convert(message);
    if (converted) out.push(converted);
  }
  return out;
}
