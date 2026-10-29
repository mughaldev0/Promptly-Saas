// design-check-ignore-file — exporters emit token values.
import { zipSync, strToU8 } from "fflate";
import { renderCss, modeValue } from "@/lib/design/token-core.js";
import type { TokenSet, TokenDoc } from "../types";
import { contrastReport } from "../validate";

/** W3C DTCG JSON: light/dark color groups, dimensions, shadows, durations, cubic-beziers. */
export function toDtcg(set: TokenSet): string {
  const d = set.tokens;
  const colors = (mode: "light" | "dark") =>
    Object.fromEntries(Object.entries(d.color).map(([k, t]) => [k, { $type: "color", $value: modeValue(d, t.value, mode), ...(t.description ? { $description: t.description } : {}) }]));
  const out = {
    $description: set.description,
    color: { light: colors("light"), dark: colors("dark") },
    radius: Object.fromEntries(Object.entries(d.radius).map(([k, t]) => [k, { $type: "dimension", $value: `${t.value}px` }])),
    shadow: { light: Object.fromEntries(Object.entries(d.shadow).map(([k, t]) => [k, { $type: "shadow", $value: t.value.light }])), dark: Object.fromEntries(Object.entries(d.shadow).map(([k, t]) => [k, { $type: "shadow", $value: t.value.dark }])) },
    space: Object.fromEntries(Object.entries(d.space).map(([k, t]) => [k, { $type: "dimension", $value: `${t.value}px` }])),
    font: Object.fromEntries(Object.entries(d.type.family).map(([k, t]) => [k, { $type: "fontFamily", $value: t.value }])),
    text: Object.fromEntries(Object.entries(d.type.size).map(([k, t]) => [k, { $type: "dimension", $value: `${t.value.size}px` }])),
    duration: Object.fromEntries(Object.entries(d.motion.duration).map(([k, t]) => [k, { $type: "duration", $value: `${t.value}ms` }])),
    ease: Object.fromEntries(Object.entries(d.motion.ease).map(([k, t]) => [k, { $type: "cubicBezier", $value: t.value }])),
  };
  return JSON.stringify(out, null, 2) + "\n";
}

/** Native design/tokens.json format (round-trips exactly). */
export const toNativeJson = (set: TokenSet): string => JSON.stringify({ $description: set.description, ...set.tokens }, null, 2) + "\n";

export const toCssVars = (set: TokenSet): string => renderCss(set.tokens);

/** Tailwind 4 @theme block plus .dark overrides. */
export function toTailwind4(set: TokenSet): string {
  const d = set.tokens;
  const lines = ["@theme {"];
  for (const [k, t] of Object.entries(d.color)) lines.push(`  --color-${k}: ${modeValue(d, t.value, "light")};`);
  for (const [k, t] of Object.entries(d.radius)) lines.push(`  --radius-${k}: ${t.value}px;`);
  for (const [k, t] of Object.entries(d.shadow)) lines.push(`  --shadow-${k}: ${t.value.light};`);
  for (const [k, t] of Object.entries(d.type.family)) lines.push(`  --font-${k}: ${t.value};`);
  for (const [k, t] of Object.entries(d.type.size)) lines.push(`  --text-${k}: ${t.value.size}px;`, `  --text-${k}--line-height: ${t.value.lineHeight}px;`);
  for (const [k, t] of Object.entries(d.motion.ease)) lines.push(`  --ease-${k}: cubic-bezier(${t.value.join(", ")});`);
  lines.push("}", "", ".dark {");
  for (const [k, t] of Object.entries(d.color)) lines.push(`  --color-${k}: ${modeValue(d, t.value, "dark")};`);
  for (const [k, t] of Object.entries(d.shadow)) lines.push(`  --shadow-${k}: ${t.value.dark};`);
  lines.push("}");
  return lines.join("\n") + "\n";
}

const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "set";

export function toZip(sets: TokenSet[]): Uint8Array {
  const files: Record<string, Uint8Array> = {};
  const used = new Set<string>();
  for (const s of sets) {
    let dir = slug(s.name);
    while (used.has(dir)) dir += "-2";
    used.add(dir);
    files[`${dir}/tokens.json`] = strToU8(toNativeJson(s));
    files[`${dir}/tokens.dtcg.json`] = strToU8(toDtcg(s));
    files[`${dir}/tokens.css`] = strToU8(toCssVars(s));
    files[`${dir}/theme.css`] = strToU8(toTailwind4(s));
  }
  return zipSync(files);
}

/** Compact markdown summary for pasting into other AI tools. */
export function toPrompt(set: TokenSet): string {
  const d: TokenDoc = set.tokens;
  const c = (k: string) => `${modeValue(d, d.color[k]?.value, "light")} / ${modeValue(d, d.color[k]?.value, "dark")}`;
  const aa = contrastReport(d).filter((r) => !r.pass);
  return [
    `# Design tokens: ${set.name}`,
    set.description,
    "",
    "Use only these values. One accent. No gradients, no extra fonts, no emoji icons.",
    "",
    `- Colors (light / dark): canvas ${c("canvas")}, surface ${c("surface")}, ink ${c("ink")}, ink-2 ${c("ink-2")}, line ${c("line")}, accent ${c("accent")}, accent-ink ${c("accent-ink")}, red ${c("red")}, green ${c("green")}`,
    `- Radius: ${Object.entries(d.radius).map(([k, t]) => `${k} ${t.value}px`).join(", ")}`,
    `- Type: ${d.type.family.sans?.value}; mono ${d.type.family.mono?.value}; sizes ${Object.entries(d.type.size).map(([k, t]) => `${k} ${t.value.size}`).join(", ")}; weights 400/500/600`,
    `- Spacing: 4px scale (${Object.values(d.space).map((t) => t.value).join(", ")})`,
    `- Shadows: ${Object.entries(d.shadow).map(([k, t]) => `${k} \`${t.value.light}\``).join("; ")}`,
    `- Motion: ${Object.entries(d.motion.duration).map(([k, t]) => `${k} ${t.value}ms`).join(", ")}; ease cubic-bezier(${d.motion.ease["out-expo"]?.value.join(", ")}); springs ${Object.entries(d.motion.spring).map(([k, t]) => `${k} ${t.value.stiffness}/${t.value.damping}`).join(", ")}`,
    aa.length ? `- Contrast notes: ${aa.map((r) => `${r.pair} (${r.mode}) ${r.ratio}:1`).join(", ")}` : "- All key text pairs pass WCAG AA.",
  ].join("\n");
}
