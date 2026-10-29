/**
 * Anthropic-style serialization: the system prompt is separate, messages
 * strictly alternate user/assistant, and consecutive same-role messages are
 * merged. Tool results become user-role tool_result blocks.
 */

import { textOf, type ContextResult, type Message } from "../types";

export interface AnthropicContentBlock {
  type: "text" | "tool_use" | "tool_result";
  text?: string;
  id?: string;
  name?: string;
  input?: Record<string, unknown>;
  tool_use_id?: string;
  content?: string;
}

export interface AnthropicMessage {
  role: "user" | "assistant";
  content: AnthropicContentBlock[];
}

export interface AnthropicRequest {
  system: string;
  messages: AnthropicMessage[];
}

function toBlocks(message: Message): AnthropicContentBlock[] {
  const blocks: AnthropicContentBlock[] = [];
  for (const part of message.content) {
    if (part.type === "text" && part.text.trim()) blocks.push({ type: "text", text: part.text });
    else if (part.type === "tool_call") {
      blocks.push({ type: "tool_use", id: part.toolCallId, name: part.name, input: part.args });
    } else if (part.type === "tool_result") {
      blocks.push({ type: "tool_result", tool_use_id: part.toolCallId, content: part.result });
    } else if (part.type === "audio_transcript") blocks.push({ type: "text", text: part.text });
    else if (part.type === "file_ref") blocks.push({ type: "text", text: `[file: ${part.path}]` });
    else if (part.type === "image") blocks.push({ type: "text", text: `[image: ${part.alt ?? part.url}]` });
  }
  if (blocks.length === 0) blocks.push({ type: "text", text: textOf(message) || " " });
  return blocks;
}

/** Converts a ContextResult into the Anthropic request shape. */
export function toAnthropicMessages(context: ContextResult): AnthropicRequest {
  const merged: AnthropicMessage[] = [];
  for (const message of context.messages) {
    if (message.role === "system") continue; // system is separate
    const role: "user" | "assistant" = message.role === "assistant" ? "assistant" : "user";
    const blocks = toBlocks(message);
    const last = merged[merged.length - 1];
    if (last && last.role === role) {
      // Merge consecutive same-role messages to enforce alternation.
      merged[merged.length - 1] = { role, content: [...last.content, ...blocks] };
    } else {
      merged.push({ role, content: blocks });
    }
  }
  // Anthropic requires the first message to be from the user.
  if (merged.length > 0 && merged[0].role !== "user") {
    merged.unshift({ role: "user", content: [{ type: "text", text: "(continue)" }] });
  }
  return { system: context.system, messages: merged };
}
