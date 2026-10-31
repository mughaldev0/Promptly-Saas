// design-check-ignore-file — contrast math compares against fixed black/white.
import { modeValue } from "@/lib/design/token-core.js";
import type { TokenDoc } from "./types";
import { contrast, isValidHex, shiftLightness } from "./color";
import { normalizeDoc, requiredKeys, getAt, setAt } from "./schema";
import { defaultDoc } from "./builtins";

export interface ContrastResult { pair: string; fg: string; bg: string; mode: "light" | "dark"; ratio: number; pass: boolean }
export interface Fix { id: string; label: string; apply: (doc: TokenDoc) => TokenDoc }
export interface ValidationResult {
  ok: boolean;
  errors: string[];
  warnings: string[];
  contrast: ContrastResult[];
  fixes: Fix[];
}

export const AA = 4.5;
const WHITE = "#ffffff";
export const CONTRAST_PAIRS: { pair: string; fg: string; bg: string }[] = [
  { pair: "ink on canvas", fg: "ink", bg: "canvas" },
  { pair: "ink-2 on surface", fg: "ink-2", bg: "surface" },
  { pair: "accent-ink on surface", fg: "accent-ink", bg: "surface" },
  { pair: "white on accent", fg: "#white", bg: "accent" },
];

const ALLOWED_WEIGHTS = [400, 500, 600];
const SCALE_STEP = 4;
const DURATION_RANGE = [40, 1200] as const;
const clone = (d: TokenDoc) => JSON.parse(JSON.stringify(d)) as TokenDoc;

export function colorOf(doc: TokenDoc, name: string, mode: "light" | "dark"): string {
  if (name === "#white") return WHITE;
  const tok = doc.color[name];
  return tok ? String(modeValue(doc, tok.value, mode)) : "";
}

export function contrastReport(doc: TokenDoc): ContrastResult[] {
  const out: ContrastResult[] = [];
  for (const mode of ["light", "dark"] as const) {
    for (const p of CONTRAST_PAIRS) {
      const fg = colorOf(doc, p.fg, mode), bg = colorOf(doc, p.bg, mode);
      const ratio = contrast(fg, bg);
      out.push({ pair: p.pair, fg, bg, mode, ratio: Math.round(ratio * 100) / 100, pass: ratio >= AA });
    }
  }
  return out;
}

/** Nudges a foreground (or the accent background) in OKLCH until AA passes. */
function fixContrast(doc: TokenDoc, p: (typeof CONTRAST_PAIRS)[number], mode: "light" | "dark"): TokenDoc {
  const d = clone(doc);
  const target = p.fg === "#white" ? p.bg : p.fg;
  const tok = d.color[target];
  const cur = { ...(typeof tok.value === "string" ? { light: colorOf(d, target, "light"), dark: colorOf(d, target, "dark") } : tok.value) };
  const bg = () => colorOf(d, p.bg, mode);
  // Text on a light background gets darker; white-on-accent darkens the accent.
  const direction = p.fg === "#white" ? -1 : contrast("#000000", bg()) > contrast(WHITE, bg()) ? -1 : 1;
  for (let i = 0; i < 60; i++) {
    const fg = p.fg === "#white" ? WHITE : cur[mode];
    const back = p.fg === "#white" ? cur[mode] : bg();
    if (contrast(fg, back) >= AA + 0.05) break;
    cur[mode] = shiftLightness(cur[mode], direction * 0.01);
    tok.value = cur;
  }
  tok.value = cur;
  return d;
}

