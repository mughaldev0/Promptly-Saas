import { describe, expect, it } from "vitest";
import { z } from "zod";
import { defaultDoc } from "@/lib/design/library/builtins";
import {
  MAX_WIDGETS, commit, createHistory, migrateDocument, undo, addIgnore,
  type CanvasDoc,
} from "@/lib/studio/canvas-doc";
import { fillSchema, sceneSchema } from "@/lib/studio/scene";
import { validateDocument } from "@/lib/studio/validate";
import { stylePresets } from "@/lib/studio/presets";
import { registerWidget, validateWidgetNode } from "@/lib/canvas/widgets/registry";
import { gradientToCss, gradientVar } from "@/lib/design/token-core.js";

const empty = (): CanvasDoc => ({ name: "t", revision: 0, frames: [] });
const hist = () => createHistory(empty());

describe("migration v1 → v2", () => {
  it("adds schemaVersion and meta.ignores without losing frames", () => {
    const v1: CanvasDoc = {
      name: "old", revision: 3,
      frames: [{ id: "a", type: "rect", name: "R", x: 1, y: 2, w: 10, h: 10, rotation: 0, fill: "none", stroke: "none", radius: { token: "radius.card" }, children: [] }],
    };
    const v2 = migrateDocument(v1);
    expect(v2.schemaVersion).toBe(2);
    expect(v2.meta?.ignores).toEqual([]);
    expect(v2.frames[0]).toMatchObject({ id: "a", name: "R", fill: "none" });
    expect(v2.revision).toBe(3);
  });

  it("maps null fills to none and keeps token fills", () => {
    const doc = migrateDocument({
      name: "t", revision: 0,
      frames: [{ id: "a", type: "rect", name: "R", x: 0, y: 0, w: 1, h: 1, rotation: 0, fill: null, stroke: "none", radius: { token: "radius.card" }, children: [] }],
    } as unknown as CanvasDoc);
    expect(doc.frames[0].fill).toBe("none");
  });

  it("commit migrates the working document", () => {
    const { history, result } = commit(hist(), defaultDoc(), "x", [{ op: "create_tree", node: { type: "rect", name: "R" } }]);
    expect(result.ok).toBe(true);
    expect(history.doc.schemaVersion).toBe(2);
    expect(history.doc.meta?.ignores).toEqual([]);
  });

  it("addIgnore records dismissed suggestions once", () => {
    const d = addIgnore(addIgnore(empty(), "spacing-off-rhythm", "a"), "spacing-off-rhythm", "a");
    expect(d.meta?.ignores).toEqual([{ rule: "spacing-off-rhythm", nodeId: "a" }]);
  });

  it("sceneSchema accepts v2 scenes and rejects bad fills", () => {
    const good = sceneSchema.safeParse({ id: "s", frames: [], tokensSetId: "current" });
    expect(good.success).toBe(true);
    expect(fillSchema.safeParse(null).success).toBe(true);
    expect(fillSchema.safeParse({ token: "color.accent", alpha: 0.4 }).success).toBe(true);
    expect(fillSchema.safeParse({ gradient: "soft-surface" }).success).toBe(true);
    expect(fillSchema.safeParse("purple").success).toBe(false);
  });
});

