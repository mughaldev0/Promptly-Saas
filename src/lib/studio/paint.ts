/** Resolves canvas paint refs (v2 fill model) to CSS strings for rendering. */
import type { TokenDoc } from "@/lib/design/library/types";
import { colorOf } from "@/lib/design/library/validate";
import { gradientToCss, gradientVar } from "@/lib/design/token-core.js";
import type { Fill, GradientDef } from "./scene";

export const isRawColor = (f: Fill): f is { raw: string } => typeof f === "object" && "raw" in f;
export const isGradientFill = (f: Fill): f is { gradient: string } | { rawGradient: GradientDef } =>
  typeof f === "object" && ("gradient" in f || "rawGradient" in f);
export const isColorRef = (f: Fill): f is { token: string; alpha?: number } =>
  typeof f === "object" && "token" in f;

const withAlpha = (hex: string, alpha?: number): string =>
  alpha !== undefined && alpha < 1 && /^#[0-9a-f]{6}$/i.test(hex)
    ? hex + Math.round(alpha * 255).toString(16).padStart(2, "0")
    : hex;

/** CSS color for a fill used as a flat paint (text color, stroke). Null for gradients/none. */
export function paintColor(tokens: TokenDoc, fill: Fill, mode: "light" | "dark"): string | null {
  if (fill === "none") return null;
  if (isRawColor(fill)) return fill.raw;
  if (isColorRef(fill)) {
    const ref = fill as { token: string; alpha?: number };
    const hex = colorOf(tokens, ref.token.replace(/^color\./, ""), mode);
    return hex ? withAlpha(hex, ref.alpha) : null;
  }
  return null;
}

/** CSS background for a fill, including gradients. Null when no paint. */
export function paintBackground(tokens: TokenDoc, fill: Fill, mode: "light" | "dark"): string | null {
  const flat = paintColor(tokens, fill, mode);
  if (flat) return flat;
  if (fill === "none" || typeof fill !== "object") return null;
  if ("gradient" in fill) return `var(${gradientVar((fill as { gradient: string }).gradient)})`;
  return gradientToCss(tokens, (fill as { rawGradient: GradientDef }).rawGradient, mode) || null;
}

/** Short human/agent-readable name for a fill. */
export function fillName(fill: Fill): string {
  if (fill === "none") return "none";
  if (isRawColor(fill)) return `raw ${fill.raw}`;
  if ("gradient" in fill) return `gradient ${fill.gradient}`;
  if ("rawGradient" in fill) return "raw gradient";
  const ref = fill as { token: string; alpha?: number };
  return ref.token.split(".").pop()! + (ref.alpha !== undefined ? ` @${ref.alpha}` : "");
}
