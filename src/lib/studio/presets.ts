/**
 * Style presets ("Card palettes") derived from the ACTIVE token set — never
 * hard-coded hex. `apply_preset` and `tidy` are macro commands: they expand
 * into plain `update` ops, so one macro is one atomic batch = one undo step.
 */
import type { TokenDoc } from "@/lib/design/library/types";
import type { Command, NodeInput } from "./canvas-doc";
import type { SceneNode } from "./scene";

export interface StylePreset {
  id: string;
  name: string;
  description: string;
  fill: NodeInput["fill"];
  stroke: NodeInput["stroke"];
  radius: string;
  shadow: string;
  textColor: string;
  mutedTextColor: string;
}

const tinted = (token: string) => ({ token, alpha: 0.12 });

/** The eight card palettes, all referencing tokens of the given set. */
export function stylePresets(_tokens: TokenDoc): StylePreset[] {
  const base = { radius: "card", shadow: "card", textColor: "color.ink", mutedTextColor: "color.ink-2" };
  return [
    { id: "neutral", name: "Neutral", description: "Default surface card.", ...base, fill: "color.surface", stroke: "color.line" },
    { id: "inset", name: "Inset", description: "Recessed card on the page.", ...base, fill: "color.inset", stroke: "color.line" },
    { id: "outline", name: "Outline", description: "Border only, no fill.", ...base, fill: "none", stroke: "color.line-strong", shadow: "none" },
    { id: "inverted", name: "Inverted", description: "Ink fill with surface text.", ...base, fill: "color.ink", stroke: "none", textColor: "color.surface", mutedTextColor: "color.ink-3" },
    { id: "accent-tint", name: "Accent tint", description: "12% accent wash.", ...base, fill: tinted("color.accent"), stroke: "none", textColor: "color.accent-ink" },
    { id: "success-tint", name: "Success tint", description: "12% green wash.", ...base, fill: tinted("color.green"), stroke: "none", textColor: "color.green" },
    { id: "warning-tint", name: "Warning tint", description: "12% orange wash.", ...base, fill: tinted("color.orange"), stroke: "none", textColor: "color.orange" },
    { id: "danger-tint", name: "Danger tint", description: "12% red wash.", ...base, fill: tinted("color.red"), stroke: "none", textColor: "color.red" },
  ];
}

export class MacroError extends Error {
  constructor(public code: "PRESET_UNKNOWN" | "NOT_FOUND", message: string) {
    super(message);
  }
}

/** Expands apply_preset into one update op per id. */
export function expandApplyPreset(ids: string[], presetId: string, tokens: TokenDoc): Command[] {
  const preset = stylePresets(tokens).find((p) => p.id === presetId);
  if (!preset) throw new MacroError("PRESET_UNKNOWN", `Unknown preset "${presetId}". Use one of ${stylePresets(tokens).map((p) => p.id).join(", ")}.`);
  return ids.map((id) => ({
    op: "update" as const,
    id,
    set: { fill: preset.fill, stroke: preset.stroke, radius: preset.radius, shadow: preset.shadow },
  }));
}

export type TidyMode = "rhythm" | "match-siblings" | "density";
export type TidyDensity = "compact" | "comfortable" | "airy";

const DENSITY: Record<TidyDensity, { gap: string; padding: string }> = {
  compact: { gap: "space.1", padding: "space.3" },
  comfortable: { gap: "space.2", padding: "space.4" },
  airy: { gap: "space.4", padding: "space.6" },
};

const findNode = (nodes: SceneNode[], id: string): SceneNode | undefined => {
  for (const n of nodes) {
    if (n.id === id) return n;
    const r = findNode(n.children, id);
    if (r) return r;
  }
  return undefined;
};

/** Expands tidy into update ops based on the current document. */
export function expandTidy(ids: string[], mode: TidyMode, density: TidyDensity | undefined, frames: SceneNode[]): Command[] {
  const nodes = ids.map((id) => findNode(frames, id));
  if (nodes.some((n) => !n)) throw new MacroError("NOT_FOUND", `tidy: node "${ids[nodes.findIndex((n) => !n)]}" not found.`);
  const list = nodes as SceneNode[];
  if (mode === "rhythm") {
    return list.map((n) => ({
      op: "update" as const,
      id: n.id,
      set: {
        x: Math.round(n.x / 8) * 8,
        y: Math.round(n.y / 8) * 8,
        ...(n.layout ? { gap: "space.2", padding: "space.4" } : {}),
      },
    }));
  }
  if (mode === "density") {
    const d = DENSITY[density ?? "comfortable"];
    return list.map((n) => ({ op: "update" as const, id: n.id, set: { gap: d.gap, padding: d.padding } }));
  }
  // match-siblings: first node is the reference for gap, padding and radius.
  const ref = list[0];
  return list.slice(1).map((n) => ({
    op: "update" as const,
    id: n.id,
    set: {
      radius: ref.radius.token,
      ...(ref.layout ? { gap: ref.layout.gap.token, padding: ref.layout.padding.token } : {}),
    },
  }));
}