export function validateSet(input: TokenDoc): ValidationResult {
  const errors: string[] = [];
  const warnings: string[] = [];
  const fixes: Fix[] = [];
  const { filled, errors: schemaErrors } = normalizeDoc(input);
  errors.push(...schemaErrors);
  if (filled.length) {
    errors.push(`Missing ${filled.length} required token(s): ${filled.slice(0, 6).join(", ")}${filled.length > 6 ? " ..." : ""}`);
    fixes.push({ id: "fill-missing", label: `Fill ${filled.length} missing token(s) from the default set`, apply: (d) => normalizeDoc(d).doc });
  }
  const doc = normalizeDoc(input).doc;

  for (const [name, tok] of Object.entries(doc.color)) {
    for (const mode of ["light", "dark"] as const) {
      const v = colorOf(doc, name, mode);
      if (!isValidHex(v)) {
        errors.push(`color.${name} (${mode}) is not a valid hex color: "${v}"`);
        fixes.push({
          id: `color-${name}-${mode}`,
          label: `Reset color.${name} (${mode}) to the default`,
          apply: (d) => { const c = clone(d); const def = defaultDoc().color[name]; c.color[name] = def ?? { value: { light: "#000000", dark: "#ffffff" } }; return c; },
        });
      }
    }
    void tok;
  }

  const report = contrastReport(doc);
  for (const r of report.filter((x) => !x.pass)) {
    warnings.push(`AA fails: ${r.pair} (${r.mode}) is ${r.ratio}:1, needs ${AA}:1`);
    const pair = CONTRAST_PAIRS.find((p) => p.pair === r.pair)!;
    fixes.push({ id: `contrast-${r.pair}-${r.mode}`, label: `Adjust ${pair.fg === "#white" ? "accent" : pair.fg} (${r.mode}) to pass AA`, apply: (d) => fixContrast(normalizeDoc(d).doc, pair, r.mode) });
  }

  const offScale = Object.entries(doc.space).filter(([, t]) => t.value % SCALE_STEP !== 0);
  if (offScale.length) {
    errors.push(`Spacing off the 4px scale: ${offScale.map(([k, t]) => `${k}=${t.value}`).join(", ")}`);
    fixes.push({ id: "space-round", label: "Round spacing to the 4px scale", apply: (d) => { const c = clone(d); for (const t of Object.values(c.space)) t.value = Math.round(t.value / SCALE_STEP) * SCALE_STEP; return c; } });
  }

  const families = Object.keys(doc.type.family);
  if (families.length > 2 || families.some((f) => f !== "sans" && f !== "mono")) {
    errors.push(`Only two font families (sans, mono) are allowed; found ${families.join(", ")}`);
    fixes.push({ id: "families", label: "Keep only sans and mono", apply: (d) => { const c = clone(d); c.type.family = { sans: c.type.family.sans ?? defaultDoc().type.family.sans, mono: c.type.family.mono ?? defaultDoc().type.family.mono }; return c; } });
  }
  const badWeights = Object.entries(doc.type.weight).filter(([, t]) => !ALLOWED_WEIGHTS.includes(t.value));
  if (badWeights.length) {
    errors.push(`Weights must be 400, 500 or 600: ${badWeights.map(([k, t]) => `${k}=${t.value}`).join(", ")}`);
    fixes.push({ id: "weights", label: "Snap weights to 400/500/600", apply: (d) => { const c = clone(d); for (const t of Object.values(c.type.weight)) t.value = ALLOWED_WEIGHTS.reduce((a, b) => (Math.abs(b - t.value) < Math.abs(a - t.value) ? b : a)); return c; } });
  }

  const badDur = Object.entries(doc.motion.duration).filter(([, t]) => t.value < DURATION_RANGE[0] || t.value > DURATION_RANGE[1]);
  if (badDur.length) {
    errors.push(`Durations must be ${DURATION_RANGE[0]}-${DURATION_RANGE[1]}ms: ${badDur.map(([k, t]) => `${k}=${t.value}`).join(", ")}`);
    fixes.push({ id: "durations", label: "Clamp durations to a sane range", apply: (d) => { const c = clone(d); for (const t of Object.values(c.motion.duration)) t.value = Math.min(DURATION_RANGE[1], Math.max(DURATION_RANGE[0], t.value)); return c; } });
  }
  for (const [k, t] of Object.entries(doc.motion.ease)) {
    if (t.value.length !== 4 || t.value.some((n) => !Number.isFinite(n)) || t.value[0] < 0 || t.value[0] > 1 || t.value[2] < 0 || t.value[2] > 1) errors.push(`motion.ease.${k} is not a valid cubic-bezier`);
  }

  // Gradient tokens: stops must reference known color tokens or valid hex.
  for (const [name, tok] of Object.entries(doc.gradient ?? {})) {
    for (const mode of ["light", "dark"] as const) {
      const def = tok.value?.[mode];
      if (!def || def.stops.length < 2 || def.stops.length > 5) {
        errors.push(`gradient.${name} (${mode}) needs 2 to 5 stops`);
        continue;
      }
      for (const stop of def.stops) {
        const alias = /^\{color\.([\w-]+)\}$/.exec(stop.color);
        if (alias && !doc.color[alias[1]]) errors.push(`gradient.${name} (${mode}) references unknown color.${alias[1]}`);
        else if (!alias && !isValidHex(stop.color)) errors.push(`gradient.${name} (${mode}) stop "${stop.color}" is not a color token alias or hex`);
      }
    }
  }

  // Duplicate names across categories that compile to the same CSS variable.
  const seen = new Map<string, string>();
  for (const key of requiredKeys(doc).concat(Object.keys(doc.color).map((k) => `color.${k}`))) {
    const leaf = key.split(".").pop()!.toLowerCase();
    const group = key.split(".")[0];
    const id = `${group}:${leaf}`;
    if (seen.has(id) && seen.get(id) !== key) warnings.push(`Duplicate token name "${leaf}" in ${group}`);
    seen.set(id, key);
  }

  return { ok: errors.length === 0, errors, warnings, contrast: report, fixes };
}

/** Applies every fix in order (fills, clamps, contrast nudges). */
export function autoFixAll(doc: TokenDoc): TokenDoc {
  let d = normalizeDoc(doc).doc;
  for (let round = 0; round < 3; round++) {
    const v = validateSet(d);
    if (!v.fixes.length) break;
    for (const f of v.fixes) d = f.apply(d);
  }
  return d;
}

export { getAt, setAt };
