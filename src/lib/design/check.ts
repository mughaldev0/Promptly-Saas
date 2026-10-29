// design-check-ignore-file
/** Browser-safe entry point for the design linter (used by the in-app agent). */
import { checkDesign as core, type Violation, type CheckOptions } from "./check-core.js";
import { tokenDoc } from "./tokens";
import allowlist from "../../../design/allowlist.json";

export type { Violation, DesignRule } from "./check-core.js";
export { RULES, newViolations, toBaseline, renderReport } from "./check-core.js";

/** Maps raw values back to token names so suggestions can name the exact token. */
export function colorTokenMap(doc: { color?: Record<string, { value: unknown }> } = tokenDoc): Record<string, string> {
  const map: Record<string, string> = {};
  for (const [name, tok] of Object.entries(doc.color ?? {})) {
    const v = tok.value as string | { light?: string; dark?: string };
    if (typeof v === "string") { if (v.startsWith("#")) map[v.toLowerCase()] = name; continue; }
    if (v.light) map[v.light.toLowerCase()] ??= name;
    if (v.dark) map[v.dark.toLowerCase()] ??= name;
  }
  return map;
}

export function checkDesign(files: { path: string; content: string }[], opts: CheckOptions = {}): Violation[] {
  return core(files, { allowlist, colorTokens: colorTokenMap(), ...opts });
}
