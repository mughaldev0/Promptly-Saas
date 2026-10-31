/** Token Library data model. TokenDoc has the same shape as design/tokens.json. */

export type ModeValue = { light: string; dark: string };
export type ColorTokenDef = { value: ModeValue | string; description?: string };
/** Gradient token: stops reference color tokens ("{color.accent}") or raw hex; alpha 0..1 per stop. */
export type GradientStopDef = { color: string; at: number; alpha?: number };
export type GradientValueDef = {
  kind: "linear" | "radial" | "conic";
  angle?: number;
  stops: GradientStopDef[];
  interpolation?: "oklch" | "srgb";
};
export type GradientTokenDef = { value: { light: GradientValueDef; dark: GradientValueDef }; description?: string };
export type ShadowTokenDef = { value: ModeValue; description?: string };
export type NumberTokenDef = { value: number; description?: string };
export type TypeSizeDef = { value: { size: number; lineHeight: number; tracking: number }; description?: string };

export interface TokenDoc {
  $description?: string;
  color: Record<string, ColorTokenDef>;
  gradient?: Record<string, GradientTokenDef>;
  radius: Record<string, NumberTokenDef>;
  shadow: Record<string, ShadowTokenDef>;
  space: Record<string, NumberTokenDef>;
  type: {
    family: Record<string, { value: string; description?: string }>;
    size: Record<string, TypeSizeDef>;
    weight: Record<string, NumberTokenDef>;
  };
  motion: {
    duration: Record<string, NumberTokenDef>;
    ease: Record<string, { value: number[]; description?: string }>;
    spring: Record<string, { value: { stiffness: number; damping: number }; description?: string }>;
    blurReveal: { value: { blur: number; y: number; staggerMin: number; staggerMax: number }; description?: string };
  };
  z: Record<string, NumberTokenDef>;
  breakpoint: Record<string, NumberTokenDef>;
}

export type TokenSetSource =
  | "builtin" | "manual" | "import-dtcg" | "import-css" | "import-tailwind" | "import-figma" | "agent";

export interface TokenSet {
  id: string;
  name: string;
  description: string;
  tags: string[];
  mood?: string[];
  source: TokenSetSource;
  tokens: TokenDoc;
  favorite?: boolean;
  /** Manual order among favorites (lower first). */
  order?: number;
  createdAt: number;
  updatedAt: number;
  version: number;
}

export type Category = "color" | "gradient" | "type" | "radius" | "shadow" | "space" | "motion" | "z" | "meta";
