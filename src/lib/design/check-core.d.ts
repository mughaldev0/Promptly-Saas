export type DesignRule =
  | "no-raw-color" | "no-arbitrary-value" | "no-off-scale-spacing" | "no-extra-font"
  | "no-gradient-slop" | "no-emoji-ui" | "no-raw-motion" | "no-animate-layout"
  | "no-heavy-shadow" | "no-placeholder-copy" | "a11y-basics" | "radius-consistency";

export interface Violation {
  path: string;
  line: number;
  rule: DesignRule;
  found: string;
  suggestion: string;
  severity: "error" | "warning";
}

export interface CheckOptions {
  allowlist?: { arbitrary?: { value: string; reason?: string }[]; gradients?: { id: string; reason?: string }[] };
  colorTokens?: Record<string, string>;
}

export const RULES: DesignRule[];
export function checkDesign(files: { path: string; content: string }[], opts?: CheckOptions): Violation[];
export function baselineKey(v: Violation): string;
export function toBaseline(v: Violation[]): Record<string, number>;
export function newViolations(v: Violation[], baseline: Record<string, number>): Violation[];
export function renderReport(v: Violation[], opts?: { title?: string; baselined?: number }): string;
