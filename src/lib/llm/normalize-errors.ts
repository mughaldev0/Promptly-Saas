/**
 * Maps any provider/network failure to a plain-language LlmError with a
 * fix hint. Keys and request bodies are never included in messages.
 */

import type { LlmErrorShape } from "./types";

export class LlmError extends Error implements LlmErrorShape {
  readonly code: string;
  readonly retryable: boolean;
  readonly retryAfterMs?: number;
  readonly status?: number;
  readonly hint?: string;

  constructor(shape: LlmErrorShape) {
    super(shape.message);
    this.name = "LlmError";
    this.code = shape.code;
    this.retryable = shape.retryable;
    this.retryAfterMs = shape.retryAfterMs;
    this.status = shape.status;
    this.hint = shape.hint;
  }

  toShape(): LlmErrorShape {
    return {
      code: this.code,
      message: this.message,
      retryable: this.retryable,
      retryAfterMs: this.retryAfterMs,
      status: this.status,
      hint: this.hint,
    };
  }
}

/** Extracts a short provider message from an error body, without leaking payloads. */
function providerMessage(bodyText: string | undefined): string | undefined {
  if (!bodyText) return undefined;
  try {
    const parsed = JSON.parse(bodyText) as { error?: { message?: unknown } | string; message?: unknown };
    const raw =
      typeof parsed?.error === "string" ? parsed.error : (parsed?.error?.message ?? parsed?.message);
    if (typeof raw === "string" && raw.trim()) return raw.slice(0, 300);
  } catch {
    /* not JSON */
  }
  return undefined;
}

/** Parses Retry-After (seconds or HTTP date) plus common reset headers. */
export function parseRetryAfterMs(headers: Headers | Record<string, string> | undefined): number | undefined {
  const get = (name: string): string | null => {
    if (!headers) return null;
    if (headers instanceof Headers) return headers.get(name);
    const key = Object.keys(headers).find((k) => k.toLowerCase() === name);
    return key ? headers[key] : null;
  };
  const retryAfter = get("retry-after");
  if (retryAfter) {
    const secs = Number(retryAfter);
    if (!Number.isNaN(secs)) return Math.max(0, secs * 1000);
    const date = Date.parse(retryAfter);
    if (!Number.isNaN(date)) return Math.max(0, date - Date.now());
  }
  const reset = get("x-ratelimit-reset") ?? get("x-ratelimit-reset-requests");
  if (reset) {
    const n = Number(reset);
    if (!Number.isNaN(n)) {
      // Epoch seconds or milliseconds.
      const ms = n > 1e12 ? n : n * 1000;
      return Math.max(0, ms - Date.now());
    }
  }
  return undefined;
}

const STATUS_MAP: Record<number, { code: string; message: string; hint: string; retryable: boolean }> = {
  400: { code: "bad_request", message: "Request rejected", hint: "Check the model id and request settings.", retryable: false },
  401: { code: "auth", message: "Key invalid or expired", hint: "Check the API key in Settings.", retryable: false },
  402: { code: "billing", message: "Billing or credits needed", hint: "Add credit or pick a free model.", retryable: false },
  403: { code: "forbidden", message: "Key lacks access or region blocked", hint: "Check the key's permissions and region.", retryable: false },
  404: { code: "not_found", message: "Wrong base URL or model id", hint: "Edit the provider URL or pick another model.", retryable: false },
  408: { code: "timeout", message: "Provider timed out", hint: "Try again or increase timeouts in Advanced settings.", retryable: true },
  413: { code: "too_large", message: "Input too large", hint: "Shorten the conversation or pick a model with a larger context window.", retryable: false },
  429: { code: "rate_limited", message: "Rate limited", hint: "Wait a moment, or route to another provider.", retryable: true },
};

/** Maps an HTTP error response to an LlmError. */
export function normalizeHttpError(
  status: number,
  bodyText?: string,
  headers?: Headers | Record<string, string>,
): LlmError {
  const base = STATUS_MAP[status];
  const providerMsg = providerMessage(bodyText);
  if (base) {
    return new LlmError({
      ...base,
      status,
      message: providerMsg ? `${base.message}: ${providerMsg}` : base.message,
      retryAfterMs: status === 429 ? parseRetryAfterMs(headers) : undefined,
    });
  }
  if (status >= 500) {
    return new LlmError({
      code: "provider_error",
      status,
      message: providerMsg ? `Provider problem: ${providerMsg}` : "Provider problem",
      hint: "The provider is having issues. Try again or use a fallback model.",
      retryable: true,
      retryAfterMs: parseRetryAfterMs(headers),
    });
  }
  return new LlmError({
    code: "http_error",
    status,
    message: providerMsg ?? `Unexpected HTTP ${status}`,
    hint: "Check the provider settings.",
    retryable: false,
  });
}

/**
 * Maps a fetch-level failure. A TypeError with no response means the browser
 * blocked the call (CORS / offline / mixed content) — the hint points at
 * Proxy mode and local-server CORS settings.
 */
export function normalizeFetchError(err: unknown, opts: { localServer?: boolean } = {}): LlmError {
  if (err instanceof LlmError) return err;
  if (err instanceof DOMException && err.name === "AbortError") {
    return new LlmError({ code: "aborted", message: "Request cancelled", retryable: false });
  }
  if (err instanceof DOMException && err.name === "TimeoutError") {
    return new LlmError({
      code: "timeout",
      message: "Request timed out",
      hint: "Try again or increase timeouts in Advanced settings.",
      retryable: true,
    });
  }
  if (err instanceof TypeError) {
    const localHint = opts.localServer
      ? " For local servers: Ollama needs OLLAMA_ORIGINS to include this site; LM Studio needs CORS enabled."
      : "";
    return new LlmError({
      code: "network_blocked",
      message: "Blocked by the browser (CORS), offline, or mixed content",
      hint: `Enable Proxy mode for this provider, or check your connection.${localHint}`,
      retryable: true,
    });
  }
  return new LlmError({
    code: "unknown",
    message: err instanceof Error ? err.message : "Unknown error",
    retryable: false,
  });
}

export function isLocalBaseUrl(baseUrl: string): boolean {
  try {
    const host = new URL(baseUrl).hostname;
    return host === "localhost" || host === "127.0.0.1" || host === "::1" || host.startsWith("192.168.") || host.startsWith("10.") || /^172\.(1[6-9]|2\d|3[01])\./.test(host);
  } catch {
    return false;
  }
}