describe("fills: alpha, raw, gradient", () => {
  it("stores alpha on a color ref and snaps off-step alphas", () => {
    const { history, result } = commit(hist(), defaultDoc(), "x", [
      { op: "create_tree", node: { type: "rect", name: "R", fill: { token: "color.accent", alpha: 0.13 } } },
    ]);
    expect(result.ok).toBe(true);
    expect(history.doc.frames[0].fill).toEqual({ token: "color.accent", alpha: 0.15 });
    expect(result.snapped.some((s) => s.includes("alpha"))).toBe(true);
  });

  it("keeps raw colors flagged off-system; bare hex strings still snap", () => {
    const raw = commit(hist(), defaultDoc(), "x", [{ op: "create_tree", node: { type: "rect", name: "R", fill: { raw: "#ff0066" } } }]);
    expect(raw.history.doc.frames[0].fill).toEqual({ raw: "#ff0066" });
    expect(raw.result.warnings.some((w) => w.includes("off-system"))).toBe(true);
    const snapped = commit(hist(), defaultDoc(), "x", [{ op: "create_tree", node: { type: "rect", name: "R", fill: "#ff0066" } }]);
    expect(snapped.history.doc.frames[0].fill).toHaveProperty("token");
  });

  it("accepts gradient tokens, rejects unknown ones", () => {
    const ok = commit(hist(), defaultDoc(), "x", [{ op: "create_tree", node: { type: "rect", name: "R", fill: { gradient: "soft-surface" } } }]);
    expect(ok.result.ok).toBe(true);
    expect(ok.history.doc.frames[0].fill).toEqual({ gradient: "soft-surface" });
    const bad = commit(hist(), defaultDoc(), "x", [{ op: "create_tree", node: { type: "rect", name: "R", fill: { gradient: "nope" } } }]);
    expect(bad.result.error?.code).toBe("TOKEN_UNKNOWN");
  });

  it("accepts raw gradients flagged off-system", () => {
    const def = { kind: "linear" as const, angle: 90, stops: [{ color: { raw: "#ffffff" }, at: 0 }, { color: { raw: "#000000" }, at: 100 }], interpolation: "oklch" as const };
    const r = commit(hist(), defaultDoc(), "x", [{ op: "create_tree", node: { type: "rect", name: "R", fill: { rawGradient: def } } }]);
    expect(r.result.ok).toBe(true);
    expect(r.result.warnings.some((w) => w.includes("off-system"))).toBe(true);
  });
});

describe("widget nodes", () => {
  it("rejects widget nodes without a payload and validates unknown ids", () => {
    const missing = commit(hist(), defaultDoc(), "x", [{ op: "create_tree", node: { type: "widget", name: "W" } }]);
    expect(missing.result.error?.code).toBe("WIDGET_UNKNOWN");
    const { history } = commit(hist(), defaultDoc(), "x", [
      { op: "create_tree", node: { type: "widget", name: "W", widget: { widgetId: "nope", widgetVersion: 1, props: {}, trigger: "manual" } } },
    ]);
    const v = validateDocument(history.doc, defaultDoc());
    expect(v.ok).toBe(false);
    expect(v.issues.some((i) => i.code === "WIDGET_UNKNOWN")).toBe(true);
  });

  it("validates props against the registry schema and runs migrate on version mismatch", () => {
    registerWidget({
      id: "test.loader", name: "Loader", category: "test", tags: [], version: 2, mode: "widget",
      defaultSize: { w: 40, h: 40 }, propsSchema: z.object({ speed: z.number() }).passthrough() as unknown as z.ZodType<Record<string, unknown>>,
      defaults: { speed: 1 }, migrate: (p) => ({ ...p, speed: 2 }),
    });
    expect(validateWidgetNode({ widgetId: "test.loader", widgetVersion: 2, props: { speed: 3 }, trigger: "load" })).toMatchObject({ ok: true, props: { speed: 3 } });
    const migrated = validateWidgetNode({ widgetId: "test.loader", widgetVersion: 1, props: {}, trigger: "load" });
    expect(migrated).toMatchObject({ ok: true, props: { speed: 2 } });
    expect(validateWidgetNode({ widgetId: "ghost", widgetVersion: 1, props: {}, trigger: "load" }).error?.code).toBe("WIDGET_UNKNOWN");
    expect(validateWidgetNode({ widgetId: "test.loader", widgetVersion: 2, props: { speed: "fast" }, trigger: "load" }).error?.code).toBe("WIDGET_PROPS");
  });

  it("caps widgets per document", () => {
    registerWidget({ id: "test.dot", name: "Dot", category: "test", tags: [], version: 1, mode: "widget", defaultSize: { w: 8, h: 8 }, propsSchema: z.record(z.unknown()), defaults: {} });
    let h = hist();
    const mk = (i: number) => ({ op: "create_tree" as const, node: { type: "widget" as const, name: `w${i}`, widget: { widgetId: "test.dot", widgetVersion: 1, props: {}, trigger: "manual" as const } } });
    for (let i = 0; i < MAX_WIDGETS; i++) h = commit(h, defaultDoc(), `w${i}`, [mk(i)]).history;
    const over = commit(h, defaultDoc(), "one more", [mk(MAX_WIDGETS)]);
    expect(over.result.error?.code).toBe("LIMIT");
  });
});

