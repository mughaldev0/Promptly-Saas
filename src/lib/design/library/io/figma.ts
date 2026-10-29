import type { ForeignEntry } from "./mapping";
import type { ParseOutput } from "./css";
import { parseDtcg } from "./dtcg";
import { toHex } from "../color";

type Json = Record<string, unknown>;
const isObj = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);

export function isFigmaVariables(json: unknown): boolean {
  return isObj(json) && (Array.isArray(json.variables) || Array.isArray((json as Json).collections) || isObj((json as Json).meta));
}
export function isTokensStudio(json: unknown): boolean {
  return isObj(json) && ("$themes" in json || "$metadata" in json);
}

/** Tokens Studio (multi-set) and Figma Variables REST/plugin exports. */
export function parseFigma(json: unknown): ParseOutput {
  if (!isObj(json)) return { entries: [], warnings: ["Not a JSON object"] };
  if (isTokensStudio(json)) {
    // Sets named *light* / *dark* map to modes; other sets are shared.
    const warnings: string[] = [];
    const merged = new Map<string, ForeignEntry>();
    for (const [setName, set] of Object.entries(json)) {
      if (setName.startsWith("$")) continue;
      const mode = /dark/i.test(setName) ? "dark" : "light";
      for (const e of parseDtcg(set, json).entries) {
        const cur = merged.get(e.name) ?? { name: e.name, kind: e.kind };
        if (mode === "dark") cur.dark = e.light ?? e.dark; else { cur.light = e.light ?? cur.light; if (e.dark) cur.dark = e.dark; }
        merged.set(e.name, cur);
      }
    }
    return { entries: [...merged.values()], warnings };
  }
  // Figma Variables: { variables: [{ name, resolvedType, valuesByMode }], collections/modes }
  const vars = (Array.isArray(json.variables) ? json.variables : isObj(json.meta) && isObj((json.meta as Json).variables) ? Object.values((json.meta as Json).variables as Json) : []) as Json[];
  const modeNames = new Map<string, string>();
  const cols = (Array.isArray(json.collections) ? json.collections : isObj(json.meta) && isObj((json.meta as Json).variableCollections) ? Object.values((json.meta as Json).variableCollections as Json) : []) as Json[];
  for (const c of cols) for (const m of (c.modes as Json[] | undefined) ?? []) modeNames.set(String(m.modeId), String(m.name));
  const entries: ForeignEntry[] = [];
  for (const v of vars) {
    const name = String(v.name ?? "").split("/").pop()!.toLowerCase().replace(/\s+/g, "-");
    const byMode = (v.valuesByMode ?? {}) as Json;
    const e: ForeignEntry = { name, kind: v.resolvedType === "COLOR" ? "color" : v.resolvedType === "FLOAT" ? "radius" : "unknown" };
    for (const [modeId, raw] of Object.entries(byMode)) {
      const label = modeNames.get(modeId) ?? modeId;
      const value = isObj(raw) && "r" in raw
        ? toHex({ r: Number(raw.r) * 255, g: Number(raw.g) * 255, b: Number(raw.b) * 255, a: Number(raw.a ?? 1) })
        : typeof raw === "number" ? `${raw}px` : isObj(raw) ? undefined : String(raw);
      if (!value) continue;
      if (/dark/i.test(label)) e.dark = value; else e.light ??= value;
    }
    if (e.light || e.dark) entries.push(e);
  }
  return { entries, warnings: entries.length ? [] : ["No Figma variables found"] };
}
