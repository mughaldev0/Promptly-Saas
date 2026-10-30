// design-check-ignore-file — the generator necessarily produces raw color values.
/**
 * Pure token-set generation: Quick create, Describe it and Remix all build on
 * generateTokenSet(). Output is always a complete TokenDoc (every key, light
 * and dark), contrast-checked and auto-fixed to WCAG AA.
 */
import type { TokenDoc } from "./types";
import { defaultDoc } from "./builtins";
import { oklchToRgb, parseColor, rgbToOklch, toHex, normalizeColor } from "./color";
import { autoFixAll } from "./validate";

export type Vibe = "quiet-mono" | "warm-editorial" | "bold-tech" | "soft-pastel" | "high-contrast" | "midnight" | "playful" | "corporate";
export type RadiusChoice = "sharp" | "soft" | "round";
export type Density = "compact" | "comfortable";
export interface GenerateOptions { vibe: Vibe; accent: string; radius: RadiusChoice; density: Density }

interface VibeSpec {
  label: string;
  hint: string;
  hue: number;
  chroma: number;
  /** Darker page backgrounds in light mode (midnight leans dark). */
  bgShift: number;
  /** Extra ink strength (high contrast). */
  inkBoost: number;
  motion: number;
  accent: string;
  words: string[];
}

export const VIBES: Record<Vibe, VibeSpec> = {
  "quiet-mono": { label: "Quiet mono", hint: "Greyscale, calm, content first.", hue: 260, chroma: 0, bgShift: 0, inkBoost: 0, motion: 1, accent: "#1c1c1e", words: ["mono", "monochrome", "minimal", "quiet", "grey", "gray", "calm", "clean"] },
  "warm-editorial": { label: "Warm editorial", hint: "Paper tones for reading.", hue: 70, chroma: 0.012, bgShift: 0, inkBoost: 0, motion: 1.25, accent: "#b4532a", words: ["warm", "editorial", "paper", "magazine", "reading", "serif", "cozy", "earthy"] },
  "bold-tech": { label: "Bold tech", hint: "Crisp and fast, strong accent.", hue: 250, chroma: 0.01, bgShift: 0, inkBoost: 0.04, motion: 0.85, accent: "#2563eb", words: ["bold", "tech", "developer", "dev", "startup", "modern", "sharp", "fast"] },
  "soft-pastel": { label: "Soft pastel", hint: "Gentle tints, friendly.", hue: 320, chroma: 0.015, bgShift: 0, inkBoost: 0, motion: 1.15, accent: "#c0508a", words: ["soft", "pastel", "gentle", "friendly", "light", "dreamy", "cute"] },
  "high-contrast": { label: "High contrast", hint: "Maximum legibility.", hue: 260, chroma: 0, bgShift: 0, inkBoost: 0.1, motion: 0.9, accent: "#0047ab", words: ["contrast", "accessible", "accessibility", "legible", "strong", "readable"] },
  midnight: { label: "Midnight", hint: "Deep blue-black, night shift.", hue: 265, chroma: 0.025, bgShift: 0.03, inkBoost: 0, motion: 1, accent: "#6d5bd0", words: ["midnight", "night", "dark", "deep", "navy", "moody", "space"] },
  playful: { label: "Playful", hint: "Bright, bouncy, rounded.", hue: 40, chroma: 0.01, bgShift: 0, inkBoost: 0, motion: 1.1, accent: "#e0457b", words: ["playful", "fun", "bright", "kids", "colorful", "colourful", "happy", "bouncy"] },
  corporate: { label: "Corporate", hint: "Neutral, trustworthy, steady.", hue: 240, chroma: 0.008, bgShift: 0, inkBoost: 0.02, motion: 1, accent: "#1f5fa8", words: ["corporate", "business", "enterprise", "finance", "bank", "professional", "trust", "serious"] },
};
export const VIBE_IDS = Object.keys(VIBES) as Vibe[];

export const ACCENT_SWATCHES = ["#0285ff", "#2563eb", "#6d5bd0", "#9333ea", "#c0508a", "#e0457b", "#d9480f", "#b4532a", "#15803d", "#0f766e"];

export const RADIUS_PRESETS: Record<RadiusChoice, { chip: number; control: number; card: number; window: number }> = {
  sharp: { chip: 2, control: 4, card: 6, window: 8 },
  soft: { chip: 6, control: 8, card: 10, window: 14 },
  // Containers cap at 16px (Kill-AI-Slop rule); "round" stays within it.
  round: { chip: 8, control: 10, card: 14, window: 16 },
};

const ok = (l: number, c: number, h: number) => { const [r, g, b] = oklchToRgb(l, c, h); return toHex({ r, g, b, a: 1 }); };
const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n));

/** Accent hue/chroma from any CSS color, falling back to the vibe default. */
function accentOklch(accent: string, fallback: string) {
  const c = parseColor(normalizeColor(accent) ?? fallback) ?? parseColor(fallback)!;
  return rgbToOklch(c);
}