describe("macro commands", () => {
  const setup = () => {
    let h = hist();
    h = commit(h, defaultDoc(), "a", [{ op: "create_tree", node: { type: "rect", name: "A", x: 3, y: 5, gap: "2", padding: "6" } }]).history;
    h = commit(h, defaultDoc(), "b", [{ op: "create_tree", node: { type: "rect", name: "B", x: 30, y: 50, radius: "chip" } }]).history;
    return h;
  };

  it("apply_preset is one undo step and unknown presets fail", () => {
    const h = setup();
    const [a, b] = h.doc.frames.map((f) => f.id);
    const before = h.past.length;
    const r = commit(h, defaultDoc(), "palette", [{ op: "apply_preset", ids: [a, b], presetId: "accent-tint" }]);
    expect(r.result.ok).toBe(true);
    expect(r.history.past.length).toBe(before + 1);
    expect(r.history.doc.frames[0].fill).toEqual({ token: "color.accent", alpha: 0.12 });
    expect(r.history.doc.frames[1].fill).toEqual({ token: "color.accent", alpha: 0.12 });
    const undone = undo(r.history);
    expect(undone.doc.frames[0].fill).toBe("none");
    const bad = commit(h, defaultDoc(), "x", [{ op: "apply_preset", ids: [a], presetId: "nope" }]);
    expect(bad.result.error?.code).toBe("PRESET_UNKNOWN");
  });

  it("tidy rhythm snaps to the grid and density maps to tokens, one undo step", () => {
    const h = setup();
    const [a, b] = h.doc.frames.map((f) => f.id);
    const before = h.past.length;
    const r = commit(h, defaultDoc(), "tidy", [{ op: "tidy", ids: [a, b], mode: "rhythm" }]);
    expect(r.history.doc.frames[0]).toMatchObject({ x: 0, y: 8 });
    expect(r.history.past.length).toBe(before + 1);
    const d = commit(h, defaultDoc(), "dense", [{ op: "tidy", ids: [a], mode: "density", density: "compact" }]);
    expect(d.history.doc.frames[0].layout).toMatchObject({ gap: { token: "space.1" }, padding: { token: "space.3" } });
    const m = commit(h, defaultDoc(), "match", [{ op: "tidy", ids: [a, b], mode: "match-siblings" }]);
    expect(m.history.doc.frames[1].radius).toEqual({ token: "radius.control" });
  });

  it("presets derive from the token set (no hard-coded hex)", () => {
    for (const p of stylePresets(defaultDoc())) {
      const s = JSON.stringify(p);
      expect(s).not.toMatch(/#[0-9a-f]{3,8}/i);
    }
    expect(stylePresets(defaultDoc()).map((p) => p.id)).toContain("accent-tint");
  });
});

describe("gradient tokens", () => {
  it("resolve color aliases to CSS", () => {
    const doc = defaultDoc();
    const def = doc.gradient!["soft-surface"].value.light;
    const css = gradientToCss(doc, def, "light");
    expect(css).toContain("linear-gradient(180deg in oklch");
    expect(css).toContain("0%");
    expect(gradientVar("soft-surface")).toBe("--st-gradient-soft-surface");
  });
});

describe("validateDocument", () => {
  it("flags bad alpha steps and unknown colors, warns on raw fills", () => {
    const doc = migrateDocument({
      name: "t", revision: 0,
      frames: [
        { id: "a", type: "rect", name: "A", x: 0, y: 0, w: 1, h: 1, rotation: 0, fill: { token: "color.accent", alpha: 0.13 }, stroke: "none", radius: { token: "radius.card" }, children: [] },
        { id: "b", type: "rect", name: "B", x: 0, y: 0, w: 1, h: 1, rotation: 0, fill: { raw: "#123456" }, stroke: "none", radius: { token: "radius.card" }, children: [] },
        { id: "c", type: "rect", name: "C", x: 0, y: 0, w: 1, h: 1, rotation: 0, fill: { gradient: "ghost" }, stroke: "none", radius: { token: "radius.card" }, children: [] },
      ],
    } as CanvasDoc);
    const v = validateDocument(doc, defaultDoc());
    expect(v.issues.some((i) => i.code === "ALPHA_STEP" && i.nodeId === "a")).toBe(true);
    expect(v.issues.some((i) => i.code === "OFF_SYSTEM" && i.nodeId === "b" && i.severity === "warning")).toBe(true);
    expect(v.issues.some((i) => i.code === "TOKEN_UNKNOWN" && i.nodeId === "c")).toBe(true);
    expect(v.ok).toBe(false);
  });
});
