/**
 * OpenAI-compatible Chat Completions protocol (also used by Gemini's
 * OpenAI-compatible endpoint, OpenRouter, Groq, local servers, ...).
 * Build: request mapping. Parse: SSE chunk deltas -> LlmEvents.
 */

import { jsonRepair, safeJsonParse } from "@/lib/utils/ai";
import type { SseEvent } from "../sse";
import type {
  LlmContentPart,
  LlmEvent,
  LlmMessage,
  LlmProviderConfig,
  LlmRequest,
  LlmUsage,
} from "../types";
import { systemToBlocks } from "../types";

export interface BuiltHttpRequest {
  url: string;
  headers: Record<string, string>;
  body: string;
}

function authHeaders(provider: LlmProviderConfig, apiKey: string | null): Record<string, string> {
  const headers: Record<string, string> = { "content-type": "application/json", ...provider.extraHeaders };
  if (!apiKey) return headers;
  switch (provider.authStyle) {
    case "bearer":
      headers.authorization = `Bearer ${apiKey}`;
      break;
    case "x-api-key":
      headers["x-api-key"] = apiKey;
      break;
    case "header":
      headers[provider.authHeaderName ?? "x-api-key"] = apiKey;
      break;
    case "query":
    case "none":
      break;
  }
  return headers;
}

export function applyAuthQuery(url: string, provider: LlmProviderConfig, apiKey: string | null): string {
  if (provider.authStyle === "query" && apiKey && provider.authQueryParam) {
    const u = new URL(url);
    u.searchParams.set(provider.authQueryParam, apiKey);
    return u.toString();
  }
  return url;
}

export function joinUrl(baseUrl: string, path: string): string {
  return `${baseUrl.replace(/\/+$/, "")}/${path.replace(/^\/+/, "")}`;
}

function imagePartToOpenAi(part: Extract<LlmContentPart, { type: "image" }>): Record<string, unknown> {
  const url = part.url ?? (part.dataBase64 ? `data:${part.mimeType};base64,${part.dataBase64}` : "");
  return { type: "image_url", image_url: { url } };
}

function messageToOpenAi(msg: LlmMessage): Record<string, unknown>[] {
  const texts = msg.parts.filter((p): p is Extract<LlmContentPart, { type: "text" }> => p.type === "text");
  const images = msg.parts.filter((p): p is Extract<LlmContentPart, { type: "image" }> => p.type === "image");
  const toolCalls = msg.parts.filter((p): p is Extract<LlmContentPart, { type: "tool_call" }> => p.type === "tool_call");
  const toolResults = msg.parts.filter((p): p is Extract<LlmContentPart, { type: "tool_result" }> => p.type === "tool_result");

  const out: Record<string, unknown>[] = [];
  if (msg.role === "tool" || toolResults.length > 0) {
    for (const r of toolResults) {
      out.push({ role: "tool", tool_call_id: r.id, name: r.name, content: r.content });
    }
    return out;
  }
  if (msg.role === "assistant") {
    const m: Record<string, unknown> = { role: "assistant", content: texts.map((t) => t.text).join("") || null };
    if (toolCalls.length > 0) {
      m.tool_calls = toolCalls.map((c) => ({
        id: c.id,
        type: "function",
        function: { name: c.name, arguments: JSON.stringify(c.args) },
      }));
    }
    out.push(m);
    return out;
  }
  // user
  if (images.length > 0) {
    const content: Record<string, unknown>[] = [];
    const text = texts.map((t) => t.text).join("");
    if (text) content.push({ type: "text", text });
    for (const img of images) content.push(imagePartToOpenAi(img));
    out.push({ role: "user", content });
  } else {
    out.push({ role: "user", content: texts.map((t) => t.text).join("") });
  }
  return out;
}

