/** JSON helpers for messy model output. Never throws. */

export interface JsonParseResult<T = unknown> {
  ok: boolean;
  value?: T;
  error?: string;
  /** True when the input had to be repaired before parsing. */
  repaired?: boolean;
}

/** Parses JSON, returning a result object instead of throwing. */
export function safeJsonParse<T = unknown>(input: string): JsonParseResult<T> {
  try {
    return { ok: true, value: JSON.parse(input) as T };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : String(err) };
  }
}

/**
 * Best-effort repair of common model JSON mistakes: trailing commas,
 * unquoted keys, single quotes, comments and truncated input (unbalanced
 * braces/brackets/strings are closed).
 */
export function jsonRepair(input: string): string {
  let s = input.trim();
  // Strip code fences.
  s = s.replace(/^```(?:json)?\s*/i, "").replace(/```\s*$/, "");
  // Strip line and block comments (outside strings, best effort).
  s = s.replace(/(^|[^:"'])\/\/[^\n]*/g, "$1").replace(/\/\*[\s\S]*?\*\//g, "");
  // Quote unquoted keys: { foo: 1 } -> { "foo": 1 }
  s = s.replace(/([{,]\s*)([A-Za-z_$][\w$-]*)(\s*:)/g, '$1"$2"$3');
  // Single-quoted strings -> double-quoted (naive but effective for model output).
  s = s.replace(/'([^'\\]*)'/g, (_m, inner: string) => `"${inner.replace(/"/g, '\\"')}"`);
  // Trailing commas before } or ].
  s = s.replace(/,(\s*[}\]])/g, "$1");
  // Close a truncated string.
  const quotes = (s.match(/(?<!\\)"/g) ?? []).length;
  if (quotes % 2 === 1) s += '"';
  // Drop a dangling separator/key fragment at the tail: `{"a":1,` or `{"a":`
  s = s.replace(/,\s*("(?:[^"\\]|\\.)*"\s*:?\s*)?$/, "");
  // Close unbalanced brackets/braces.
  const stack: string[] = [];
  let inStr = false;
  let esc = false;
  for (const ch of s) {
    if (esc) {
      esc = false;
      continue;
    }
    if (ch === "\\" && inStr) {
      esc = true;
      continue;
    }
    if (ch === '"') inStr = !inStr;
    else if (!inStr) {
      if (ch === "{" || ch === "[") stack.push(ch);
      else if (ch === "}" || ch === "]") stack.pop();
    }
  }
  while (stack.length) s += stack.pop() === "{" ? "}" : "]";
  return s;
}

/** Repairs then parses; reports whether repair changed anything. */
export function parseJsonLenient<T = unknown>(input: string): JsonParseResult<T> {
  const direct = safeJsonParse<T>(input);
  if (direct.ok) return direct;
  const repaired = jsonRepair(input);
  if (repaired === input.trim()) return direct;
  const second = safeJsonParse<T>(repaired);
  return second.ok ? { ...second, repaired: true } : direct;
}
