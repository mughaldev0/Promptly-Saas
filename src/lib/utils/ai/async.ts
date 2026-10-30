/** Small async helpers used by the agent engine. Pure and dependency-free. */

/** Rejects with `AbortError` if the promise does not settle within ms. */
export function withTimeout<T>(promise: Promise<T>, ms: number, message = `Timed out after ${ms}ms`): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const t = setTimeout(() => reject(new DOMException(message, "TimeoutError")), ms);
    promise.then(
      (v) => {
        clearTimeout(t);
        resolve(v);
      },
      (err) => {
        clearTimeout(t);
        reject(err);
      },
    );
  });
}

export interface RetryOptions {
  retries?: number;
  baseMs?: number;
  maxMs?: number;
  /** Return false to give up immediately on this error. */
  shouldRetry?: (err: unknown, attempt: number) => boolean;
  /** Optional jitter source for tests. */
  random?: () => number;
}

const isAbort = (err: unknown) => err instanceof DOMException && (err.name === "AbortError" || err.name === "TimeoutError");

/** Retries a promise factory with exponential backoff plus jitter. */
export async function withRetry<T>(fn: (attempt: number) => Promise<T>, options: RetryOptions = {}): Promise<T> {
  const { retries = 3, baseMs = 200, maxMs = 4000, shouldRetry, random = Math.random } = options;
  let lastErr: unknown;
  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      return await fn(attempt);
    } catch (err) {
      lastErr = err;
      if (isAbort(err)) throw err;
      if (attempt >= retries) break;
      if (shouldRetry && !shouldRetry(err, attempt)) break;
      const backoff = Math.min(maxMs, baseMs * 2 ** attempt);
      const jittered = backoff * (0.5 + random() * 0.5);
      await new Promise((r) => setTimeout(r, jittered));
    }
  }
  throw lastErr;
}

/** Runs tasks with at most `limit` in flight, preserving input order of results. */
export async function pLimit<T>(tasks: (() => Promise<T>)[], limit: number): Promise<T[]> {
  const results = new Array<T>(tasks.length);
  let next = 0;
  const worker = async () => {
    while (next < tasks.length) {
      const i = next++;
      results[i] = await tasks[i]();
    }
  };
  await Promise.all(Array.from({ length: Math.max(1, Math.min(limit, tasks.length)) }, worker));
  return results;
}

/** Resolves when any of the given signals aborts; returns a cleanup function. */
export function abortAny(signals: (AbortSignal | undefined)[], onAbort: () => void): () => void {
  const active = signals.filter((s): s is AbortSignal => Boolean(s));
  if (active.some((s) => s.aborted)) {
    onAbort();
    return () => undefined;
  }
  const handler = () => onAbort();
  for (const s of active) s.addEventListener("abort", handler, { once: true });
  return () => {
    for (const s of active) s.removeEventListener("abort", handler);
  };
}
