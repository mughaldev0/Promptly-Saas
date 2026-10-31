/**
 * Pure free-transform math for the design canvas (Phase 1): resize handles,
 * rotation, marquee hit-testing, alignment/distribution and nudging. DOM-free
 * so the editor only owns pointer listeners; every result becomes one atomic
 * batch of `update` commands.
 */
import type { SceneNode } from "./scene";
import type { Command } from "./canvas-doc";

export type Handle = "n" | "s" | "e" | "w" | "ne" | "nw" | "se" | "sw";
export const HANDLES: Handle[] = ["nw", "n", "ne", "e", "se", "s", "sw", "w"];
export interface Rect { x: number; y: number; w: number; h: number }

const MIN = 8;

/** Resizes `r` by a world-space drag on `h`. Shift keeps the aspect ratio; Alt resizes from center. */
export function resizeRect(r: Rect, h: Handle, dx: number, dy: number, opts: { keepRatio?: boolean; fromCenter?: boolean } = {}): Rect {
  let { x, y, w, hh } = { x: r.x, y: r.y, w: r.w, hh: r.h };
  const k = opts.fromCenter ? 2 : 1;
  if (h.includes("e")) w = r.w + dx * k;
  if (h.includes("w")) w = r.w - dx * k;
  if (h.includes("s")) hh = r.h + dy * k;
  if (h.includes("n")) hh = r.h - dy * k;
  if (opts.keepRatio && r.w > 0 && r.h > 0) {
    const ratio = r.w / r.h;
    if (h === "n" || h === "s") w = hh * ratio;
    else if (h === "e" || h === "w") hh = w / ratio;
    else if (Math.abs(w / r.w) > Math.abs(hh / r.h)) hh = w / ratio; else w = hh * ratio;
  }
  w = Math.max(MIN, w); hh = Math.max(MIN, hh);
  if (opts.fromCenter) { x = r.x + (r.w - w) / 2; y = r.y + (r.h - hh) / 2; }
  else {
    if (h.includes("w")) x = r.x + r.w - w;
    if (h.includes("n")) y = r.y + r.h - hh;
    if (opts.keepRatio && (h === "e" || h === "w")) y = r.y + (r.h - hh) / 2;
    if (opts.keepRatio && (h === "n" || h === "s")) x = r.x + (r.w - w) / 2;
  }
  return { x: Math.round(x), y: Math.round(y), w: Math.round(w), h: Math.round(hh) };
}

/** Angle in degrees (0–359) from a rect center to a pointer; Shift snaps to 15°. */
export function rotationAt(cx: number, cy: number, px: number, py: number, snap15 = false): number {
  let deg = (Math.atan2(py - cy, px - cx) * 180) / Math.PI + 90;
  if (snap15) deg = Math.round(deg / 15) * 15;
  return Math.round(((deg % 360) + 360) % 360);
}

const intersects = (a: Rect, b: Rect) => a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;

/** Top-level frames touched by a marquee rect (world space). Hidden/locked nodes are skipped. */
export function marqueeHits(frames: SceneNode[], m: Rect): string[] {
  if (m.w < 2 && m.h < 2) return [];
  return frames.filter((f) => f.visible !== false && !f.locked && intersects(f, m)).map((f) => f.id);
}

export function boundsOf(nodes: Rect[]): Rect {
  const x = Math.min(...nodes.map((n) => n.x)), y = Math.min(...nodes.map((n) => n.y));
  const r = Math.max(...nodes.map((n) => n.x + n.w)), b = Math.max(...nodes.map((n) => n.y + n.h));
  return { x, y, w: r - x, h: b - y };
}

export type Align = "left" | "hcenter" | "right" | "top" | "vcenter" | "bottom" | "hdistribute" | "vdistribute";

/** Alignment/distribution of ≥2 nodes against their shared bounds, as one batch of updates. */
export function alignOps(nodes: (Rect & { id: string })[], mode: Align): Command[] {
  if (nodes.length < 2) return [];
  const b = boundsOf(nodes);
  const set = (n: Rect & { id: string }, s: Partial<Rect>): Command => ({ op: "update", id: n.id, set: s });
  if (mode === "hdistribute" || mode === "vdistribute") {
    if (nodes.length < 3) return [];
    const horiz = mode === "hdistribute";
    const sorted = [...nodes].sort((a, c) => (horiz ? a.x - c.x : a.y - c.y));
    const total = sorted.reduce((s, n) => s + (horiz ? n.w : n.h), 0);
    const gap = ((horiz ? b.w : b.h) - total) / (sorted.length - 1);
    let cur = horiz ? b.x : b.y;
    return sorted.map((n) => { const op = set(n, horiz ? { x: Math.round(cur) } : { y: Math.round(cur) }); cur += (horiz ? n.w : n.h) + gap; return op; });
  }
  return nodes.map((n) => {
    switch (mode) {
      case "left": return set(n, { x: b.x });
      case "right": return set(n, { x: b.x + b.w - n.w });
      case "hcenter": return set(n, { x: Math.round(b.x + (b.w - n.w) / 2) });
      case "top": return set(n, { y: b.y });
      case "bottom": return set(n, { y: b.y + b.h - n.h });
      default: return set(n, { y: Math.round(b.y + (b.h - n.h) / 2) });
    }
  });
}

/** Arrow-key nudge: 1px, or one grid step with Shift. */
export function nudgeOps(nodes: (Rect & { id: string })[], key: string, big: boolean, grid = 8): Command[] {
  const d = big ? grid : 1;
  const [dx, dy] = key === "ArrowLeft" ? [-d, 0] : key === "ArrowRight" ? [d, 0] : key === "ArrowUp" ? [0, -d] : key === "ArrowDown" ? [0, d] : [0, 0];
  if (!dx && !dy) return [];
  return nodes.map((n) => ({ op: "update", id: n.id, set: { x: n.x + dx, y: n.y + dy } }));
}
