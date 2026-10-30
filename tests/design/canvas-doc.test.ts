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

  it("builder preview is hidden on the published site and shown on the editor preview", () => {
    localStorage.removeItem("promptly:builder-preview");
    expect(canSeeBuilder("nordic-file-nest.lovable.app")).toBe(false);
    expect(canSeeBuilder("id-preview--abc.lovable.app")).toBe(true);
    localStorage.setItem("promptly:builder-preview", "1");
    expect(canSeeBuilder("nordic-file-nest.lovable.app")).toBe(true);
    localStorage.removeItem("promptly:builder-preview");
  });
});
