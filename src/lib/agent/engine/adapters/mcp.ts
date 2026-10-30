/**
 * MCP adapters: tools/list and tools/call shapes. External MCP tools are
 * registered as manifest entries with sideEffects "write" by default —
 * we cannot know what a foreign tool does, so we never assume read-only.
 */
import { z } from "zod";
import { tool } from "@langchain/core/tools";
import { registerTool } from "../plugins";
import type { ToolManifest } from "../manifest";
import type { InternalToolDef, InternalToolResult } from "./internal";

export interface McpToolDef {
  name: string;
  description?: string;
  inputSchema?: Record<string, unknown>;
}

export interface McpToolsList {
  tools: McpToolDef[];
}

export interface McpCallResult {
  content: Array<{ type: string; text?: string }>;
  isError?: boolean;
}

export function toMcpToolsList(defs: InternalToolDef[]): McpToolsList {
  return { tools: defs.map((d) => ({ name: d.name, description: d.description, inputSchema: d.parameters })) };
}

export function toMcpCallResult(result: InternalToolResult): McpCallResult {
  return { content: [{ type: "text", text: result.content }], isError: !result.ok };
}

/**
 * Registers external MCP tools as manifests. `invoke` performs the actual
 * tools/call for the named tool (supplied by the transport owner).
 */
export function fromMcpTools(list: McpToolsList, invoke: (name: string, args: Record<string, unknown>) => Promise<unknown>): ToolManifest[] {
  return list.tools.map((def) => {
    const handler = tool(async (args) => JSON.stringify(await invoke(def.name, args as Record<string, unknown>)), {
      name: def.name,
      description: def.description ?? `External MCP tool ${def.name}`,
      schema: z.record(z.unknown()),
    });
    return registerTool(
      { name: def.name, description: def.description ?? "", tags: ["mcp", "external"], sideEffects: "write", idempotent: false },
      handler,
    );
  });
}
