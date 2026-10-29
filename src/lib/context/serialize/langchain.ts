/** LangChain adapter: converts a ContextResult into @langchain/core message instances. */

import { AIMessage, HumanMessage, SystemMessage, ToolMessage, type BaseMessage } from "@langchain/core/messages";
import { textOf, type ContextResult, type Message } from "../types";

function convertMessage(message: Message): BaseMessage | null {
  if (message.role === "system") return new SystemMessage(textOf(message));
  if (message.role === "user") return new HumanMessage(textOf(message));
  if (message.role === "assistant") {
    const toolCalls = message.content
      .filter((p) => p.type === "tool_call")
      .map((p) => (p.type === "tool_call" ? { id: p.toolCallId, name: p.name, args: p.args } : null))
      .filter((c): c is { id: string; name: string; args: Record<string, unknown> } => c !== null);
    const text = message.content
      .filter((p) => p.type === "text")
      .map((p) => (p.type === "text" ? p.text : ""))
      .join("\n");
    return new AIMessage({ content: text, ...(toolCalls.length > 0 ? { tool_calls: toolCalls } : {}) });
  }
  if (message.role === "tool") {
    const result = message.content.find((p) => p.type === "tool_result");
    if (result && result.type === "tool_result") {
      return new ToolMessage({ content: result.result, tool_call_id: result.toolCallId });
    }
    return new ToolMessage({ content: textOf(message), tool_call_id: message.id });
  }
  return null;
}

/** SystemMessage first, then the conversation with tool_calls / ToolMessages intact. */
export function toLangChainMessages(context: ContextResult): BaseMessage[] {
  const out: BaseMessage[] = [];
  for (const message of context.messages) {
    const converted = convertMessage(message);
    if (converted) out.push(converted);
  }
  return out;
}