export function generateTokenSet({ vibe, accent, radius, density }: GenerateOptions): TokenDoc {
  const v = VIBES[vibe] ?? VIBES["quiet-mono"];
  const doc = defaultDoc();
  const { hue: H, chroma: C, bgShift: s, inkBoost: k } = v;
  const set = (name: string, light: string, dark: string) => { doc.color[name] = { ...doc.color[name], value: { light, dark } }; };

  set("page", ok(0.975 - s, C, H), ok(0.16 - s, C, H));
  set("canvas", ok(0.958 - s, C, H), ok(0.18 - s, C, H));
  set("surface", ok(0.998 - s / 2, C / 2, H), ok(0.22 - s, C, H));
  set("inset", ok(0.97 - s, C, H), ok(0.2 - s, C, H));
  set("hover", ok(0.955 - s, C, H), ok(0.27 - s, C, H));
  set("hover-2", ok(0.92 - s, C, H), ok(0.31 - s, C, H));
  set("ink", ok(0.21 - k, C, H), ok(0.96 + k / 4, C / 2, H));
  set("ink-2", ok(0.45 - k * 1.5, C, H), ok(0.76 + k, C, H));
  set("ink-3", ok(0.6 - k, C, H), ok(0.6 + k, C, H));
  set("line", ok(0.92 - s - k / 2, C, H), ok(0.29 + k / 2, C, H));
  set("line-strong", ok(0.87 - s - k, C, H), ok(0.35 + k, C, H));
  set("field", ok(0.955 - s, C, H), ok(0.25 - s, C, H));

  const a = accentOklch(accent, v.accent);
  const ac = clamp(a.c, 0, 0.25);
  const lightAccent = ok(clamp(a.l, 0.3, 0.62), ac, a.h);
  const darkAccent = ok(clamp(a.l, 0.5, 0.68), ac, a.h);
  set("accent", lightAccent, darkAccent);
  set("accent-ink", ok(0.45, ac, a.h), ok(0.8, ac * 0.8, a.h));
  set("focus-ring", `${lightAccent}66`, `${darkAccent}66`);

  for (const [key, val] of Object.entries(RADIUS_PRESETS[radius] ?? RADIUS_PRESETS.soft)) doc.radius[key].value = val;
  if (density === "compact") {
    for (const t of Object.values(doc.space)) if (t.value > 4) t.value = Math.max(4, Math.round((t.value * 0.75) / 4) * 4);
  }
  for (const t of Object.values(doc.motion.duration)) t.value = clamp(Math.round(t.value * v.motion), 40, 1200);

  doc.$description = `${v.label} with a custom accent, ${radius} corners and ${density} spacing.`;
  return autoFixAll(doc);
}

/** Small deterministic RNG so Remix is testable. */
export function seededRandom(seed: number): () => number {
  let x = seed >>> 0 || 1;
  return () => { x ^= x << 13; x ^= x >>> 17; x ^= x << 5; return ((x >>> 0) % 100000) / 100000; };
}

export type RemixLock = "color" | "radius";

/** Randomizes accent and radius within safe ranges; locked categories are kept. */
export function remixTokenSet(doc: TokenDoc, locks: RemixLock[] = [], rand: () => number = Math.random): TokenDoc {
  const d = JSON.parse(JSON.stringify(doc)) as TokenDoc;
  if (!locks.includes("color")) {
    const h = Math.round(rand() * 360), c = 0.12 + rand() * 0.08;
    const light = ok(0.5 + rand() * 0.08, c, h), dark = ok(0.6 + rand() * 0.06, c, h);
    d.color.accent = { ...d.color.accent, value: { light, dark } };
    d.color["accent-ink"] = { ...d.color["accent-ink"], value: { light: ok(0.45, c, h), dark: ok(0.8, c * 0.8, h) } };
    d.color["focus-ring"] = { ...d.color["focus-ring"], value: { light: `${light}66`, dark: `${dark}66` } };
  }
  if (!locks.includes("radius")) {
    const base = 2 + Math.round(rand() * 10);
    const r = { chip: base, control: base + 2, card: base + 4, window: base + 8 };
    for (const [k, val] of Object.entries(r)) d.radius[k].value = val;
  }
  return autoFixAll(d);
}

const COLOR_WORDS: Record<string, string> = {
  blue: "#2563eb", navy: "#1f3a8a", sky: "#0284c7", teal: "#0f766e", green: "#15803d", emerald: "#047857", lime: "#4d7c0f",
  yellow: "#a16207", gold: "#a16207", orange: "#d9480f", red: "#c62828", crimson: "#b91c1c", pink: "#e0457b", rose: "#e11d48",
  purple: "#9333ea", violet: "#6d5bd0", indigo: "#4f46e5", terracotta: "#b4532a", brown: "#8b5a2b", black: "#1c1c1e", graphite: "#3f3f46",
};

/** Turns a plain-words description into generator options (keyword match, no model). */
export function describeToOptions(text: string): GenerateOptions & { matched: string[] } {
  const t = text.toLowerCase();
  const words = t.split(/[^a-z#0-9]+/).filter(Boolean);
  const matched: string[] = [];
  let vibe: Vibe = "quiet-mono", best = 0;
  for (const id of VIBE_IDS) {
    const score = VIBES[id].words.filter((w) => words.includes(w)).length;
    if (score > best) { best = score; vibe = id; }
  }
  if (best) matched.push(`vibe: ${VIBES[vibe].label}`);
  const hex = t.match(/#[0-9a-f]{3,8}\b/)?.[0];
  const colorWord = words.find((w) => COLOR_WORDS[w]);
  const accent = (hex && normalizeColor(hex)) || (colorWord ? COLOR_WORDS[colorWord] : VIBES[vibe].accent);
  if (hex || colorWord) matched.push(`accent: ${hex ?? colorWord}`);
  const radius: RadiusChoice = /\b(sharp|square|boxy|brutal)/.test(t) ? "sharp" : /\b(round|rounded|pill|bubbly|bouncy|playful)/.test(t) ? "round" : "soft";
  const density: Density = /\b(compact|dense|tight|data)/.test(t) ? "compact" : "comfortable";
  matched.push(`radius: ${radius}`, `density: ${density}`);
  return { vibe, accent, radius, density, matched };
}
