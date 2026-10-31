import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { designApplyTool, designGetTreeTool } from "@/lib/studio/design-tools";
import { getCanvasHistory, resetCanvas, subscribeCanvas } from "@/lib/studio/canvas-session";
import { sceneRegistry } from "@/lib/studio/import-ready";
import { setStudioEnabled } from "@/lib/studio/flags";
import { getTool, getTools } from "@/lib/agent/tools/registry";

const call = async (t: { invoke: (a: unknown) => Promise<unknown> }, args: unknown) =>
  JSON.parse(String(await t.invoke(args)));

beforeEach(() => { resetCanvas(); setStudioEnabled(true); });
afterEach(() => setStudioEnabled(false));

describe("canvas session", () => {
  it("notifies subscribers on commit", () => {
    let n = 0;
    const off = subscribeCanvas(() => n++);
    designApplyTool.invoke({ label: "t", ops: [{ op: "create_tree", node: { type: "rect", name: "R" } }] });
    return Promise.resolve().then(() => {
      expect(n).toBe(1);
      off();
    });
  });

  it("keeps one shared document across tool calls", async () => {
    await call(designApplyTool, { label: "a", ops: [{ op: "create_tree", node: { type: "rect", name: "A" } }] });
    await call(designApplyTool, { label: "b", ops: [{ op: "create_tree", node: { type: "ellipse", name: "B" } }] });
    expect(getCanvasHistory().doc.frames).toHaveLength(2);
    expect(getCanvasHistory().doc.revision).toBe(2);
  });
});

describe("design_get_tree", () => {
  it("returns revision, summary and tokens of the live canvas", async () => {
    await call(designApplyTool, { label: "a", ops: [{ op: "create_tree", node: { type: "text", name: "T", text: { value: "Hi", fontToken: { token: "type.family.sans" }, sizeToken: { token: "type.size.ui" } } } }] });
    const r = await call(designGetTreeTool, {});
    expect(r.ok).toBe(true);
    expect(r.sceneId).toBe("canvas");
    expect(r.revision).toBe(1);
    expect(r.summary).toContain('"Hi"');
    expect(r.tokensUsed).toContain("type.size.ui");
    expect(sceneRegistry.has("canvas")).toBe(true);
  });
});

describe("design_apply", () => {
  it("applies a batch and returns touched ids", async () => {
    const r = await call(designApplyTool, { label: "Add card", ops: [{ op: "create_tree", node: { type: "rect", name: "Card", fill: "surface" } }] });
    expect(r.ok).toBe(true);
    expect(r.revision).toBe(1);
    expect(r.touched).toHaveLength(1);
  });

  it("rejects a stale ifRevision with CONFLICT and changes nothing", async () => {
    await call(designApplyTool, { label: "a", ops: [{ op: "create_tree", node: { type: "rect", name: "A" } }] });
    const r = await call(designApplyTool, { label: "b", ifRevision: 0, ops: [{ op: "create_tree", node: { type: "rect", name: "B" } }] });
    expect(r.ok).toBe(false);
    expect(r.code).toBe("CONFLICT");
    expect(getCanvasHistory().doc.frames).toHaveLength(1);
  });

  it("rejects unknown tokens with TOKEN_UNKNOWN", async () => {
    const r = await call(designApplyTool, { label: "a", ops: [{ op: "create_tree", node: { type: "rect", name: "A", fill: "color.nope" } }] });
    expect(r.ok).toBe(false);
    expect(r.code).toBe("TOKEN_UNKNOWN");
  });

  it("snaps raw hex and px values to tokens", async () => {
    const r = await call(designApplyTool, { label: "a", ops: [{ op: "create_tree", node: { type: "rect", name: "A", fill: "#fefefe", gap: 13 } }] });
    expect(r.ok).toBe(true);
    expect(r.snapped.length).toBeGreaterThan(0);
  });
});

describe("registration", () => {
  it("exposes the design tools only while the canvas flag is on", () => {
    expect(getTool("design_get_tree")).toBeDefined();
    expect(getTool("design_apply")).toBeDefined();
    setStudioEnabled(false);
    expect(getTool("design_get_tree")).toBeUndefined();
    expect(getTools().map((t) => t.name)).not.toContain("design_apply");
  });
});
