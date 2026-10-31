/**
 * Anthropic Messages API protocol. Direct browser access uses the
 * `anthropic-dangerous-direct-browser-access` header; the stable, cacheable
 * system block gets `cache_control: { type: "ephemeral" }`.
 */

import { safeJsonParse } from "@/lib/utils/ai";
import { jsonRepair } from "@/lib/utils/ai";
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
import { applyAuthQuery, joinUrl, type BuiltHttpRequest } from "./openai";

const ANTHROPIC_VERSION = "2023-06-01";

export function buildAnthropicRequest(
  req: LlmRequest,
  provider: LlmProviderConfig,
  apiKey: string | null,
  opts: { stream: boolean },
): BuiltHttpRequest {
  const headers: Record<string, string> = {
    "content-type": "application/json",
    "anthropic-version": ANTHROPIC_VERSION,
    "anthropic-dangerous-direct-browser-access": "true",
    ...provider.extraHeaders,
  };
  if (apiKey) {
    if (provider.authStyle === "bearer") headers.authorization = `Bearer ${apiKey}`;
    else if (provider.authStyle === "header") headers[provider.authHeaderName ?? "x-api-key"] = apiKey;
    else headers["x-api-key"] = apiKey;
  }

  const system = systemToBlocks(req.system).map((b) => ({
    type: "text",
    text: b.text,
    ...(b.cacheable ? { cache_control: { type: "ephemeral" } } : {}),
  }));

  const body: Record<string, unknown> = {
    model: req.model,
    max_tokens: req.maxTokens ?? 4096,
    messages: mergeAlternating(req.messages.flatMap(messageToAnthropic)),
    stream: opts.stream,
  };
  if (system.length > 0) body.system = system;
  if (req.temperature !== undefined) body.temperature = req.temperature;
  if (req.topP !== undefined) body.top_p = req.topP;
  if (req.stop?.length) body.stop_sequences = req.stop;
  if (req.tools?.length) {
    body.tools = req.tools.map((t) => ({ name: t.name, description: t.description, input_schema: t.parameters }));
    if (req.toolChoice) {
      body.tool_choice =
        req.toolChoice === "auto"
          ? { type: "auto" }
          : req.toolChoice === "none"
            ? { type: "none" }
            : req.toolChoice === "required"
              ? { type: "any" }
              : { type: "tool", name: req.toolChoice.name };
    }
  }

  const url = applyAuthQuery(joinUrl(provider.baseUrl, provider.chatPath), provider, apiKey);
  return { url, headers, body: JSON.stringify(body) };
}

interface AnthropicMessage {
  role: "user" | "assistant";
  content: Record<string, unknown>[];
}

function messageToAnthropic(msg: LlmMessage): AnthropicMessage[] {
  const blocks: Record<string, unknown>[] = [];
  for (const part of msg.parts) {
    switch (part.type) {
      case "text":
        if (part.text) blocks.push({ type: "text", text: part.text });
        break;
      case "image":
        if (part.dataBase64) {
          blocks.push({ type: "image", source: { type: "base64", media_type: part.mimeType, data: part.dataBase64 } });
        } else if (part.url) {
          blocks.push({ type: "image", source: { type: "url", url: part.url } });
        }
        break;
      case "tool_call":
        blocks.push({ type: "tool_use", id: part.id, name: part.name, input: part.args });
        break;
      case "tool_result":
        blocks.push({ type: "tool_result", tool_use_id: part.id, content: part.content, is_error: !part.ok });
        break;
    }
  }
  // Anthropic has no "tool" role: tool results ride in a user message;
  // tool calls in an assistant message.
  const role = msg.role === "assistant" ? "assistant" : "user";
  return blocks.length > 0 ? [{ role, content: blocks }] : [];
}

/** Anthropic requires strictly alternating roles: merge consecutive same-role messages. */
export function mergeAlternating(messages: AnthropicMessage[]): AnthropicMessage[] {
  const out: AnthropicMessage[] = [];
  for (const msg of messages) {
    const last = out[out.length - 1];
    if (last && last.role === msg.role) last.content.push(...msg.content);
    else out.push({ role: msg.role, content: [...msg.content] });
  }
  return out;
}

function mapStopReason(reason: string | null | undefined): LlmEvent | null {
  switch (reason) {
    case "end_turn":
    case "stop_sequence":
    case "pause_turn":
      return { type: "finish", reason: "stop" };
    case "tool_use":
      return { type: "finish", reason: "tool_calls" };
    case "max_tokens":
      return { type: "finish", reason: "length" };
    case "refusal":
      return { type: "finish", reason: "content_filter" };
    default:
      return null;
  }
}

