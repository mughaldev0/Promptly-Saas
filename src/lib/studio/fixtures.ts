/** Tiny dev-only fixture scene used by tests and future canvas development. */
import type { Scene, SceneNode } from "./scene";

const base = (id: string, type: SceneNode["type"], name: string, extra: Partial<SceneNode> = {}): SceneNode => ({
  id, type, name, x: 0, y: 0, w: 320, h: 40, rotation: 0,
  fill: "none", stroke: "none", radius: { token: "radius.control" }, children: [], ...extra,
});

export const fixtureScene: Scene = {
  id: "scene_fixture",
  tokensSetId: "builtin-current",
  frames: [
    base("f1", "frame", "Pricing card", {
      w: 360, h: 280, fill: { token: "color.surface" }, stroke: { token: "color.line" }, radius: { token: "radius.card" },
      layout: { mode: "col", gap: { token: "space.3" }, padding: { token: "space.6" }, align: "start" },
      children: [
        base("t1", "text", "Plan name", { fill: { token: "color.ink" }, text: { value: "Pro", fontToken: { token: "type.family.sans" }, sizeToken: { token: "type.size.h3" } } }),
        base("t2", "text", "Description", { fill: { token: "color.ink-2" }, text: { value: "Unlimited chains and exports.", fontToken: { token: "type.family.sans" }, sizeToken: { token: "type.size.body" } } }),
        base("g1", "group", "Actions", {
          layout: { mode: "row", gap: { token: "space.2" }, padding: { token: "space.0" }, align: "center" },
          children: [
            base("b1", "component", "Primary button", { w: 120, fill: { token: "color.accent" }, radius: { token: "radius.control" } }),
            base("e1", "ellipse", "Status dot", { w: 8, h: 8, fill: { token: "color.green" } }),
          ],
        }),
      ],
    }),
  ],
};
