/**
 * LLM client: picks the protocol, applies timeouts (first byte / idle /
 * total), retries only retryable errors with backoff+jitter (never after
 * the first token), and limits concurrency per provider. Streaming is the
 * default; a non-streaming fallback runs when the server rejects streaming.
 */

import { abortAny } from "@/lib/utils/ai/async";
import { isLocalBaseUrl, LlmError, normalizeFetchError, normalizeHttpError } from "./normalize-errors";
import { buildAnthropicRequest, parseAnthropicStream } from "./protocols/anthropic";
import {
  buildOpenAiRequest,
  isStreamOptionsRejection,
  openAiResponseToEvents,
  parseOpenAiStream,
  type BuiltHttpRequest,
} from "./protocols/openai";
import { parseSse } from "./sse";
import type { LlmEvent, LlmProviderConfig, LlmRequest, LlmUsage } from "./types";

export interface LlmTimeouts {
  firstByteMs: number;
  idleMs: number;
  totalMs: number;
}

export const DEFAULT_TIMEOUTS: LlmTimeouts = { firstByteMs: 20_000, idleMs: 30_000, totalMs: 120_000 };

export interface ProviderFlags {
  streamOptionsUnsupported?: boolean;
  streamingUnsupported?: boolean;
}

export interface LlmClientOptions {
  /** Resolve a provider config by id. */
  getProvider: (providerId: string) => LlmProviderConfig | undefined;
  /** Resolve the API key at call time (vault plugs in here). Never stored. */
  resolveKey?: (providerId: string) => string | null | Promise<string | null>;
  fetchFn?: typeof fetch;
  timeouts?: Partial<LlmTimeouts>;
  retry?: { retries?: number; baseMs?: number; maxMs?: number; random?: () => number };
  concurrencyPerProvider?: number;
  /** Learned per-provider flags (persisted by the caller). */
  flags?: Map<string, ProviderFlags>;
  /** Clock injection for tests. */
  now?: () => number;
}

interface Semaphore {
  acquire: () => Promise<void>;
  release: () => void;
}

function createSemaphore(limit: number): Semaphore {
  let inFlight = 0;
  const queue: (() => void)[] = [];
  return {
    acquire: () =>
      new Promise<void>((resolve) => {
        if (inFlight < limit) {
          inFlight++;
          resolve();
        } else {
          queue.push(() => {
            inFlight++;
            resolve();
          });
        }
      }),
    release: () => {
      inFlight--;
      queue.shift()?.();
    },
  };
}

const semaphores = new Map<string, Semaphore>();
function semaphoreFor(providerId: string, limit: number): Semaphore {
  let sem = semaphores.get(providerId);
  if (!sem) {
    sem = createSemaphore(limit);
    semaphores.set(providerId, sem);
  }
  return sem;
}

function buildRequest(
  req: LlmRequest,
  provider: LlmProviderConfig,
  apiKey: string | null,
  opts: { stream: boolean; streamOptions: boolean },
): BuiltHttpRequest {
  return provider.protocol === "anthropic"
    ? buildAnthropicRequest(req, provider, apiKey, { stream: opts.stream })
    : buildOpenAiRequest(req, provider, apiKey, opts);
}

async function* parseResponse(
  protocol: LlmProviderConfig["protocol"],
  response: Response,
  idleMs: number,
  signal: AbortSignal,
): AsyncGenerator<LlmEvent> {
  if (!response.body) {
    throw new LlmError({ code: "no_body", message: "Provider returned no response body", retryable: true });
  }
  // Idle timeout: abort if no SSE event arrives within idleMs.
  const idle = new AbortController();
  const cleanup = abortAny([signal, idle.signal], () => undefined);
  let timer: ReturnType<typeof setTimeout> | undefined;
  const resetIdle = () => {
    if (timer) clearTimeout(timer);
    timer = setTimeout(() => idle.abort(new DOMException("Idle timeout", "TimeoutError")), idleMs);
  };
  resetIdle();
  try {
    const raw = parseSse(response.body, abortSignalMerge(signal, idle.signal));
    const events = protocol === "anthropic" ? parseAnthropicStream(raw) : parseOpenAiStream(raw);
    for await (const ev of events) {
      resetIdle();
      yield ev;
    }
  } finally {
    if (timer) clearTimeout(timer);
    cleanup();
  }
}

