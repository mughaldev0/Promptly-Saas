import { describe, expect, it } from "vitest";
import { defaultDoc } from "@/lib/design/library/builtins";
import { commit, createHistory, undo, MAX_TREE, type NodeInput } from "@/lib/studio/canvas-doc";
import { canSeeBuilder } from "@/lib/studio/builder-access";
import { pricingScript } from "@/lib/studio/mock-design-agent";

const empty = () => createHistory({ name: "t", revision: 0, frames: [] });

describe("canvas document engine", () => {
  it("applies a batch atomically and one undo removes it", () => {
    const { history, result } = commit(empty(), defaultDoc(), "Agent: frame", pricingScript()[0].ops);
    expect(result.ok).toBe(true);
    expect(history.doc.frames).toHaveLength(1);
    expect(history.past[0].label).toBe("Agent: frame");
    expect(undo(history).doc.frames).toHaveLength(0);
  });

  it("snaps raw hex and px and reports it", () => {
    const { result } = commit(empty(), defaultDoc(), "x", [{ op: "create_tree", node: { type: "frame", name: "F", fill: "#fefefe", gap: 13 } }]);
    expect(result.ok).toBe(true);
    expect(result.snapped.some((s) => s.includes("#fefefe"))).toBe(true);
    expect(result.snapped.some((s) => s.includes("13px → space.3"))).toBe(true);
  });

  it("rejects unknown tokens with a hint and leaves the doc untouched", () => {
    const h = empty();
    const { history, result } = commit(h, defaultDoc(), "x", [{ op: "create_tree", node: { type: "frame", name: "F", fill: "color.nope" } }]);
    expect(result.error?.code).toBe("TOKEN_UNKNOWN");
    expect(history).toBe(h);
  });

  it("returns CONFLICT with changed ids on a stale revision", () => {
    const a = commit(empty(), defaultDoc(), "user", [{ op: "create_tree", node: { type: "frame", name: "U" } }]);
    const b = commit(a.history, defaultDoc(), "agent", [{ op: "create_tree", node: { type: "frame", name: "A" } }], 0);
    expect(b.result.error?.code).toBe("CONFLICT");
    expect(b.result.error?.changedIds).toEqual(a.result.touched);
  });

  it("caps create_tree size", () => {
    const node: NodeInput = { type: "frame", name: "Big", children: Array.from({ length: MAX_TREE }, (_, i) => ({ type: "rect" as const, name: `r${i}` })) };
    expect(commit(empty(), defaultDoc(), "x", [{ op: "create_tree", node }]).result.error?.code).toBe("LIMIT");
  });

  it("stores margin as a space token and snaps raw px margins", () => {
    const { history, result } = commit(empty(), defaultDoc(), "x", [{ op: "create_tree", node: { type: "frame", name: "F", margin: 13 } }]);
    expect(result.ok).toBe(true);
    expect(result.snapped.some((s) => s.includes("13px → space.3"))).toBe(true);
    expect(history.doc.frames[0].layout?.margin).toEqual({ token: "space.3" });
  });

  it("updates margin, layout mode and align on an existing node", () => {
    const a = commit(empty(), defaultDoc(), "x", [{ op: "create_tree", node: { type: "frame", name: "F", gap: "2" } }]);
    const id = a.result.touched[0];
    const b = commit(a.history, defaultDoc(), "y", [{ op: "update", id, set: { margin: "4", layout: { mode: "row", align: "center", gap: { token: "space.2" }, padding: { token: "space.0" } } } }]);
    expect(b.result.ok).toBe(true);
    expect(b.history.doc.frames[0].layout).toMatchObject({ mode: "row", align: "center", margin: { token: "space.4" } });
  });

  it("stores shadow as a shadow token and rejects unknown shadows", () => {
    const a = commit(empty(), defaultDoc(), "x", [{ op: "create_tree", node: { type: "rect", name: "Card", shadow: "card" } }]);
    expect(a.result.ok).toBe(true);
    expect(a.history.doc.frames[0].shadow).toEqual({ token: "shadow.card" });
    const bad = commit(empty(), defaultDoc(), "x", [{ op: "create_tree", node: { type: "rect", name: "R", shadow: "shadow.glow" } }]);
    expect(bad.result.error?.code).toBe("TOKEN_UNKNOWN");
  });

  it("updates shadow and rotation on an existing node", () => {
    const a = commit(empty(), defaultDoc(), "x", [{ op: "create_tree", node: { type: "rect", name: "R" } }]);
    const id = a.result.touched[0];
    const b = commit(a.history, defaultDoc(), "y", [{ op: "update", id, set: { shadow: "popover", rotation: 45 } }]);
    expect(b.result.ok).toBe(true);
    expect(b.history.doc.frames[0].shadow).toEqual({ token: "shadow.popover" });
    expect(b.history.doc.frames[0].rotation).toBe(45);
    const c = commit(b.history, defaultDoc(), "z", [{ op: "update", id, set: { shadow: "none" } }]);
    expect(c.history.doc.frames[0].shadow).toBe("none");
  });

  it("moves a node by updating x/y in one undoable batch", () => {
    const a = commit(empty(), defaultDoc(), "x", [{ op: "create_tree", node: { type: "rect", name: "R" } }]);
    const id = a.result.touched[0];
    const b = commit(a.history, defaultDoc(), "Move", [{ op: "update", id, set: { x: 40, y: 24 } }]);
    expect(b.history.doc.frames[0]).toMatchObject({ x: 40, y: 24 });
    expect(undo(b.history).doc.frames[0]).toMatchObject({ x: 0, y: 0 });
  });

  it("builder preview is hidden on the published site and shown on the editor preview", () => {
    localStorage.removeItem("promptly:builder-preview");
    expect(canSeeBuilder("nordic-file-nest.lovable.app")).toBe(false);
    expect(canSeeBuilder("id-preview--abc.lovable.app")).toBe(true);
    localStorage.setItem("promptly:builder-preview", "1");
    expect(canSeeBuilder("nordic-file-nest.lovable.app")).toBe(true);
    localStorage.removeItem("promptly:builder-preview");
  });
});
