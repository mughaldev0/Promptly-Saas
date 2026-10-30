/** LangChain adapters: tool() definitions and ToolMessage results. */
import type { InternalToolCall, InternalToolDef, InternalToolResult } from "./internal";

export interface LangChainToolDef {
  name: string;
  description: string;
  schema: Record<string, unknown>;
}

export interface LangChainToolMessage {
  type: "tool";
  tool_call_id: string;
  name: string;
  content: string;
  status: "success" | "error";
}

export function toLangChainTools(defs: InternalToolDef[]): LangChainToolDef[] {
  return defs.map((d) => ({ name: d.name, description: d.description, schema: d.parameters }));
}

export function fromLangChainToolCalls(calls: Array<{ id?: string; name: string; args: Record<string, unknown> }>): InternalToolCall[] {
  return calls.map((c, i) => ({ id: c.id ?? `call_${i}`, name: c.name, args: c.args ?? {} }));
}

export function toLangChainToolMessage(result: InternalToolResult): LangChainToolMessage {
  return { type: "tool", tool_call_id: result.id, name: result.name, content: result.content, status: result.ok ? "success" : "error" };
}
