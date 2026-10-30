import { describe, expect, it } from "vitest";
import { DEFAULT_VIEW, GRID, MAX_ZOOM, MIN_ZOOM, clampZoom, normalizeRect, screenToWorld, snapValue, worldToScreen, zoomAtPoint, zoomTo } from "@/lib/studio/canvas-view";

describe("canvas view math", () => {
  it("clamps zoom to the min and max", () => {
    expect(clampZoom(0.01)).toBe(MIN_ZOOM);
    expect(clampZoom(99)).toBe(MAX_ZOOM);
    expect(clampZoom(1.5)).toBe(1.5);
  });

  it("keeps the world point under the cursor stationary while zooming", () => {
    const v = { zoom: 1, x: 24, y: 24 };
    const before = screenToWorld(v, 400, 300);
    const zoomed = zoomAtPoint(v, 400, 300, -120);
    const after = screenToWorld(zoomed, 400, 300);
    expect(zoomed.zoom).toBeGreaterThan(1);
    expect(after.x).toBeCloseTo(before.x, 6);
    expect(after.y).toBeCloseTo(before.y, 6);
  });

  it("zooms out on positive deltas and never jumps to the limit on a trackpad flick", () => {
    const v = { zoom: 1, x: 0, y: 0 };
    const out = zoomAtPoint(v, 100, 100, 120);
    expect(out.zoom).toBeLessThan(1);
    expect(out.zoom).toBeGreaterThan(0.8);
  });

  it("normalizes Firefox line deltas to pixels", () => {
    const v = { zoom: 1, x: 0, y: 0 };
    const lines = zoomAtPoint(v, 0, 0, -1, 1).zoom;
    const pixels = zoomAtPoint(v, 0, 0, -16, 0).zoom;
    expect(lines).toBeCloseTo(pixels, 6);
  });

  it("zoomTo anchors on the given screen point", () => {
    const v = { zoom: 1, x: 10, y: 10 };
    const next = zoomTo(v, 2, 200, 150);
    const p = screenToWorld(v, 200, 150);
    const q = screenToWorld(next, 200, 150);
    expect(next.zoom).toBe(2);
    expect(q.x).toBeCloseTo(p.x, 6);
    expect(q.y).toBeCloseTo(p.y, 6);
  });

  it("round-trips between screen and world coordinates", () => {
    const v = { zoom: 1.7, x: -40, y: 80 };
    const s = worldToScreen(v, 123, -45);
    const w = screenToWorld(v, s.x, s.y);
    expect(w.x).toBeCloseTo(123, 6);
    expect(w.y).toBeCloseTo(-45, 6);
  });

  it("snaps to the grid when on, to whole pixels when off", () => {
    expect(snapValue(13, true)).toBe(16);
    expect(snapValue(10, true)).toBe(8);
    expect(snapValue(13.4, false)).toBe(13);
    expect(GRID % 4).toBe(0); // grid stays on the 4px spacing scale
  });

  it("normalizes drag rects drawn in any direction", () => {
    expect(normalizeRect(50, 50, 10, 20)).toEqual({ x: 10, y: 20, w: 40, h: 30 });
    expect(normalizeRect(10, 20, 50, 50)).toEqual({ x: 10, y: 20, w: 40, h: 30 });
  });

  it("starts at 100% with a small offset", () => {
    expect(DEFAULT_VIEW).toEqual({ zoom: 1, x: 24, y: 24 });
  });
});
