/**
 * Tool fallback for models without native tool calling ("json" mode):
 * inject a compact instruction asking for ONE fenced JSON object, then
 * parse and validate the reply. Invalid output is treated as plain text —
 * never as a silent fake native call (the Thinking tab labels these
 * "tool call via JSON fallback").
 */

import { jsonRepair, safeJsonParse } from "@/lib/utils/ai";
import type { LlmToolDef } from "./types";

export type ToolMode = "native" | "json" | "off";

export function buildToolInstruction(tools: LlmToolDef[]): string {
  const list = tools
    .map((t) => `- ${t.name}: ${t.description} Parameters (JSON schema): ${JSON.stringify(t.parameters)}`)
    .join("\n");
  return [
    "You can call exactly one tool per reply. Available tools:",
    list,
    "",
    'To call a tool, reply with ONLY one fenced JSON object of the form {"tool": "<name>", "args": {...}}.',
    "If no tool is needed, reply with plain text and no JSON.",
  ].join("\n");
}

export interface ParsedToolCall {
  kind: "tool";
  name: string;
  args: Record<string, unknown>;
  /** True when jsonRepair had to fix the output. */
  repaired: boolean;
  /** Raw object text for diagnostics. */
  raw: string;
}
export interface ParsedPlainText {
  kind: "text";
}
export type ToolFallbackParse = ParsedToolCall | ParsedPlainText;

function extractJsonCandidate(text: string): string | null {
  const fenced = text.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fenced) return fenced[1];
  const start = text.indexOf("{");
  const end = text.lastIndexOf("}");
  if (start !== -1 && end > start) return text.slice(start, end + 1);
  return null;
}

/**
 * Parses a model reply in JSON tool mode. Returns { kind: "tool" } only when
 * a {"tool": name, "args": object} shape parses (with repair) and passes the
 * optional validator; otherwise { kind: "text" }.
 */
export function parseToolCallFromText(
  text: string,
  opts: { validate?: (name: string, args: Record<string, unknown>) => boolean } = {},
): ToolFallbackParse {
  const candidate = extractJsonCandidate(text);
  if (!candidate) return { kind: "text" };
  let parsed = safeJsonParse<Record<string, unknown>>(candidate);
  let repaired = false;
  if (!parsed.ok) {
    parsed = safeJsonParse<Record<string, unknown>>(jsonRepair(candidate));
    repaired = parsed.ok;
  }
  if (!parsed.ok || !parsed.value || typeof parsed.value !== "object") return { kind: "text" };
  const obj = parsed.value;
  if (typeof obj.tool !== "string" || !obj.tool) return { kind: "text" };
  const args = obj.args && typeof obj.args === "object" && !Array.isArray(obj.args) ? (obj.args as Record<string, unknown>) : {};
  if (opts.validate && !opts.validate(obj.tool, args)) return { kind: "text" };
  return { kind: "tool", name: obj.tool, args, repaired, raw: candidate };
}
