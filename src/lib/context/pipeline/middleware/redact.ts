/** Redaction: strips emails, phone numbers and API-key-like strings. */

import type { Middleware } from "../types";

export interface RedactionPattern {
  name: string;
  pattern: RegExp;
  replacement: string;
}

// Order matters: keys first so the phone pattern can't swallow key digits.
export const DEFAULT_REDACTIONS: RedactionPattern[] = [
  {
    name: "api-key",
    pattern: /\b(?:sk|pk|api|key|token|secret|bearer)[-_]?[A-Za-z0-9]{16,}\b|\b[A-Za-z0-9_-]{32,}\b/gi,
    replacement: "[redacted-key]",
  },
  { name: "email", pattern: /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g, replacement: "[redacted-email]" },
  { name: "phone", pattern: /\+?\d(?:[\s().-]?\d){7,}/g, replacement: "[redacted-phone]" },
];

/** Applies redaction patterns to a text. Returns the redacted text and whether anything changed. */
export function redactText(text: string, patterns: RedactionPattern[] = DEFAULT_REDACTIONS): { text: string; redacted: boolean } {
  let out = text;
  let redacted = false;
  for (const { pattern, replacement } of patterns) {
    const next = out.replace(pattern, replacement);
    if (next !== out) redacted = true;
    out = next;
  }
  return { text: out, redacted };
}

/** Redacts the user input before it enters history or context. */
export const redactMiddleware: Middleware = async (state, next) => {
  const { text, redacted } = redactText(state.input.userInput);
  if (redacted) {
    state.input = { ...state.input, userInput: text };
    state.redactionsApplied = true;
  }
  await next();
};