interface BlockAcc {
  kind: "text" | "thinking" | "tool_use";
  id?: string;
  name?: string;
  argsText: string;
}

/** Full Anthropic SSE stream -> LlmEvent generator. */
export async function* parseAnthropicStream(sse: AsyncIterable<SseEvent>): AsyncGenerator<LlmEvent> {
  const blocks = new Map<number, BlockAcc>();
  let sawFinish = false;

  for await (const ev of sse) {
    if (ev.event === "ping") continue;
    const parsed = safeJsonParse<Record<string, unknown>>(ev.data);
    if (!parsed.ok || !parsed.value) continue;
    const msg = parsed.value;
    const type = (ev.event ?? msg.type) as string;

    switch (type) {
      case "message_start": {
        const usage = (msg.message as Record<string, unknown> | undefined)?.usage as Record<string, unknown> | undefined;
        if (usage) {
          const u: LlmUsage = { inputTokens: Number(usage.input_tokens ?? 0), outputTokens: Number(usage.output_tokens ?? 0) };
          const cached = Number(usage.cache_read_input_tokens ?? 0);
          if (cached > 0) u.cachedTokens = cached;
          yield { type: "usage", usage: u };
        }
        break;
      }
      case "content_block_start": {
        const index = Number(msg.index ?? 0);
        const block = (msg.content_block ?? {}) as Record<string, unknown>;
        const kind = block.type === "tool_use" ? "tool_use" : block.type === "thinking" ? "thinking" : "text";
        const acc: BlockAcc = { kind, argsText: "" };
        if (kind === "tool_use") {
          acc.id = String(block.id ?? `toolu_${index}`);
          acc.name = String(block.name ?? "");
          yield { type: "tool_call_start", id: acc.id, name: acc.name };
        }
        blocks.set(index, acc);
        break;
      }
      case "content_block_delta": {
        const index = Number(msg.index ?? 0);
        const acc = blocks.get(index);
        const delta = (msg.delta ?? {}) as Record<string, unknown>;
        if (delta.type === "text_delta" && typeof delta.text === "string") {
          yield { type: "text_delta", text: delta.text };
        } else if (delta.type === "thinking_delta" && typeof delta.thinking === "string") {
          yield { type: "reasoning_delta", text: delta.thinking };
        } else if (delta.type === "input_json_delta" && typeof delta.partial_json === "string") {
          if (acc) acc.argsText += delta.partial_json;
          if (acc?.id) yield { type: "tool_call_args_delta", id: acc.id, text: delta.partial_json };
        }
        break;
      }
      case "content_block_stop": {
        const index = Number(msg.index ?? 0);
        const acc = blocks.get(index);
        if (acc?.kind === "tool_use" && acc.id) {
          const parsedArgs = safeJsonParse<Record<string, unknown>>(acc.argsText || "{}");
          const repaired = parsedArgs.ok ? parsedArgs : safeJsonParse<Record<string, unknown>>(jsonRepair(acc.argsText || "{}"));
          yield {
            type: "tool_call_end",
            id: acc.id,
            args: (repaired.ok && repaired.value && typeof repaired.value === "object" ? repaired.value : {}) as Record<string, unknown>,
            rawArgs: acc.argsText,
          };
        }
        blocks.delete(index);
        break;
      }
      case "message_delta": {
        const delta = (msg.delta ?? {}) as Record<string, unknown>;
        const finish = mapStopReason(delta.stop_reason as string | null | undefined);
        const usage = msg.usage as Record<string, unknown> | undefined;
        if (usage) {
          const u: LlmUsage = { inputTokens: Number(usage.input_tokens ?? 0), outputTokens: Number(usage.output_tokens ?? 0) };
          const cached = Number(usage.cache_read_input_tokens ?? 0);
          if (cached > 0) u.cachedTokens = cached;
          yield { type: "usage", usage: u };
        }
        if (finish) {
          sawFinish = true;
          yield finish;
        }
        break;
      }
      case "message_stop":
        break;
      case "error": {
        const err = (msg.error ?? {}) as Record<string, unknown>;
        yield {
          type: "error",
          error: {
            code: String(err.type ?? "provider_error"),
            message: String(err.message ?? "Provider stream error"),
            retryable: true,
          },
        };
        return;
      }
      default:
        break;
    }
  }
  if (!sawFinish) yield { type: "finish", reason: "stop" };
}
