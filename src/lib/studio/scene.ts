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

/** "none" is the only allowed non-token paint. */
const paint = z.union([tokenRefSchema, z.literal("none")]);

export const nodeTypes = ["frame", "rect", "ellipse", "text", "image", "group", "component"] as const;

export interface SceneNode {
  id: string;
  type: (typeof nodeTypes)[number];
  name: string;
  x: number;
  y: number;
  w: number;
  h: number;
  rotation: number;
  fill: TokenRef | "none";
  stroke: TokenRef | "none";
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
    fill: paint,
    stroke: paint,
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
