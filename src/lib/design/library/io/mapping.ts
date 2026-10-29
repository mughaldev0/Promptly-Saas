// design-check-ignore-file — maps foreign color values onto tokens.
import type { TokenDoc } from "../types";
import { normalizeColor } from "../color";
import { defaultDoc } from "../builtins";
import { setAt, requiredKeys } from "../schema";

/** One foreign token found in an imported file. */
export interface ForeignEntry {
  name: string;
  light?: string;
  dark?: string;
  kind?: "color" | "radius" | "shadow" | "font" | "size" | "space" | "duration" | "unknown";
}

/** Editable table: foreign name -> our dot path (e.g. "color.canvas"), or "" to ignore. */
export type Mapping = Record<string, string>;

export const DEFAULT_MAPPING: Mapping = {
  background: "color.canvas",
  foreground: "color.ink",
  card: "color.surface",
  "card-foreground": "",
  popover: "",
  "popover-foreground": "",
  primary: "color.accent",
  "primary-foreground": "",
  secondary: "color.hover",
  "secondary-foreground": "",
  muted: "color.inset",
  "muted-foreground": "color.ink-2",
  accent: "color.hover-2",
  "accent-foreground": "",
  destructive: "color.red",
  "destructive-foreground": "",
  border: "color.line",
  input: "color.line-strong",
  ring: "color.focus-ring",
  success: "color.green",
  warning: "color.orange",
  danger: "color.red",
  error: "color.red",
  radius: "radius.control",
  "font-sans": "type.family.sans",
  "font-mono": "type.family.mono",
  sans: "type.family.sans",
  mono: "type.family.mono",
  shadow: "shadow.card",
  "shadow-sm": "shadow.btn",
  "shadow-md": "shadow.card",
  "shadow-lg": "shadow.popover",
};

/** Every target the review dropdown offers. */
export function mappingTargets(): string[] {
  return requiredKeys().filter((k) => /^(color|radius|shadow|type\.family|type\.size|motion\.duration)\./.test(k));
}

const clean = (name: string) =>
  name.trim().replace(/^--/, "").replace(/^(st-|color-|colors-|tw-)/, "").replace(/\.default$/i, "").replace(/[._/\s]+/g, "-").toLowerCase();

/** Suggests a target for a foreign name: explicit mapping, then exact token name. */
export function suggestTarget(name: string, mapping: Mapping = DEFAULT_MAPPING): string {
  const n = clean(name);
  if (n in mapping) return mapping[n];
  const doc = defaultDoc();
  const parts = n.split("-");
  if (n in doc.color) return `color.${n}`;
  if (n.startsWith("radius-") && n.slice(7) in doc.radius) return `radius.${n.slice(7)}`;
  if (n.startsWith("rounded-") && n.slice(8) in doc.radius) return `radius.${n.slice(8)}`;
  if (n.startsWith("shadow-") && n.slice(7) in doc.shadow) return `shadow.${n.slice(7)}`;
  if (n.startsWith("text-") && n.slice(5) in doc.type.size) return `type.size.${n.slice(5)}`;
  if (n.startsWith("duration-") && n.slice(9) in doc.motion.duration) return `motion.duration.${n.slice(9)}`;
  if (parts[0] === "font" && parts[1] in doc.type.family) return `type.family.${parts[1]}`;
  if (n in doc.radius) return `radius.${n}`;
  return "";
}

export const toPx = (v: string): number | null => {
  const m = /^(-?\d*\.?\d+)\s*(px|rem|em)?$/.exec(v.trim());
  if (!m) return null;
  const n = parseFloat(m[1]);
  return m[2] === "rem" || m[2] === "em" ? n * 16 : n;
};
const toMs = (v: string): number | null => {
  const m = /^(\d*\.?\d+)\s*(ms|s)?$/.exec(v.trim());
  return m ? (m[2] === "s" ? parseFloat(m[1]) * 1000 : parseFloat(m[1])) : null;
};