export function buildOpenAiRequest(
  req: LlmRequest,
  provider: LlmProviderConfig,
  apiKey: string | null,
  opts: { stream: boolean; streamOptions: boolean },
): BuiltHttpRequest {
  const messages: Record<string, unknown>[] = [];
  for (const block of systemToBlocks(req.system)) messages.push({ role: "system", content: block.text });
  for (const msg of req.messages) messages.push(...messageToOpenAi(msg));

  const body: Record<string, unknown> = { model: req.model, messages, stream: opts.stream };
  if (opts.stream && opts.streamOptions) body.stream_options = { include_usage: true };
  if (req.temperature !== undefined) body.temperature = req.temperature;
  if (req.topP !== undefined) body.top_p = req.topP;
  if (req.maxTokens !== undefined) body.max_tokens = req.maxTokens;
  if (req.stop?.length) body.stop = req.stop;
  if (req.responseFormat?.type === "json") body.response_format = { type: "json_object" };
  if (req.reasoning) body.reasoning_effort = req.reasoning.effort;
  if (req.tools?.length) {
    body.tools = req.tools.map((t) => ({
      type: "function",
      function: { name: t.name, description: t.description, parameters: t.parameters },
    }));
    if (req.toolChoice) {
      body.tool_choice =
        typeof req.toolChoice === "string" ? req.toolChoice : { type: "function", function: { name: req.toolChoice.name } };
    }
  }

  const url = applyAuthQuery(joinUrl(provider.baseUrl, provider.chatPath), provider, apiKey);
  return { url, headers: authHeaders(provider, apiKey), body: JSON.stringify(body) };
}

interface ToolCallAcc {
  id: string;
  name: string;
  argsText: string;
  started: boolean;
}

function mapFinishReason(reason: string | null | undefined): LlmEvent | null {
  switch (reason) {
    case "stop":
      return { type: "finish", reason: "stop" };
    case "tool_calls":
    case "function_call":
      return { type: "finish", reason: "tool_calls" };
    case "length":
      return { type: "finish", reason: "length" };
    case "content_filter":
      return { type: "finish", reason: "content_filter" };
    default:
      return null;
  }
}

function usageFromOpenAi(u: Record<string, unknown> | undefined): LlmUsage | null {
  if (!u) return null;
  const input = Number(u.prompt_tokens ?? 0);
  const output = Number(u.completion_tokens ?? 0);
  if (!input && !output) return null;
  const usage: LlmUsage = { inputTokens: input, outputTokens: output };
  const cached = (u.prompt_tokens_details as Record<string, unknown> | undefined)?.cached_tokens;
  if (typeof cached === "number" && cached > 0) usage.cachedTokens = cached;
  const reasoning = (u.completion_tokens_details as Record<string, unknown> | undefined)?.reasoning_tokens;
  if (typeof reasoning === "number" && reasoning > 0) usage.reasoningTokens = reasoning;
  return usage;
}

/** Parses one OpenAI stream chunk (already JSON-decoded) into events. */
export function openAiChunkToEvents(chunk: Record<string, unknown>, calls: Map<number, ToolCallAcc>): LlmEvent[] {
  const events: LlmEvent[] = [];

  const chunkError = chunk.error as { message?: string; code?: string } | undefined;
  if (chunkError) {
    events.push({
      type: "error",
      error: {
        code: String(chunkError.code ?? "provider_error"),
        message: chunkError.message ?? "Provider stream error",
        retryable: true,
      },
    });
    return events;
  }

  const usage = usageFromOpenAi(chunk.usage as Record<string, unknown> | undefined);
  if (usage) events.push({ type: "usage", usage });

  const choices = (chunk.choices as Record<string, unknown>[] | undefined) ?? [];
  for (const choice of choices) {
    const delta = (choice.delta ?? {}) as Record<string, unknown>;

    const text = delta.content;
    if (typeof text === "string" && text) events.push({ type: "text_delta", text });

    const reasoning = delta.reasoning_content ?? delta.reasoning;
    if (typeof reasoning === "string" && reasoning) events.push({ type: "reasoning_delta", text: reasoning });

    const toolCalls = delta.tool_calls as Record<string, unknown>[] | undefined;
    if (toolCalls) {
      for (const tc of toolCalls) {
        const index = Number(tc.index ?? 0);
        let acc = calls.get(index);
        if (!acc) {
          acc = { id: String(tc.id ?? `call_${index}`), name: "", argsText: "", started: false };
          calls.set(index, acc);
        }
        if (typeof tc.id === "string" && tc.id) acc.id = tc.id;
        const fn = tc.function as Record<string, unknown> | undefined;
        if (fn && typeof fn.name === "string" && fn.name) acc.name = fn.name;
        if (!acc.started && acc.name) {
          acc.started = true;
          events.push({ type: "tool_call_start", id: acc.id, name: acc.name });
        }
        const argsDelta = fn?.arguments;
        if (typeof argsDelta === "string" && argsDelta) {
          acc.argsText += argsDelta;
          events.push({ type: "tool_call_args_delta", id: acc.id, text: argsDelta });
        }
      }
    }

    const finish = mapFinishReason(choice.finish_reason as string | null | undefined);
    if (finish) events.push(finish);
  }
  return events;
}

