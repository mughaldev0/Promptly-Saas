/** OpenAI adapters: tools / tool_calls / tool messages. */
import { safeJsonParse } from "@/lib/utils/ai";
import type { InternalToolCall, InternalToolDef, InternalToolResult } from "./internal";

export interface OpenAITool {
  type: "function";
  function: { name: string; description: string; parameters: Record<string, unknown> };
}

export interface OpenAIToolCall {
  id: string;
  type: "function";
  function: { name: string; arguments: string };
}

export function toOpenAITools(defs: InternalToolDef[]): OpenAITool[] {
  return defs.map((d) => ({ type: "function", function: { name: d.name, description: d.description, parameters: d.parameters } }));
}

export function fromOpenAIToolCalls(calls: OpenAIToolCall[]): InternalToolCall[] {
  return calls.map((c) => ({
    id: c.id,
    name: c.function.name,
    args: safeJsonParse<Record<string, unknown>>(c.function.arguments).value ?? {},
  }));
}

export function toOpenAIToolMessage(result: InternalToolResult): { role: "tool"; tool_call_id: string; name: string; content: string } {
  return { role: "tool", tool_call_id: result.id, name: result.name, content: result.content };
}
