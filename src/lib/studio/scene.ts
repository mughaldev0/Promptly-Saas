/**
 * Handoff contract for the planned design canvas: a scene graph whose colors,
 * radii, type and spacing reference design tokens, never raw values.
 */
import { z } from "zod";

/** A reference to a token path, e.g. { token: "color.accent" }. */
export const tokenRefSchema = z.object({
  token: z.string().regex(/^(color|radius|space|type\.size|type\.family|type\.weight|shadow)\.[\w-]+$/, "Must be a token path like color.accent"),
});
export type TokenRef = z.infer<typeof tokenRefSchema>;

/** Alpha steps the agent may use on a color ref (humans get 0.05 steps). */
export const AGENT_ALPHA_STEPS = [0.04, 0.08, 0.12, 0.16, 0.24, 0.4, 0.6, 0.8] as const;

/** Color token reference with optional alpha. */
export const colorRefSchema = z.object({
  token: z.string().regex(/^color\.[\w-]+$/, "Must be a color token path like color.accent"),
  alpha: z.number().min(0).max(1).optional(),
});
export type ColorRef = z.infer<typeof colorRefSchema>;

/** Human-only raw color; flagged off-system by validation. */
export const rawColorSchema = z.object({ raw: z.string().min(1) });
export type RawColor = z.infer<typeof rawColorSchema>;

export const gradientStopSchema = z.object({
  color: z.union([colorRefSchema, rawColorSchema]),
  at: z.number().min(0).max(100),
});
export type GradientStop = z.infer<typeof gradientStopSchema>;

export const gradientDefSchema = z.object({
  kind: z.enum(["linear", "radial", "conic"]),
  angle: z.number().optional(),
  center: z.object({ x: z.number(), y: z.number() }).optional(),
  shape: z.enum(["ellipse", "circle"]).optional(),
  stops: z.array(gradientStopSchema).min(2).max(5),
  interpolation: z.enum(["oklch", "srgb"]).default("oklch"),
});
export type GradientDef = z.infer<typeof gradientDefSchema>;

/** Gradient token reference (agent-allowed) or human-only raw gradient (off-system). */
export const gradientRefSchema = z.union([z.object({ gradient: z.string().min(1) }), z.object({ rawGradient: gradientDefSchema })]);
export type GradientRef = z.infer<typeof gradientRefSchema>;

/** fill on frame/rect/ellipse: token color, raw color, gradient, or none (null maps to "none"). */
export const fillSchema = z
  .union([colorRefSchema, rawColorSchema, gradientRefSchema, z.literal("none"), z.null()])
  .transform((v): Fill => v ?? "none");
export type Fill = ColorRef | RawColor | GradientRef | "none";

/** "none" is the only allowed non-token stroke; fills may also be raw or gradient. */
const paint = z.union([tokenRefSchema, z.literal("none")]);

export const nodeTypes = ["frame", "rect", "ellipse", "text", "image", "group", "component", "widget"] as const;

/** Widget payload: rendered and validated through the Widget Registry (Phase 4). */
export const widgetSchema = z.object({
  widgetId: z.string().min(1),
  widgetVersion: z.number().int().positive(),
  props: z.record(z.unknown()).default({}),
  trigger: z.enum(["load", "hover", "inView", "click", "manual"]).default("manual"),
});
export type WidgetRef = z.infer<typeof widgetSchema>;

export interface SceneNode {
  id: string;
  type: (typeof nodeTypes)[number];
  name: string;
  x: number;
  y: number;
  w: number;
  h: number;
  rotation: number;
  fill: Fill;
  stroke: TokenRef | "none";
  /** Present only on type "widget"; widgets have no children. */
  widget?: WidgetRef;
  radius: TokenRef;
  /** Elevation from the shadow tokens; absent or "none" means flat. */
  shadow?: TokenRef | "none";
  text?: { value: string; fontToken: TokenRef; sizeToken: TokenRef };
  layout?: { mode: "none" | "row" | "col"; gap: TokenRef; padding: TokenRef; margin?: TokenRef; align: "start" | "center" | "end" | "stretch" };
  children: SceneNode[];
  constraints?: { horizontal: "left" | "right" | "center" | "stretch"; vertical: "top" | "bottom" | "center" | "stretch" };
}

export const sceneNodeSchema: z.ZodType<SceneNode> = z.lazy(() =>
  z.object({
    id: z.string().min(1),
    type: z.enum(nodeTypes),
    name: z.string(),
    x: z.number(),
    y: z.number(),
    w: z.number().nonnegative(),
    h: z.number().nonnegative(),
    rotation: z.number(),
    fill: fillSchema,
    stroke: paint,
    widget: widgetSchema.optional(),
    radius: tokenRefSchema,
    shadow: paint.optional(),
    text: z.object({ value: z.string().max(2000), fontToken: tokenRefSchema, sizeToken: tokenRefSchema }).optional(),
    layout: z.object({
      mode: z.enum(["none", "row", "col"]),
      gap: tokenRefSchema,
      padding: tokenRefSchema,
      margin: tokenRefSchema.optional(),
      align: z.enum(["start", "center", "end", "stretch"]),
    }).optional(),
    children: z.array(sceneNodeSchema),
    constraints: z.object({
      horizontal: z.enum(["left", "right", "center", "stretch"]),
      vertical: z.enum(["top", "bottom", "center", "stretch"]),
    }).optional(),
  }),
) as unknown as z.ZodType<SceneNode>;

export const frameSchema = sceneNodeSchema;
export type Frame = SceneNode;

export const sceneSchema = z.object({
  id: z.string().min(1),
  schemaVersion: z.literal(2).default(2),
  frames: z.array(frameSchema),
  tokensSetId: z.string().min(1),
});
export type Scene = z.infer<typeof sceneSchema>;

export function parseScene(input: unknown): Scene {
  return sceneSchema.parse(input);
}

/** Depth-first walk over every node in a scene. */
export function walk(nodes: SceneNode[], fn: (n: SceneNode, depth: number) => void, depth = 0) {
  for (const n of nodes) {
    fn(n, depth);
    walk(n.children, fn, depth + 1);
  }
}
