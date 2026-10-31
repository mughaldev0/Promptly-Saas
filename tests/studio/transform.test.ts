import { describe, expect, it } from "vitest";
import { alignOps, marqueeHits, nudgeOps, resizeRect, rotationAt } from "@/lib/studio/transform";

const r = { x: 0, y: 0, w: 100, h: 50 };
describe("canvas transform", () => {
  it("resizes from the east handle", () => expect(resizeRect(r, "e", 20, 0)).toEqual({ x: 0, y: 0, w: 120, h: 50 }));
  it("resizes from the north-west handle moving the origin", () => expect(resizeRect(r, "nw", 10, 10)).toEqual({ x: 10, y: 10, w: 90, h: 40 }));
  it("keeps the aspect ratio with Shift", () => expect(resizeRect(r, "se", 100, 0, { keepRatio: true })).toEqual({ x: 0, y: 0, w: 200, h: 100 }));
  it("never shrinks below 8px", () => expect(resizeRect(r, "e", -500, 0).w).toBe(8));
  it("snaps rotation to 15 degrees", () => expect(rotationAt(0, 0, 10, 1, true)).toBe(90));
  it("marquee hits intersecting frames only", () => {
    const f = [{ id: "a", x: 0, y: 0, w: 10, h: 10 }, { id: "b", x: 100, y: 100, w: 10, h: 10 }] as never;
    expect(marqueeHits(f, { x: 5, y: 5, w: 20, h: 20 })).toEqual(["a"]);
  });
  it("aligns left to shared bounds", () => {
    const ops = alignOps([{ id: "a", x: 10, y: 0, w: 10, h: 10 }, { id: "b", x: 40, y: 0, w: 10, h: 10 }], "left");
    expect(ops.map((o) => (o as { set: { x: number } }).set.x)).toEqual([10, 10]);
  });
  it("distributes with equal gaps", () => {
    const ops = alignOps([{ id: "a", x: 0, y: 0, w: 10, h: 10 }, { id: "b", x: 15, y: 0, w: 10, h: 10 }, { id: "c", x: 90, y: 0, w: 10, h: 10 }], "hdistribute");
    expect(ops.map((o) => (o as { set: { x: number } }).set.x)).toEqual([0, 45, 90]);
  });
  it("nudges 1px, or a grid step with Shift", () => {
    expect(nudgeOps([{ id: "a", x: 0, y: 0, w: 1, h: 1 }], "ArrowRight", false)[0]).toMatchObject({ set: { x: 1 } });
    expect(nudgeOps([{ id: "a", x: 0, y: 0, w: 1, h: 1 }], "ArrowDown", true)[0]).toMatchObject({ set: { y: 8 } });
  });
});
