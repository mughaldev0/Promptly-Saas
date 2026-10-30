/** Anthropic adapters: tool_use / tool_result blocks. */
import type { InternalToolCall, InternalToolDef, InternalToolResult } from "./internal";

export interface AnthropicTool {
  name: string;
  description: string;
  input_schema: Record<string, unknown>;
}

export interface AnthropicToolUseBlock {
  type: "tool_use";
  id: string;
  name: string;
  input: Record<string, unknown>;
}

export function toAnthropicTools(defs: InternalToolDef[]): AnthropicTool[] {
  return defs.map((d) => ({ name: d.name, description: d.description, input_schema: d.parameters }));
}

export function fromAnthropicToolUse(blocks: AnthropicToolUseBlock[]): InternalToolCall[] {
  return blocks.map((b) => ({ id: b.id, name: b.name, args: b.input ?? {} }));
}

export function toAnthropicToolResult(result: InternalToolResult): { type: "tool_result"; tool_use_id: string; content: string; is_error: boolean } {
  return { type: "tool_result", tool_use_id: result.id, content: result.content, is_error: !result.ok };
}
