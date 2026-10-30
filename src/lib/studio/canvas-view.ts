/**
 * Pure view math for the design canvas: infinite-canvas pan/zoom and grid
 * snapping. Kept DOM-free so it is unit-testable; the component owns the refs
 * and listeners.
 */

export const MIN_ZOOM = 0.1;
export const MAX_ZOOM = 4;
/** World-space grid step in px, matching the 8px spacing scale. */
export const GRID = 8;
/** Trackpad flick compounding guard: zoom scales with delta magnitude. */
const ZOOM_INTENSITY = 0.0015;

/** Screen-space offset of the world origin plus the zoom factor. */
export interface View { zoom: number; x: number; y: number }

export const DEFAULT_VIEW: View = { zoom: 1, x: 24, y: 24 };

export const clampZoom = (z: number) => Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, z));

/**
 * Zooms around the cursor so the world point under it stays put.
 * `deltaMode` normalizes Firefox line/page deltas to pixels.
 */
export function zoomAtPoint(v: View, px: number, py: number, deltaY: number, deltaMode = 0): View {
  const dy = deltaY * (deltaMode === 1 ? 16 : deltaMode === 2 ? 100 : 1);
  const next = clampZoom(v.zoom * Math.exp(-dy * ZOOM_INTENSITY));
  const k = next / v.zoom;
  return { zoom: next, x: px - (px - v.x) * k, y: py - (py - v.y) * k };
}

/** Zoom centered on an arbitrary screen point (used by the zoom buttons). */
export function zoomTo(v: View, zoom: number, px: number, py: number): View {
  const next = clampZoom(zoom);
  const k = next / v.zoom;
  return { zoom: next, x: px - (px - v.x) * k, y: py - (py - v.y) * k };
}

export const screenToWorld = (v: View, px: number, py: number) => ({ x: (px - v.x) / v.zoom, y: (py - v.y) / v.zoom });
export const worldToScreen = (v: View, wx: number, wy: number) => ({ x: wx * v.zoom + v.x, y: wy * v.zoom + v.y });

/** Rounds to the grid when snapping is on, to whole pixels otherwise. */
export const snapValue = (v: number, on: boolean, grid = GRID) => (on ? Math.round(v / grid) * grid : Math.round(v));

/** Normalizes a drag rect so width/height are never negative. */
export function normalizeRect(x0: number, y0: number, x1: number, y1: number) {
  return { x: Math.min(x0, x1), y: Math.min(y0, y1), w: Math.abs(x1 - x0), h: Math.abs(y1 - y0) };
}