/** Merges two signals into one that aborts when either does. */
function abortSignalMerge(a: AbortSignal, b: AbortSignal): AbortSignal {
  if (a.aborted) return a;
  if (b.aborted) return b;
  const ctrl = new AbortController();
  const onAbort = () => ctrl.abort();
  a.addEventListener("abort", onAbort, { once: true });
  b.addEventListener("abort", onAbort, { once: true });
  return ctrl.signal;
}

async function* streamOnce(
  req: LlmRequest,
  provider: LlmProviderConfig,
  apiKey: string | null,
  opts: Required<LlmClientOptions>["timeouts"] extends never ? never : LlmTimeouts,
  fetchFn: typeof fetch,
  flags: ProviderFlags,
): AsyncGenerator<LlmEvent> {
  const streamOptions = flags.streamOptionsUnsupported !== true;
  const streaming = flags.streamingUnsupported !== true;

  const total = new AbortController();
  const totalTimer = setTimeout(() => total.abort(new DOMException("Total timeout", "TimeoutError")), opts.totalMs);
  const signal = req.signal ? abortSignalMerge(req.signal, total.signal) : total.signal;

  try {
    for (const stream of streaming ? [true, false] : [false]) {
      const built = buildRequest(req, provider, apiKey, { stream, streamOptions });
      const firstByte = new AbortController();
      const firstByteTimer = setTimeout(
        () => firstByte.abort(new DOMException("First byte timeout", "TimeoutError")),
        opts.firstByteMs,
      );
      const callSignal = abortSignalMerge(signal, firstByte.signal);

      let response: Response;
      try {
        response = await fetchFn(built.url, { method: "POST", headers: built.headers, body: built.body, signal: callSignal });
      } catch (err) {
        clearTimeout(firstByteTimer);
        throw normalizeFetchError(err, { localServer: isLocalBaseUrl(provider.baseUrl) });
      }
      clearTimeout(firstByteTimer);

      if (!response.ok) {
        const bodyText = await response.text().catch(() => undefined);
        if (stream && isStreamOptionsRejection(response.status, bodyText)) {
          flags.streamOptionsUnsupported = true; // remember per provider
          continue; // retry this attempt without stream_options
        }
        if (stream && response.status === 400 && typeof bodyText === "string" && /stream/i.test(bodyText)) {
          flags.streamingUnsupported = true;
          continue; // non-streaming fallback
        }
        throw normalizeHttpError(response.status, bodyText, response.headers);
      }

      if (!stream) {
        const json = (await response.json()) as Record<string, unknown>;
        const events = provider.protocol === "anthropic" ? anthropicResponseToEvents(json) : openAiResponseToEvents(json);
        for (const ev of events) yield ev;
        return;
      }

      yield* parseResponse(provider.protocol, response, opts.idleMs, signal);
      return;
    }
  } finally {
    clearTimeout(totalTimer);
  }
}

/** Maps a complete Anthropic (non-stream) response JSON to events. */
function anthropicResponseToEvents(json: Record<string, unknown>): LlmEvent[] {
  const events: LlmEvent[] = [];
  const content = (json.content as Record<string, unknown>[] | undefined) ?? [];
  for (const block of content) {
    if (block.type === "text" && typeof block.text === "string") {
      events.push({ type: "text_delta", text: block.text });
    } else if (block.type === "thinking" && typeof block.thinking === "string") {
      events.push({ type: "reasoning_delta", text: block.thinking });
    } else if (block.type === "tool_use") {
      const id = String(block.id ?? "");
      events.push({ type: "tool_call_start", id, name: String(block.name ?? "") });
      const rawArgs = JSON.stringify(block.input ?? {});
      events.push({ type: "tool_call_args_delta", id, text: rawArgs });
      events.push({
        type: "tool_call_end",
        id,
        args: (block.input && typeof block.input === "object" ? block.input : {}) as Record<string, unknown>,
        rawArgs,
      });
    }
  }
  const usage = json.usage as Record<string, unknown> | undefined;
  if (usage) {
    const u: LlmUsage = { inputTokens: Number(usage.input_tokens ?? 0), outputTokens: Number(usage.output_tokens ?? 0) };
    const cached = Number(usage.cache_read_input_tokens ?? 0);
    if (cached > 0) u.cachedTokens = cached;
    events.push({ type: "usage", usage: u });
  }
  const stopReason = json.stop_reason as string | undefined;
  events.push({
    type: "finish",
    reason: stopReason === "tool_use" ? "tool_calls" : stopReason === "max_tokens" ? "length" : "stop",
  });
  return events;
}

