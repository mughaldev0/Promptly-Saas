import type { ForeignEntry } from "./mapping";
import { parseCss, type ParseOutput } from "./css";
import { sanitizeText } from "./sanitize";

/**
 * Tolerant parser for JS object literals in pasted tailwind configs.
 * Text only: never eval, never import. Unsupported expressions become null.
 */
class LiteralParser {
  i = 0;
  constructor(private s: string) {}
  ws() { while (this.i < this.s.length && /[\s,]/.test(this.s[this.i])) this.i++; }
  str(): string {
    const q = this.s[this.i++];
    let out = "";
    while (this.i < this.s.length && this.s[this.i] !== q) { if (this.s[this.i] === "\\") this.i++; out += this.s[this.i++]; }
    this.i++;
    return out;
  }
  key(): string {
    this.ws();
    const c = this.s[this.i];
    if (c === '"' || c === "'" || c === "`") return this.str();
    if (c === "[") { this.i++; const k = this.value(); this.ws(); this.i++; return String(k); }
    const m = /^[\w$-]+/.exec(this.s.slice(this.i));
    if (!m) throw new Error("bad key");
    this.i += m[0].length;
    return m[0];
  }
  value(): unknown {
    this.ws();
    const c = this.s[this.i];
    if (c === "{") return this.object();
    if (c === "[") return this.array();
    if (c === '"' || c === "'" || c === "`") return this.str();
    // Bare expression: read until a delimiter at depth 0; unsupported -> null.
    let depth = 0;
    const start = this.i;
    while (this.i < this.s.length) {
      const ch = this.s[this.i];
      if ("([{".includes(ch)) depth++;
      else if (")]}".includes(ch)) { if (depth === 0) break; depth--; }
      else if (ch === "," && depth === 0) break;
      this.i++;
    }
    const raw = this.s.slice(start, this.i).trim();
    if (/^-?\d*\.?\d+$/.test(raw)) return Number(raw);
    if (raw === "true" || raw === "false") return raw === "true";
    return null;
  }
  array(): unknown[] {
    this.i++;
    const out: unknown[] = [];
    for (;;) { this.ws(); if (this.s[this.i] === "]" || this.i >= this.s.length) { this.i++; return out; } out.push(this.value()); }
  }
  object(): Record<string, unknown> {
    this.i++;
    const out: Record<string, unknown> = {};
    for (;;) {
      this.ws();
      if (this.s[this.i] === "}" || this.i >= this.s.length) { this.i++; return out; }
      if (this.s.startsWith("...", this.i)) { this.value(); continue; }
      const k = this.key();
      this.ws();
      if (this.s[this.i] === ":") { this.i++; out[k] = this.value(); } else out[k] = null;
    }
  }
}

function objectAfter(text: string, label: string): Record<string, unknown> | null {
  const re = new RegExp(`\\b${label}\\s*:\\s*\\{`);
  const m = re.exec(text);
  if (!m) return null;
  const p = new LiteralParser(text);
  p.i = m.index + m[0].length - 1;
  try { return p.object(); } catch { return null; }
}

function flatten(obj: Record<string, unknown>, prefix = ""): [string, unknown][] {
  const out: [string, unknown][] = [];
  for (const [k, v] of Object.entries(obj)) {
    const name = k === "DEFAULT" ? prefix : prefix ? `${prefix}-${k}` : k;
    if (v && typeof v === "object" && !Array.isArray(v)) out.push(...flatten(v as Record<string, unknown>, name));
    else out.push([name, v]);
  }
  return out;
}

/** Tailwind 3 theme / theme.extend objects, or a Tailwind 4 @theme block. */
export function parseTailwind(text: string): ParseOutput {
  const src = sanitizeText(text).replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:])\/\/.*$/gm, "$1");
  if (/@theme\b/.test(src)) return parseCss(src);
  const warnings: string[] = [];
  const theme = objectAfter(src, "extend") ?? objectAfter(src, "theme") ?? (() => { const p = new LiteralParser(src); p.i = src.indexOf("{"); try { return p.object(); } catch { return null; } })();
  if (!theme) return { entries: [], warnings: ["Could not find a theme or theme.extend object"] };
  const entries: ForeignEntry[] = [];
  const groups: [string, ForeignEntry["kind"], string][] = [
    ["colors", "color", ""], ["borderRadius", "radius", "radius-"], ["fontFamily", "font", "font-"],
    ["fontSize", "size", "text-"], ["boxShadow", "shadow", "shadow-"], ["spacing", "space", "space-"],
  ];
  for (const [group, kind, prefix] of groups) {
    const g = theme[group];
    if (!g || typeof g !== "object") continue;
    for (const [name, v] of flatten(g as Record<string, unknown>)) {
      const value = Array.isArray(v) ? (kind === "font" ? v.join(", ") : String(v[0])) : v;
      if (value == null) { warnings.push(`${group}.${name} uses an expression and was skipped`); continue; }
      if (typeof value === "string" && /var\(/.test(value)) { warnings.push(`${group}.${name} references a CSS variable and was skipped`); continue; }
      entries.push({ name: kind === "radius" && name === "" ? "radius" : `${prefix}${name}` || group, light: String(value), kind });
    }
  }
  return { entries, warnings };
}
