/**
 * The one internal tool-call format. Every provider adapter converts
 * to and from these shapes so the engine never sees provider specifics.
 */
import type { ToolManifest } from "../manifest";
import { toJsonSchema, type JsonSchema } from "./json-schema";

export interface InternalToolDef {
  name: string;
  description: string;
  parameters: JsonSchema;
}

export interface InternalToolCall {
  id: string;
  name: string;
  args: Record<string, unknown>;
}

export interface InternalToolResult {
  id: string;
  name: string;
  ok: boolean;
  /** Compact JSON string. */
  content: string;
}

export function manifestToInternal(manifest: ToolManifest): InternalToolDef {
  return {
    name: manifest.name,
    description: manifest.description,
    parameters: manifest.schema ? toJsonSchema(manifest.schema) : { type: "object" },
  };
}