export interface StreamHooks {
  onEvent?: (event: LlmEvent) => void;
}

/**
 * Streams a chat request. Retries retryable errors with backoff+jitter,
 * but NEVER after the first token (text or reasoning) was emitted.
 */
export async function* streamChat(req: LlmRequest, options: LlmClientOptions, hooks: StreamHooks = {}): AsyncGenerator<LlmEvent> {
  const provider = options.getProvider(req.providerId);
  if (!provider) {
    yield { type: "error", error: { code: "not_found", message: `Unknown provider "${req.providerId}"`, retryable: false } };
    return;
  }
  const timeouts: LlmTimeouts = { ...DEFAULT_TIMEOUTS, ...options.timeouts };
  const retry = { retries: 2, baseMs: 400, maxMs: 8000, random: Math.random, ...options.retry };
  const fetchFn = options.fetchFn ?? fetch;
  const flags = options.flags?.get(provider.id) ?? {};
  if (options.flags && !options.flags.has(provider.id)) options.flags.set(provider.id, flags);

  const sem = semaphoreFor(provider.id, Math.max(1, options.concurrencyPerProvider ?? 4));
  await sem.acquire();
  try {
    const apiKey = options.resolveKey ? await options.resolveKey(provider.id) : null;

    let attempt = 0;
    let firstTokenEmitted = false;
    for (;;) {
      try {
        for await (const ev of streamOnce(req, provider, apiKey, timeouts, fetchFn, flags)) {
          if (ev.type === "text_delta" || ev.type === "reasoning_delta") firstTokenEmitted = true;
          if (ev.type === "error") {
            const err = new LlmError(ev.error);
            if (firstTokenEmitted || !err.retryable || attempt >= retry.retries) {
              yield ev;
              return;
            }
            throw err;
          }
          hooks.onEvent?.(ev);
          yield ev;
        }
        return;
      } catch (err) {
        const llmErr = normalizeFetchError(err, { localServer: isLocalBaseUrl(provider.baseUrl) });
        const canRetry = llmErr.retryable && !firstTokenEmitted && attempt < retry.retries;
        if (!canRetry) {
          yield { type: "error", error: llmErr.toShape() };
          return;
        }
        const cap = Math.min(retry.maxMs, retry.baseMs * 2 ** attempt);
        const wait = Math.min(llmErr.retryAfterMs ?? cap, 60_000) * (0.5 + retry.random() * 0.5);
        await new Promise((r) => setTimeout(r, wait));
        attempt++;
      }
    }
  } finally {
    sem.release();
  }
}

export interface ChatResult {
  text: string;
  reasoning: string;
  toolCalls: { id: string; name: string; args: Record<string, unknown>; rawArgs: string }[];
  usage?: LlmUsage;
  finish?: LlmEvent extends never ? never : Extract<LlmEvent, { type: "finish" }>["reason"];
}

/** Non-streaming convenience: collects streamChat into one result. */
export async function chat(req: LlmRequest, options: LlmClientOptions): Promise<ChatResult> {
  const result: ChatResult = { text: "", reasoning: "", toolCalls: [] };
  const toolNames = new Map<string, string>();
  for await (const ev of streamChat(req, options)) {
    switch (ev.type) {
      case "text_delta":
        result.text += ev.text;
        break;
      case "reasoning_delta":
        result.reasoning += ev.text;
        break;
      case "tool_call_start":
        toolNames.set(ev.id, ev.name);
        break;
      case "tool_call_end":
        result.toolCalls.push({ id: ev.id, name: toolNames.get(ev.id) ?? "", args: ev.args, rawArgs: ev.rawArgs });
        break;
      case "usage":
        result.usage = ev.usage;
        break;
      case "finish":
        result.finish = ev.reason;
        break;
      case "error":
        throw new LlmError(ev.error);
      default:
        break;
    }
  }
  return result;
}
