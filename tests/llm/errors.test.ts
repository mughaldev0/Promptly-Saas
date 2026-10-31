import { describe, expect, it } from "vitest";
import { LlmError, normalizeFetchError, normalizeHttpError, parseRetryAfterMs } from "@/lib/llm/normalize-errors";

describe("normalizeHttpError", () => {
  it.each([
    [401, "Key invalid or expired", false],
    [403, "Key lacks access or region blocked", false],
    [404, "Wrong base URL or model id", false],
    [402, "Billing or credits needed", false],
    [413, "Input too large", false],
  ] as const)("%d -> %s", (status, message, retryable) => {
    const err = normalizeHttpError(status);
    expect(err).toBeInstanceOf(LlmError);
    expect(err.status).toBe(status);
    expect(err.message).toContain(message);
    expect(err.retryable).toBe(retryable);
    expect(err.hint).toBeTruthy();
  });

  it("400 includes the provider message", () => {
    const err = normalizeHttpError(400, '{"error":{"message":"model xyz not found"}}');
    expect(err.code).toBe("bad_request");
    expect(err.message).toContain("model xyz not found");
  });

  it("429 is retryable and parses Retry-After", () => {
    const err = normalizeHttpError(429, undefined, { "retry-after": "7" });
    expect(err.code).toBe("rate_limited");
    expect(err.retryable).toBe(true);
    expect(err.retryAfterMs).toBe(7000);
  });

  it("5xx is a retryable provider problem", () => {
    const err = normalizeHttpError(503);
    expect(err.code).toBe("provider_error");
    expect(err.retryable).toBe(true);
  });
});

describe("parseRetryAfterMs", () => {
  it("parses seconds", () => {
    expect(parseRetryAfterMs({ "Retry-After": "3" })).toBe(3000);
  });
  it("parses epoch-seconds reset headers", () => {
    const future = Math.floor(Date.now() / 1000) + 5;
    const ms = parseRetryAfterMs({ "x-ratelimit-reset": String(future) });
    expect(ms).toBeGreaterThan(0);
    expect(ms).toBeLessThanOrEqual(5000);
  });
});

describe("normalizeFetchError", () => {
  it("TypeError means browser blocked (CORS/offline) with proxy hint", () => {
    const err = normalizeFetchError(new TypeError("Failed to fetch"));
    expect(err.code).toBe("network_blocked");
    expect(err.hint).toContain("Proxy mode");
  });
  it("local servers get the OLLAMA_ORIGINS hint", () => {
    const err = normalizeFetchError(new TypeError("Failed to fetch"), { localServer: true });
    expect(err.hint).toContain("OLLAMA_ORIGINS");
  });
  it("abort maps to non-retryable cancelled", () => {
    const err = normalizeFetchError(new DOMException("x", "AbortError"));
    expect(err.code).toBe("aborted");
    expect(err.retryable).toBe(false);
  });
  it("timeout is retryable", () => {
    const err = normalizeFetchError(new DOMException("x", "TimeoutError"));
    expect(err.code).toBe("timeout");
    expect(err.retryable).toBe(true);
  });
});
