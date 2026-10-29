// design-check-ignore-file — parses foreign CSS color values.
import { sanitizeText } from "./sanitize";
import type { ForeignEntry } from "./mapping";

export interface ParseOutput { entries: ForeignEntry[]; warnings: string[]; name?: string }

const kindOf = (name: string, value: string): ForeignEntry["kind"] => {
  if (/radius/.test(name)) return "radius";
  if (/shadow/.test(name)) return "shadow";
  if (/font/.test(name)) return "font";
  return /^(#|rgb|hsl|oklch|\d+(\.\d+)?(deg)?\s+\d)/.test(value.trim()) ? "color" : "unknown";
};

function readVars(block: string): Record<string, string> {
  const out: Record<string, string> = {};
  for (const m of block.matchAll(/(--[\w-]+)\s*:\s*([^;]+);?/g)) out[m[1]] = m[2].trim();
  return out;
}

/** Collects the bodies of every rule whose selector matches. Handles one level of nesting (@layer). */
function blocks(css: string, selector: RegExp): string[] {
  const out: string[] = [];
  const re = /([^{}]+)\{([^{}]*)\}/g;
  let m;
  while ((m = re.exec(css))) if (selector.test(m[1].trim())) out.push(m[2]);
  return out;
}

/** CSS variables (:root / .dark), shadcn and tweakcn themes, Tailwind 4 @theme blocks. */
export function parseCss(text: string): ParseOutput {
  const css = sanitizeText(text).replace(/\/\*[\s\S]*?\*\//g, "");
  const warnings: string[] = [];
  const light: Record<string, string> = {};
  const dark: Record<string, string> = {};
  for (const b of blocks(css, /(^|,)\s*(:root|html|@theme(\s+inline)?)\s*$/)) Object.assign(light, readVars(b));
  for (const b of blocks(css, /\.dark|\[data-theme=["']?dark/)) Object.assign(dark, readVars(b));
  // @theme blocks are at-rules: "@theme inline { ... }" matched above via the selector text.
  const entries: ForeignEntry[] = [];
  for (const name of new Set([...Object.keys(light), ...Object.keys(dark)])) {
    const l = light[name], d = dark[name];
    const v = l ?? d;
    if (/var\(/.test(v)) { warnings.push(`${name} references another variable and was skipped`); continue; }
    const clean = name.replace(/^--/, "").replace(/^(color|radius|font|shadow|text)-/, (p) => (p === "color-" ? "" : p));
    entries.push({ name: clean, light: l, dark: d, kind: kindOf(name, v) });
  }
  if (!entries.length) warnings.push("No CSS variables found in :root, .dark or @theme blocks");
  return { entries, warnings };
}