/** Ends all open tool calls (repairing partial JSON args) — called on [DONE]/finish. */
export function closeToolCalls(calls: Map<number, ToolCallAcc>): LlmEvent[] {
  const events: LlmEvent[] = [];
  for (const acc of [...calls.values()].sort((a, b) => a.id.localeCompare(b.id))) {
    if (!acc.started) {
      events.push({ type: "tool_call_start", id: acc.id, name: acc.name });
      acc.started = true;
    }
    const parsed = safeJsonParse<Record<string, unknown>>(acc.argsText);
    const repaired = parsed.ok ? parsed : safeJsonParse<Record<string, unknown>>(jsonRepair(acc.argsText));
    events.push({
      type: "tool_call_end",
      id: acc.id,
      args: (repaired.ok && repaired.value && typeof repaired.value === "object" ? repaired.value : {}) as Record<string, unknown>,
      rawArgs: acc.argsText,
    });
  }
  calls.clear();
  return events;
}

/** Full SSE stream -> LlmEvent generator for the OpenAI protocol. */
export async function* parseOpenAiStream(sse: AsyncIterable<SseEvent>): AsyncGenerator<LlmEvent> {
  const calls = new Map<number, ToolCallAcc>();
  let finishEv: LlmEvent | null = null;
  for await (const ev of sse) {
    if (ev.data === "[DONE]") break;
    const parsed = safeJsonParse<Record<string, unknown>>(ev.data);
    if (!parsed.ok || !parsed.value) continue; // ignore non-JSON keep-alives
    for (const e of openAiChunkToEvents(parsed.value, calls)) {
      if (e.type === "finish") {
        finishEv = e;
        continue;
      }
      if (e.type === "error") {
        yield e;
        return;
      }
      yield e;
    }
  }
  for (const e of closeToolCalls(calls)) yield e;
  yield finishEv ?? { type: "finish", reason: "stop" };
}

/** Non-streaming fallback: maps a complete response JSON to the same events. */
export function openAiResponseToEvents(json: Record<string, unknown>): LlmEvent[] {
  const events: LlmEvent[] = [];
  const choices = (json.choices as Record<string, unknown>[] | undefined) ?? [];
  const calls = new Map<number, ToolCallAcc>();
  for (const choice of choices) {
    const message = (choice.message ?? {}) as Record<string, unknown>;
    const text = message.content;
    if (typeof text === "string" && text) events.push({ type: "text_delta", text });
    const reasoning = message.reasoning_content ?? message.reasoning;
    if (typeof reasoning === "string" && reasoning) events.push({ type: "reasoning_delta", text: reasoning });
    const toolCalls = message.tool_calls as Record<string, unknown>[] | undefined;
    if (toolCalls) {
      toolCalls.forEach((tc, index) => {
        const fn = tc.function as Record<string, unknown> | undefined;
        calls.set(index, {
          id: String(tc.id ?? `call_${index}`),
          name: String(fn?.name ?? ""),
          argsText: typeof fn?.arguments === "string" ? fn.arguments : JSON.stringify(fn?.arguments ?? {}),
          started: false,
        });
      });
    }
    const finish = mapFinishReason(choice.finish_reason as string | null | undefined);
    if (finish) events.push(finish);
  }
  const usage = usageFromOpenAi(json.usage as Record<string, unknown> | undefined);
  if (usage) events.push({ type: "usage", usage });
  events.push(...closeToolCalls(calls));
  if (!events.some((e) => e.type === "finish")) events.push({ type: "finish", reason: "stop" });
  return events;
}

/** True when a 400 body complains about stream_options — caller retries without it. */
export function isStreamOptionsRejection(status: number, bodyText: string | undefined): boolean {
  return status === 400 && typeof bodyText === "string" && bodyText.includes("stream_options");
}

export { LlmError } from "../normalize-errors";
