/**
 * Vendor-neutral LLM core types. Framework-agnostic (no React, no app state).
 * Providers are described by LlmProviderConfig; requests/responses use the
 * internal part-based message format shared with the agent engine.
 */

export type LlmProtocol = "openai" | "anthropic";

/** One block of the system instruction; cacheable blocks get cache hints. */
export interface LlmSystemBlock {
  text: string;
  cacheable?: boolean;
}
export type LlmSystem = string | LlmSystemBlock[];

export type LlmContentPart =
  | { type: "text"; text: string }
  | { type: "image"; mimeType: string; dataBase64?: string; url?: string }
  | { type: "tool_call"; id: string; name: string; args: Record<string, unknown> }
  | { type: "tool_result"; id: string; name: string; ok: boolean; content: string };

export interface LlmMessage {
  role: "user" | "assistant" | "tool";
  parts: LlmContentPart[];
}

export interface LlmToolDef {
  name: string;
  description: string;
  /** JSON schema (from zod via the engine's json-schema adapter). */
  parameters: Record<string, unknown>;
}

export type LlmToolChoice = "auto" | "none" | "required" | { name: string };

export interface LlmRequest {
  providerId: string;
  model: string;
  system?: LlmSystem;
  messages: LlmMessage[];
  tools?: LlmToolDef[];
  toolChoice?: LlmToolChoice;
  temperature?: number;
  topP?: number;
  maxTokens?: number;
  stop?: string[];
  responseFormat?: { type: "text" | "json" };
  reasoning?: { effort: "low" | "medium" | "high" };
  signal?: AbortSignal;
}

export interface LlmUsage {
  inputTokens: number;
  outputTokens: number;
  cachedTokens?: number;
  reasoningTokens?: number;
}

export type LlmFinishReason = "stop" | "tool_calls" | "length" | "content_filter" | "error";

export interface LlmErrorShape {
  code: string;
  message: string;
  retryable: boolean;
  retryAfterMs?: number;
  status?: number;
  /** Plain-language fix suggestion shown to the user. */
  hint?: string;
}

export type LlmEvent =
  | { type: "text_delta"; text: string }
  | { type: "reasoning_delta"; text: string }
  | { type: "tool_call_start"; id: string; name: string }
  | { type: "tool_call_args_delta"; id: string; text: string }
  | { type: "tool_call_end"; id: string; args: Record<string, unknown>; rawArgs: string }
  | { type: "usage"; usage: LlmUsage }
  | { type: "finish"; reason: LlmFinishReason }
  | { type: "error"; error: LlmErrorShape };

export type LlmAuthStyle = "bearer" | "x-api-key" | "header" | "query" | "none";

/** Static provider description. Keys are NEVER stored here — resolved at call time. */
export interface LlmProviderConfig {
  id: string;
  protocol: LlmProtocol;
  baseUrl: string;
  authStyle: LlmAuthStyle;
  /** For authStyle "header": the header name. */
  authHeaderName?: string;
  /** For authStyle "query": the query param name. */
  authQueryParam?: string;
  extraHeaders?: Record<string, string>;
  chatPath: string;
  modelsPath: string;
  /** False when the server rejected stream_options (learned, remembered per provider). */
  streamOptions?: boolean;
}

export function systemToBlocks(system: LlmSystem | undefined): LlmSystemBlock[] {
  if (!system) return [];
  if (typeof system === "string") return system ? [{ text: system }] : [];
  return system.filter((b) => b.text.length > 0);
}

export function messageText(msg: LlmMessage): string {
  return msg.parts
    .filter((p): p is Extract<LlmContentPart, { type: "text" }> => p.type === "text")
    .map((p) => p.text)
    .join("");
}
