// design-check-ignore-file — builtin sets are token definitions.
import { tokenDoc } from "@/lib/design/tokens";
import type { TokenDoc, TokenSet, ModeValue } from "./types";

export const DEFAULT_SET_ID = "builtin-current";

/** Deep, mutable copy of the generated default doc. */
export function defaultDoc(): TokenDoc {
  return JSON.parse(JSON.stringify(tokenDoc)) as TokenDoc;
}

function withColors(colors: Record<string, ModeValue>, patch: (d: TokenDoc) => void = () => {}): TokenDoc {
  const doc = defaultDoc();
  for (const [k, v] of Object.entries(colors)) doc.color[k] = { ...doc.color[k], value: v };
  patch(doc);
  return doc;
}

const T0 = Date.UTC(2026, 0, 1);

export const BUILTIN_SETS: TokenSet[] = [
  {
    id: DEFAULT_SET_ID,
    name: "Current (default)",
    description: "The live Promptly system: neutral greys, hairline borders, one blue accent. Read-only; duplicate it to make changes.",
    tags: ["default", "minimal", "saas"],
    mood: ["calm", "precise"],
    source: "builtin",
    tokens: defaultDoc(),
    createdAt: T0, updatedAt: T0, version: 1,
  },
  {
    id: "builtin-quiet-mono",
    name: "Quiet Mono",
    description: "Monochrome graphite with a near-black accent. No hue at all outside status colors, so content carries every screen.",
    tags: ["minimal", "monochrome", "dark-first", "saas"],
    mood: ["calm", "expensive"],
    source: "builtin",
    tokens: withColors(
      {
        page: { light: "#f7f7f7", dark: "#111112" },
        canvas: { light: "#efefef", dark: "#161617" },
        surface: { light: "#ffffff", dark: "#1d1d1f" },
        inset: { light: "#f5f5f5", dark: "#19191a" },
        hover: { light: "#f0f0f0", dark: "#252527" },
        "hover-2": { light: "#e4e4e4", dark: "#2e2e31" },
        ink: { light: "#18181a", dark: "#f4f4f5" },
        "ink-2": { light: "#55565b", dark: "#a9aab0" },
        "ink-3": { light: "#8e9096", dark: "#73747a" },
        line: { light: "#e9e9ea", dark: "#29292c" },
        "line-strong": { light: "#dcdcde", dark: "#36363a" },
        field: { light: "#f1f1f2", dark: "#232325" },
        accent: { light: "#1c1c1e", dark: "#4a4b50" },
        "accent-ink": { light: "#2a2a2d", dark: "#e4e4e7" },
        green: { light: "#1f7a46", dark: "#4cc27f" },
        orange: { light: "#b5560c", dark: "#f0a057" },
        red: { light: "#c6363b", dark: "#f07075" },
        overlay: { light: "#11111266", dark: "#000000a6" },
        "focus-ring": { light: "#1c1c1e59", dark: "#e4e4e759" },
      },
      (d) => {
        d.radius.chip.value = 4; d.radius.control.value = 6; d.radius.card.value = 8; d.radius.window.value = 12;
      },
    ),
    createdAt: T0, updatedAt: T0, version: 1,
  },
  {
    id: "builtin-warm-editorial",
    name: "Warm Editorial",
    description: "Paper-warm neutrals with a terracotta accent and slower, softer motion. Suits long-form reading and editorial tools.",
    tags: ["editorial", "warm", "reading"],
    mood: ["calm", "warm"],
    source: "builtin",
    tokens: withColors(
      {
        page: { light: "#faf7f2", dark: "#171513" },
        canvas: { light: "#f3eee6", dark: "#1c1a17" },
        surface: { light: "#fffdf9", dark: "#24211d" },
        inset: { light: "#f8f4ed", dark: "#201d1a" },
        hover: { light: "#f4efe7", dark: "#2c2823" },
        "hover-2": { light: "#e9e2d6", dark: "#35302a" },
        ink: { light: "#2a241d", dark: "#f3eee6" },
        "ink-2": { light: "#6a5f52", dark: "#b8ad9f" },
        "ink-3": { light: "#9c9183", dark: "#7a7065" },
        line: { light: "#ece5da", dark: "#322d27" },
        "line-strong": { light: "#e0d7c9", dark: "#3e3831" },
        field: { light: "#f4efe7", dark: "#2b2722" },
        accent: { light: "#a8431c", dark: "#9c3f1b" },
        "accent-ink": { light: "#9a3d19", dark: "#f2a988" },
        green: { light: "#3c7a3a", dark: "#7cc27a" },
        orange: { light: "#b35d12", dark: "#eba45f" },
        red: { light: "#b8382f", dark: "#ee7a70" },
        overlay: { light: "#2a241d66", dark: "#000000a6" },
        "focus-ring": { light: "#a8431c59", dark: "#f2a98859" },
      },
      (d) => {
        d.motion.duration.base.value = 380; d.motion.duration.panel.value = 560;
        d.motion.spring.soft.value = { stiffness: 380, damping: 34 };
      },
    ),
    createdAt: T0, updatedAt: T0, version: 1,
  },
];

export const isBuiltin = (id: string) => BUILTIN_SETS.some((s) => s.id === id);