export interface MappedRow { from: string; to: string; light?: string; dark?: string }
export interface BuildResult { tokens: TokenDoc; mapped: MappedRow[]; unmapped: ForeignEntry[]; warnings: string[] }

/**
 * Applies foreign entries onto a copy of the default doc using the mapping.
 * `addAsNew` lists unmapped names to add as new color tokens.
 */
export function buildFromEntries(entries: ForeignEntry[], mapping: Mapping = {}, addAsNew: string[] = [], preferExact = false): BuildResult {
  const doc = defaultDoc();
  const mapped: MappedRow[] = [];
  const unmapped: ForeignEntry[] = [];
  const warnings: string[] = [];
  const merged = { ...DEFAULT_MAPPING, ...mapping };
  for (const e of entries) {
    const key = clean(e.name);
    // Token files (DTCG, Figma) usually use our own names; shadcn CSS uses its own semantics.
    const exact = preferExact && key in doc.color ? `color.${key}` : "";
    const target = key in mapping ? mapping[key] : exact || suggestTarget(e.name, merged);
    if (!target) {
      if (addAsNew.includes(e.name)) {
        const light = e.light ? normalizeColor(e.light) : null;
        const dark = e.dark ? normalizeColor(e.dark) : light;
        if (light) { doc.color[key] = { value: { light, dark: dark ?? light }, description: `Imported from ${e.name}` }; mapped.push({ from: e.name, to: `color.${key}`, light, dark: dark ?? light }); continue; }
      }
      unmapped.push(e);
      continue;
    }
    const [group] = target.split(".");
    try {
      if (group === "color") {
        const light = e.light ? normalizeColor(e.light) : null;
        const dark = e.dark ? normalizeColor(e.dark) : null;
        if (!light && !dark) { warnings.push(`${e.name}: "${e.light ?? e.dark}" is not a color I can read`); unmapped.push(e); continue; }
        const name = target.slice(6);
        const cur = doc.color[name]?.value;
        const base = typeof cur === "object" ? cur : { light: "#000000", dark: "#ffffff" };
        doc.color[name] = { ...doc.color[name], value: { light: light ?? base.light, dark: dark ?? light ?? base.dark } };
        if (!dark && light) warnings.push(`${e.name}: no dark value; dark uses the light value`);
        mapped.push({ from: e.name, to: target, light: light ?? undefined, dark: dark ?? undefined });
      } else if (group === "radius") {
        const n = toPx(e.light ?? e.dark ?? "");
        if (n == null) { warnings.push(`${e.name}: radius "${e.light}" is not a length`); unmapped.push(e); continue; }
        setAt(doc, `${target}.value`, Math.round(n));
        mapped.push({ from: e.name, to: target, light: `${Math.round(n)}px` });
      } else if (group === "shadow") {
        const light = e.light ?? e.dark ?? "";
        setAt(doc, `${target}.value`, { light, dark: e.dark ?? light });
        mapped.push({ from: e.name, to: target, light, dark: e.dark });
      } else if (target.startsWith("type.family")) {
        const v = (e.light ?? e.dark ?? "").replace(/["']/g, "").trim();
        setAt(doc, `${target}.value`, v);
        mapped.push({ from: e.name, to: target, light: v });
      } else if (target.startsWith("type.size")) {
        const n = toPx(e.light ?? "");
        if (n == null) { unmapped.push(e); continue; }
        setAt(doc, `${target}.value.size`, n);
        mapped.push({ from: e.name, to: target, light: `${n}px` });
      } else if (target.startsWith("motion.duration")) {
        const n = toMs(e.light ?? "");
        if (n == null) { unmapped.push(e); continue; }
        setAt(doc, `${target}.value`, n);
        mapped.push({ from: e.name, to: target, light: `${n}ms` });
      } else {
        unmapped.push(e);
      }
    } catch {
      warnings.push(`${e.name}: could not apply to ${target}`);
      unmapped.push(e);
    }
  }
  return { tokens: doc, mapped, unmapped, warnings };
}
