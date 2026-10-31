import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore, type CSSProperties, type DragEvent, type PointerEvent } from "react";
import { useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import {
  AlignHorizontalJustifyCenter, AlignHorizontalJustifyEnd, AlignHorizontalJustifyStart, AlignHorizontalSpaceAround,
  AlignVerticalJustifyCenter, AlignVerticalJustifyEnd, AlignVerticalJustifyStart, AlignVerticalSpaceAround,
  ArrowLeft, Bot, ChevronRight, Circle, Copy, Download, Frame, Grid3X3, Hand, Magnet, Maximize, Minus,
  MousePointer2, PanelLeft, PanelRight, Plus, Redo2, RotateCcw, Send, Square, Trash2, Type, Undo2,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { defaultDoc } from "@/lib/design/library/builtins";
import { colorOf } from "@/lib/design/library/validate";
import { motion as motionTokens } from "@/lib/design/tokens";
import type { SceneNode, TokenRef } from "@/lib/studio/scene";
import { createHistory, redo, undo, type BatchResult, type Command, type NodeInput } from "@/lib/studio/canvas-doc";
import { pricingScript } from "@/lib/studio/mock-design-agent";
import { exportForAI } from "@/lib/studio/export-for-ai";
import { CANVAS_SCENE_ID, commitCanvas, exportCanvasScene, getCanvasHistory, setCanvasHistory, subscribeCanvas } from "@/lib/studio/canvas-session";
import { isColorRef, paintBackground, paintColor } from "@/lib/studio/paint";
import { setStudioEnabled } from "@/lib/studio/flags";
import { DEFAULT_VIEW, GRID, MAX_ZOOM, MIN_ZOOM, normalizeRect, screenToWorld, snapValue, zoomAtPoint, zoomTo, type View } from "@/lib/studio/canvas-view";
import { HANDLES, alignOps, marqueeHits, nudgeOps, resizeRect, rotationAt, type Align, type Handle, type Rect } from "@/lib/studio/transform";
import { Btn, Pill, inputClass } from "./parts";

const ALIGN_BUTTONS: [Align, typeof AlignHorizontalJustifyStart, string][] = [
  ["left", AlignHorizontalJustifyStart, "Align left"],
  ["hcenter", AlignHorizontalJustifyCenter, "Align horizontal centers"],
  ["right", AlignHorizontalJustifyEnd, "Align right"],
  ["top", AlignVerticalJustifyStart, "Align top"],
  ["vcenter", AlignVerticalJustifyCenter, "Align vertical centers"],
  ["bottom", AlignVerticalJustifyEnd, "Align bottom"],
  ["hdistribute", AlignHorizontalSpaceAround, "Distribute horizontally"],
  ["vdistribute", AlignVerticalSpaceAround, "Distribute vertically"],
];

/** Handle anchor inside the selection box, as percentage offsets. */
function handlePos(h: Handle): CSSProperties {
  return {
    left: h.includes("w") ? "0%" : h.includes("e") ? "100%" : "50%",
    top: h.includes("n") ? "0%" : h.includes("s") ? "100%" : "50%",
  };
}

const tokens = defaultDoc();
const leaf = (r: TokenRef) => r.token.split(".").slice(r.token.startsWith("type.") ? 2 : 1).join(".");
const isDark = () => typeof document !== "undefined" && document.documentElement.classList.contains("dark");
const shadowValue = (name: string) =>
  (tokens.shadow[name]?.value as { light: string; dark: string } | undefined)?.[isDark() ? "dark" : "light"];

type Tool = "select" | "hand" | "frame" | "card" | "rect" | "ellipse" | "text";
type ShapeTool = Exclude<Tool, "select" | "hand">;

const TOOLS: { id: Tool; label: string; icon: typeof Frame }[] = [
  { id: "select", label: "Select / move", icon: MousePointer2 },
  { id: "hand", label: "Pan canvas", icon: Hand },
  { id: "frame", label: "Frame", icon: Frame },
  { id: "card", label: "Card", icon: Square },
  { id: "rect", label: "Rectangle", icon: Square },
  { id: "ellipse", label: "Ellipse", icon: Circle },
  { id: "text", label: "Text", icon: Type },
];

function toolNode(tool: ShapeTool, x: number, y: number, w?: number, h?: number): NodeInput {
  const base = { x, y };
  if (tool === "text") return { ...base, type: "text", name: "Text", fill: "ink", text: { value: "Text", fontToken: { token: "type.family.sans" }, sizeToken: { token: "type.size.ui" } } };
  if (tool === "ellipse") return { ...base, type: "ellipse", name: "Ellipse", w: w ?? 120, h: h ?? 120, fill: "accent", radius: "pill" };
  if (tool === "rect") return { ...base, type: "rect", name: "Rectangle", w: w ?? 160, h: h ?? 100, fill: "surface", stroke: "line", radius: "card" };
  if (tool === "card") return {
    ...base, type: "rect", name: "Card", w: w ?? 280, h: h ?? 160, fill: "surface", stroke: "line", radius: "card", shadow: "card",
  };
  return {
    ...base, type: "frame", name: "Frame", w: w ?? 320, h, fill: "surface", stroke: "line", radius: "card", gap: "3", padding: "6",
    children: [{ type: "text", name: "Frame / Title", fill: "ink", text: { value: "New frame", fontToken: { token: "type.family.sans" }, sizeToken: { token: "type.size.h3" } } }],
  };
}

/** Serializes a node back to a NodeInput so it can be duplicated through create_tree. */
function toInput(n: SceneNode): NodeInput {
  return {
    type: n.type, name: `${n.name} copy`, x: n.x + 12, y: n.y + 12, w: n.w, h: n.h,
    fill: n.fill, stroke: n.stroke, radius: n.radius, shadow: n.shadow, rotation: n.rotation, text: n.text,
    layout: n.layout, gap: n.layout?.gap.token, padding: n.layout?.padding.token, margin: n.layout?.margin?.token,
    children: n.children.map(toInput),
  };
}

function nodeStyle(n: SceneNode): CSSProperties {
  const mode = isDark() ? "dark" : "light";
  const s: CSSProperties = {
    borderRadius: n.type === "ellipse" ? "50%" : Number(tokens.radius[leaf(n.radius)]?.value ?? 0),
    transform: `translate(${n.x}px, ${n.y}px)${n.rotation ? ` rotate(${n.rotation}deg)` : ""}`,
  };
  if (n.type === "text") {
    const c = paintColor(tokens, n.fill, mode);
    if (c) s.color = c;
    const size = n.text && tokens.type.size[leaf(n.text.sizeToken)]?.value;
    if (size) { s.fontSize = size.size; s.lineHeight = `${size.lineHeight}px`; }
    const fam = n.text && tokens.type.family[leaf(n.text.fontToken)]?.value;
    if (fam) s.fontFamily = String(fam);
    return s;
  }
  const bg = paintBackground(tokens, n.fill, mode);
  if (bg) s.background = bg;
  const shadows: string[] = [];
  if (n.stroke !== "none") shadows.push(`inset 0 0 0 1px ${colorOf(tokens, leaf(n.stroke), mode)}`);
  if (n.shadow && n.shadow !== "none") { const sv = shadowValue(leaf(n.shadow)); if (sv) shadows.push(sv); }
  if (shadows.length) s.boxShadow = shadows.join(", ");
  if (n.w) s.width = n.w;
  if (n.h && (n.type === "rect" || n.type === "ellipse")) s.height = n.h;
  if (n.layout && n.layout.mode !== "none") {
    s.display = "flex"; s.flexDirection = n.layout.mode === "row" ? "row" : "column";
    s.gap = Number(tokens.space[leaf(n.layout.gap)]?.value ?? 0);
    s.padding = Number(tokens.space[leaf(n.layout.padding)]?.value ?? 0);
    s.alignItems = n.layout.align === "start" ? "flex-start" : n.layout.align === "end" ? "flex-end" : n.layout.align;
  } else if (n.layout?.padding) {
    s.padding = Number(tokens.space[leaf(n.layout.padding)]?.value ?? 0);
  }
  if (n.layout?.margin) s.margin = Number(tokens.space[leaf(n.layout.margin)]?.value ?? 0);
  return s;
}

const find = (nodes: SceneNode[], id?: string): SceneNode | undefined => {
  for (const n of nodes) { if (n.id === id) return n; const r = find(n.children, id); if (r) return r; }
};

const EMPTY = () => createHistory({ name: "Untitled design", revision: 0, frames: [] });

/* ---------- Layers (Docs-style collapsible tree) ---------- */

function LayerRow({ n, depth, sel, open, onToggle, onSelect }: {
  n: SceneNode; depth: number; sel?: string; open: Record<string, boolean>;
  onToggle: (id: string) => void; onSelect: (id: string) => void;
}) {
  const expanded = open[n.id] ?? true;
  return (
    <div>
      <div className={cn("flex items-center gap-1 rounded-chip py-1 pr-1 text-micro", sel === n.id ? "bg-hover text-ink" : "text-ink-2 hover:bg-hover")}
        style={{ paddingLeft: depth * 10 + 4 }}>
        {n.children.length ? (
          <button type="button" aria-label={expanded ? `Collapse ${n.name}` : `Expand ${n.name}`} aria-expanded={expanded}
            className="flex size-4 shrink-0 items-center justify-center rounded-chip hover:bg-hover-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-st-focus-ring"
            onClick={(e) => { e.stopPropagation(); onToggle(n.id); }}>
            <motion.span animate={{ rotate: expanded ? 90 : 0 }} transition={motionTokens.spring.snappy}>
              <ChevronRight className="size-3" />
            </motion.span>
          </button>
        ) : <span className="size-4 shrink-0" />}
        <button type="button" onClick={() => onSelect(n.id)} className="min-w-0 flex-1 truncate rounded-chip text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-st-focus-ring">
          {n.name}
        </button>
      </div>
      <div className={cn("grid transition-[grid-template-rows]", expanded ? "grid-rows-[1fr]" : "grid-rows-[0fr]")} style={{ transitionDuration: "var(--st-dur-base)", transitionTimingFunction: "var(--st-ease-out-expo)" }}>
        <div className="overflow-hidden">
          {n.children.map((c) => <LayerRow key={c.id} n={c} depth={depth + 1} sel={sel} open={open} onToggle={onToggle} onSelect={onSelect} />)}
        </div>
      </div>
    </div>
  );
}

/* ---------- Canvas node ---------- */

interface DragState { id: string; startX: number; startY: number; baseX: number; baseY: number; dx: number; dy: number }

function NodeView({ n, sel, extra, hot, drag, zoom, top, onSelect, onDragStart, onMenu }: {
  n: SceneNode; sel?: string; extra: Set<string>; hot: Set<string>; drag: DragState | null; zoom: number; top?: boolean;
  onSelect: (id: string, additive?: boolean) => void; onDragStart: (e: PointerEvent, n: SceneNode) => void;
  onMenu: (e: React.MouseEvent, n: SceneNode) => void;
}) {
  const El = n.type === "text" ? "p" : "div";
  const style = nodeStyle(n);
  if (drag?.id === n.id) style.transform = `translate(${drag.baseX + drag.dx / zoom}px, ${drag.baseY + drag.dy / zoom}px)`;
  return (
    <El style={style} onClick={(e) => { e.stopPropagation(); if (!e.shiftKey) onSelect(n.id); }}
      onPointerDown={(e) => onDragStart(e, n)}
      onContextMenu={(e) => onMenu(e, n)}
      className={cn("cursor-default outline-offset-2 transition-colors duration-micro", top && "absolute left-0 top-0",
        sel === n.id ? "outline outline-2 outline-st-accent" : extra.has(n.id) ? "outline outline-1 outline-st-accent" : hot.has(n.id) ? "outline outline-1 outline-green" : "outline-none")}>
      {n.text?.value}
      {n.children.map((c) => <NodeView key={c.id} n={c} sel={sel} extra={extra} hot={hot} drag={drag} zoom={zoom} onSelect={onSelect} onDragStart={onDragStart} onMenu={onMenu} />)}
    </El>
  );
}

/* ---------- Property controls ---------- */

function TokenSelect({ label, value, options, noneLabel, onChange }: {
  label: string; value: string; options: string[]; noneLabel?: string; onChange: (v: string) => void;
}) {
  return (
    <label className="flex flex-col gap-1">
      <span className="text-micro text-ink-3">{label}</span>
      <select className={inputClass} value={value} onChange={(e) => onChange(e.target.value)}>
        {noneLabel !== undefined && <option value="none">{noneLabel}</option>}
        {options.map((o) => <option key={o} value={o}>{o}</option>)}
      </select>
    </label>
  );
}

function NumberField({ label, value, onCommit }: { label: string; value: number; onCommit: (v: number) => void }) {
  const [draft, setDraft] = useState(String(value));
  useEffect(() => setDraft(String(value)), [value]);
  const commitValue = () => {
    const v = Number(draft);
    if (Number.isFinite(v) && v !== value) onCommit(v);
    else setDraft(String(value));
  };
  return (
    <label className="flex flex-col gap-1">
      <span className="text-micro text-ink-3">{label}</span>
      <input className={inputClass} inputMode="numeric" value={draft}
        onChange={(e) => setDraft(e.target.value)} onBlur={commitValue}
        onKeyDown={(e) => e.key === "Enter" && commitValue()} />
    </label>
  );
}

const spaceKeys = Object.keys(tokens.space);
const radiusKeys = Object.keys(tokens.radius);
const colorKeys = Object.keys(tokens.color);
const sizeKeys = Object.keys(tokens.type.size);
const familyKeys = Object.keys(tokens.type.family);
const shadowKeys = Object.keys(tokens.shadow);
const canvasBgKeys = ["page", "canvas", "surface", "inset"];
const CREATE_ITEMS: { tool: ShapeTool; label: string }[] = [
  { tool: "frame", label: "Frame" }, { tool: "card", label: "Card" }, { tool: "rect", label: "Rectangle" },
  { tool: "ellipse", label: "Ellipse" }, { tool: "text", label: "Text" },
];

/* ---------- Editor ---------- */

/** Internal builder preview of the design canvas. Not public. */
export function CanvasPreview({ onBack }: { onBack?: () => void }) {
  /* Shared canvas session: the design agent tools edit the same document. */
  const hist = useSyncExternalStore(subscribeCanvas, getCanvasHistory);
  const histRef = useRef(hist); histRef.current = hist;
  const setHist = setCanvasHistory;
  const [sel, setSel] = useState<string>();
  const [hot, setHot] = useState<Set<string>>(new Set());
  const [log, setLog] = useState<{ label: string; note: string; result: BatchResult }[]>([]);
  const [running, setRunning] = useState(false);
  const stopRef = useRef(false);
  const [tool, setTool] = useState<Tool>("select");
  const [drag, setDrag] = useState<DragState | null>(null);
  const [layersOpen, setLayersOpen] = useState(true);
  const [propsOpen, setPropsOpen] = useState(true);
  const [open, setOpen] = useState<Record<string, boolean>>({});
  const [exported, setExported] = useState(false);

  /* Infinite-canvas view: zoom + world offset, grid, snapping, canvas color. */
  const [view, setView] = useState<View>(DEFAULT_VIEW);
  const viewRef = useRef(view); viewRef.current = view;
  const [gridOn, setGridOn] = useState(true);
  const [snapOn, setSnapOn] = useState(true);
  const [canvasBg, setCanvasBg] = useState("canvas");
  const [panning, setPanning] = useState(false);
  const [spaceDown, setSpaceDown] = useState(false);
  const [draw, setDraw] = useState<{ x: number; y: number; w: number; h: number } | null>(null);
  const [menu, setMenu] = useState<{ sx: number; sy: number; wx: number; wy: number } | null>(null);
  const canvasRef = useRef<HTMLDivElement>(null);
  const gridRef = useRef<HTMLCanvasElement>(null);
  const selected = useMemo(() => find(hist.doc.frames, sel), [hist, sel]);
  /* Multi-selection: `sel` is the primary node, `extra` holds the rest (Shift-click / marquee / Ctrl+A). */
  const [extra, setExtra] = useState<Set<string>>(new Set());
  const [marquee, setMarquee] = useState<Rect | null>(null);
  const selIds = useMemo(() => (sel ? [sel, ...[...extra].filter((id) => id !== sel)] : [...extra]), [sel, extra]);
  const selRects = useMemo(
    () => selIds.map((id) => find(hist.doc.frames, id)).filter((n): n is SceneNode => !!n).map((n) => ({ id: n.id, x: n.x, y: n.y, w: n.w, h: n.h })),
    [hist, selIds],
  );
  const selectNode = (id: string, additive = false) => {
    if (!additive) { setSel(id); setExtra(new Set()); return; }
    const all = new Set(selIds);
    if (all.has(id)) all.delete(id); else all.add(id);
    const arr = [...all];
    setSel(arr[arr.length - 1]); setExtra(new Set(arr.slice(0, -1)));
  };

  const snap = useCallback((v: number) => snapValue(v, snapOn), [snapOn]);

  const apply = (label: string, ops: Command[], ifRevision?: number) => {
    const result = commitCanvas(label, ops, ifRevision);
    histRef.current = getCanvasHistory();
    if (result.ok) setHot(new Set(result.touched));
    return result;
  };
  const updateSel = (label: string, set: Partial<NodeInput>) => {
    if (!selected) return;
    apply(label, [{ op: "update", id: selected.id, set }]);
  };

  const runAgent = async () => {
    setRunning(true); stopRef.current = false; setLog([]);
    for (const step of pricingScript()) {
      if (stopRef.current) break;
      await new Promise((r) => setTimeout(r, motionTokens.duration.panel * 1000 * 3));
      if (stopRef.current) break;
      const result = apply(`Agent: ${step.label}`, step.ops.map((o) => fixParents(o)), histRef.current.doc.revision);
      setLog((l) => [...l, { label: step.label, note: step.note, result }]);
      if (!result.ok) break;
    }
    setRunning(false);
  };
  // Parents in later steps reference ids returned by earlier batches.
  const idMapRef = useRef<Record<string, string>>({});
  useEffect(() => { for (const e of log) Object.assign(idMapRef.current, e.result.idMap); }, [log]);
  const fixParents = (o: Command) =>
    o.op === "create_tree" && o.parent ? { ...o, parent: idMapRef.current[o.parent] ?? o.parent } : o;

  /* ---------- Wheel zoom (non-passive; React onWheel cannot preventDefault) ---------- */
  useEffect(() => {
    const el = canvasRef.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const r = el.getBoundingClientRect();
      setView((v) => zoomAtPoint(v, e.clientX - r.left, e.clientY - r.top, e.deltaY, e.deltaMode));
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, []);

  /* ---------- Grid layer: redrawn whenever the view or theme inputs change ---------- */
  useEffect(() => {
    const cv = gridRef.current, el = canvasRef.current;
    if (!cv || !el) return;
    const paint = () => {
      const dpr = window.devicePixelRatio || 1;
      const w = el.clientWidth, h = el.clientHeight;
      cv.width = w * dpr; cv.height = h * dpr;
      const ctx = cv.getContext("2d");
      if (!ctx) return;
      ctx.scale(dpr, dpr);
      ctx.clearRect(0, 0, w, h);
      if (!gridOn) return;
      const v = viewRef.current;
      let step = GRID * v.zoom;
      while (step < 8) step *= 4; // keep lines readable when zoomed far out
      if (step > 160) return;
      ctx.strokeStyle = colorOf(tokens, "line", isDark() ? "dark" : "light");
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (let x = v.x % step; x < w; x += step) { ctx.moveTo(x, 0); ctx.lineTo(x, h); }
      for (let y = v.y % step; y < h; y += step) { ctx.moveTo(0, y); ctx.lineTo(w, y); }
      ctx.stroke();
    };
    paint();
    const ro = new ResizeObserver(paint);
    ro.observe(el);
    return () => ro.disconnect();
  }, [view, gridOn]);

  /* ---------- Keyboard: undo/redo, duplicate, space-pan, Escape ---------- */
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
      if (e.key === "Escape") { setMenu(null); setSel(undefined); setExtra(new Set()); setTool("select"); return; }
      if (e.key === " " && !e.repeat) { e.preventDefault(); setSpaceDown(true); return; }
      if (e.key.startsWith("Arrow") && selRects.length) { e.preventDefault(); apply("Nudge", nudgeOps(selRects, e.key, e.shiftKey, GRID)); return; }
      if ((e.key === "Delete" || e.key === "Backspace") && selIds.length) {
        e.preventDefault(); apply("Delete", selIds.map((id) => ({ op: "delete", id }))); setSel(undefined); setExtra(new Set()); return;
      }
      if (!(e.metaKey || e.ctrlKey)) return;
      if (e.key.toLowerCase() === "z") { e.preventDefault(); setHist(e.shiftKey ? redo(getCanvasHistory()) : undo(getCanvasHistory())); }
      if (e.key.toLowerCase() === "d" && selected) { e.preventDefault(); apply("Duplicate", [{ op: "create_tree", node: toInput(selected) }]); }
      if (e.key.toLowerCase() === "a") {
        e.preventDefault();
        const [first, ...rest] = histRef.current.doc.frames.map((f) => f.id);
        setSel(first); setExtra(new Set(rest));
      }
    };
    const onUp = (e: KeyboardEvent) => { if (e.key === " ") setSpaceDown(false); };
    window.addEventListener("keydown", onKey);
    window.addEventListener("keyup", onUp);
    return () => { window.removeEventListener("keydown", onKey); window.removeEventListener("keyup", onUp); };
  }, [selected, selIds, selRects]); // eslint-disable-line react-hooks/exhaustive-deps

  const canvasPoint = (clientX: number, clientY: number) => {
    const r = canvasRef.current?.getBoundingClientRect();
    const v = viewRef.current;
    return screenToWorld(v, clientX - (r?.left ?? 0), clientY - (r?.top ?? 0));
  };

  /* Drag to move: updates x/y live, commits one snapped batch on release. */
  const onDragStart = (e: PointerEvent, n: SceneNode) => {
    if (tool !== "select" || spaceDown || e.button !== 0) return;
    e.stopPropagation();
    if (e.shiftKey) { selectNode(n.id, true); return; }
    if (!selIds.includes(n.id)) { setSel(n.id); setExtra(new Set()); }
    setDrag({ id: n.id, startX: e.clientX, startY: e.clientY, baseX: n.x, baseY: n.y, dx: 0, dy: 0 });
  };
  useEffect(() => {
    if (!drag) return;
    const move = (e: globalThis.PointerEvent) => setDrag((d) => d && { ...d, dx: e.clientX - d.startX, dy: e.clientY - d.startY });
    const up = () => setDrag((d) => {
      if (d && (d.dx || d.dy)) {
        const z = viewRef.current.zoom;
        apply("Move", [{ op: "update", id: d.id, set: { x: snapValue(d.baseX + d.dx / z, snapOn), y: snapValue(d.baseY + d.dy / z, snapOn) } }]);
      }
      return null;
    });
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
    return () => { window.removeEventListener("pointermove", move); window.removeEventListener("pointerup", up); };
  }, [drag !== null, snapOn]); // eslint-disable-line react-hooks/exhaustive-deps

  /* Pan: hand tool, space+drag, or middle mouse. */
  const panRef = useRef<{ startX: number; startY: number; base: View } | null>(null);
  const startPan = (e: PointerEvent) => {
    panRef.current = { startX: e.clientX, startY: e.clientY, base: viewRef.current };
    setPanning(true);
  };
  useEffect(() => {
    if (!panning) return;
    const move = (e: globalThis.PointerEvent) => {
      const p = panRef.current;
      if (p) setView({ ...p.base, x: p.base.x + e.clientX - p.startX, y: p.base.y + e.clientY - p.startY });
    };
    const up = () => { panRef.current = null; setPanning(false); };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
    return () => { window.removeEventListener("pointermove", move); window.removeEventListener("pointerup", up); };
  }, [panning]);

  /* Click-drag shape drawing with a live snapped ghost. */
  const drawRef = useRef<{ x0: number; y0: number } | null>(null);
  const onCanvasPointerDown = (e: PointerEvent) => {
    if (e.button === 1 || tool === "hand" || (spaceDown && tool === "select")) { e.preventDefault(); startPan(e); return; }
    if (e.button !== 0) return;
    const p = canvasPoint(e.clientX, e.clientY);
    if (tool !== "select") {
      drawRef.current = { x0: p.x, y0: p.y };
      setDraw({ x: snap(p.x), y: snap(p.y), w: 0, h: 0 });
      return;
    }
    // Empty-canvas drag in select mode: marquee (Shift adds to the selection).
    marqueeRef.current = { x0: p.x, y0: p.y, additive: e.shiftKey };
    if (!e.shiftKey) { setSel(undefined); setExtra(new Set()); }
    setMarquee({ x: p.x, y: p.y, w: 0, h: 0 });
  };

  /* Marquee selection over top-level frames. */
  const marqueeRef = useRef<{ x0: number; y0: number; additive: boolean } | null>(null);
  useEffect(() => {
    if (!marquee) return;
    const move = (e: globalThis.PointerEvent) => {
      const m0 = marqueeRef.current;
      if (!m0) return;
      const p = canvasPoint(e.clientX, e.clientY);
      setMarquee(normalizeRect(m0.x0, m0.y0, p.x, p.y));
    };
    const up = () => {
      const m0 = marqueeRef.current;
      marqueeRef.current = null;
      setMarquee((m) => {
        if (m && m0) {
          const ids = marqueeHits(histRef.current.doc.frames, m);
          if (ids.length) {
            const all = new Set([...(m0.additive ? [...extra, ...(sel ? [sel] : [])] : []), ...ids]);
            const [primary, ...rest] = [...all].reverse();
            setSel(primary); setExtra(new Set(rest));
          }
        }
        return null;
      });
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
    return () => { window.removeEventListener("pointermove", move); window.removeEventListener("pointerup", up); };
  }, [marquee !== null]); // eslint-disable-line react-hooks/exhaustive-deps

  /* Free transform: 8 resize handles (Shift = ratio, Alt = from center) and a rotate knob (Shift = 15°). */
  const xfRef = useRef<{ handle: Handle | "rotate"; id: string; base: Rect; startX: number; startY: number } | null>(null);
  const [xfPreview, setXfPreview] = useState<(Rect & { rotation?: number }) | null>(null);
  const startTransform = (e: PointerEvent, handle: Handle | "rotate") => {
    if (!selected || e.button !== 0) return;
    e.stopPropagation(); e.preventDefault();
    const p = canvasPoint(e.clientX, e.clientY);
    xfRef.current = { handle, id: selected.id, base: { x: selected.x, y: selected.y, w: selected.w, h: selected.h }, startX: p.x, startY: p.y };
    setXfPreview({ ...xfRef.current.base, rotation: selected.rotation });
  };
  useEffect(() => {
    if (!xfPreview) return;
    const compute = (e: globalThis.PointerEvent) => {
      const x = xfRef.current;
      if (!x) return null;
      const p = canvasPoint(e.clientX, e.clientY);
      if (x.handle === "rotate") return { ...x.base, rotation: rotationAt(x.base.x + x.base.w / 2, x.base.y + x.base.h / 2, p.x, p.y, e.shiftKey) };
      const r: Rect & { rotation?: number } = resizeRect(x.base, x.handle, p.x - x.startX, p.y - x.startY, { keepRatio: e.shiftKey, fromCenter: e.altKey });
      return snapOn ? { x: snap(r.x), y: snap(r.y), w: Math.max(GRID, snap(r.w)), h: Math.max(GRID, snap(r.h)) } : r;
    };
    const move = (e: globalThis.PointerEvent) => { const r = compute(e); if (r) setXfPreview(r); };
    const up = (e: globalThis.PointerEvent) => {
      const x = xfRef.current, r = compute(e);
      xfRef.current = null;
      setXfPreview(null);
      if (x && r) apply(x.handle === "rotate" ? "Rotate" : "Resize", [{ op: "update", id: x.id, set: x.handle === "rotate" ? { rotation: r.rotation ?? 0 } : { x: r.x, y: r.y, w: r.w, h: r.h } }]);
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
    return () => { window.removeEventListener("pointermove", move); window.removeEventListener("pointerup", up); };
  }, [xfPreview !== null, snapOn]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!draw) return;
    const move = (e: globalThis.PointerEvent) => {
      const d0 = drawRef.current;
      if (!d0) return;
      const p = canvasPoint(e.clientX, e.clientY);
      const r = normalizeRect(snap(d0.x0), snap(d0.y0), snap(p.x), snap(p.y));
      setDraw(r);
    };
    const up = (e: globalThis.PointerEvent) => {
      const d0 = drawRef.current;
      drawRef.current = null;
      setDraw((d) => {
        if (d0 && tool !== "select" && tool !== "hand") {
          const t = tool as ShapeTool;
          const tooSmall = d && d.w < 4 && d.h < 4;
          const node = tooSmall || !d
            ? toolNode(t, snap(d0.x0), snap(d0.y0))
            : toolNode(t, d.x, d.y, Math.max(d.w, 8), Math.max(d.h, 8));
          const r = apply(`Add ${t}`, [{ op: "create_tree", node }]);
          if (r.ok) { setSel(r.touched[0]); setTool("select"); }
        }
        return null;
      });
      void e;
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
    return () => { window.removeEventListener("pointermove", move); window.removeEventListener("pointerup", up); };
  }, [draw !== null, tool, snapOn]); // eslint-disable-line react-hooks/exhaustive-deps

  /* Right-click menu: create at that world point, or act on the selection. */
  const openMenu = (e: React.MouseEvent, nodeId?: string) => {
    e.preventDefault();
    e.stopPropagation();
    if (nodeId) setSel(nodeId);
    const p = canvasPoint(e.clientX, e.clientY);
    setMenu({ sx: e.clientX, sy: e.clientY, wx: snap(p.x), wy: snap(p.y) });
  };
  const createAt = (t: ShapeTool) => {
    if (!menu) return;
    const r = apply(`Add ${t}`, [{ op: "create_tree", node: toolNode(t, menu.wx, menu.wy) }]);
    if (r.ok) setSel(r.touched[0]);
    setMenu(null);
  };

  const onCanvasDrop = (e: DragEvent) => {
    const t = e.dataTransfer.getData("application/x-promptly-tool") as ShapeTool;
    if (!t) return;
    e.preventDefault();
    const p = canvasPoint(e.clientX, e.clientY);
    const r = apply(`Add ${t}`, [{ op: "create_tree", node: toolNode(t, snap(p.x), snap(p.y)) }]);
    if (r.ok) { setSel(r.touched[0]); setTool("select"); }
  };

  const zoomButton = (factor: number) => {
    const el = canvasRef.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    setView((v) => zoomTo(v, v.zoom * factor, r.width / 2, r.height / 2));
  };

  const navigate = useNavigate();

  /* Chat handoff: snapshot the canvas into the scene registry, enable the
     canvas tools, then open Studio with the scene attached. */
  const sendToChat = () => {
    exportCanvasScene();
    setStudioEnabled(true);
    navigate(`/studio?design=${CANVAS_SCENE_ID}`);
  };

  const doExport = async () => {
    const out = await exportForAI({ id: "canvas", frames: hist.doc.frames, tokensSetId: "current" }, tokens);
    const blob = new Blob([out.sceneJson], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "promptly-canvas-scene.json";
    a.click();
    URL.revokeObjectURL(a.href);
    setExported(true);
    setTimeout(() => setExported(false), 1500);
  };

  const isTop = !!selected && hist.doc.frames.some((f) => f.id === selected.id);
  const handleBox = selIds.length === 1 && selected && isTop
    ? (xfPreview ?? { x: selected.x, y: selected.y, w: selected.w, h: selected.h, rotation: selected.rotation })
    : null;
  const ly = selected?.layout;
  const cursor = panning ? "cursor-grabbing" : tool === "hand" || spaceDown ? "cursor-grab" : tool !== "select" ? "cursor-crosshair" : "cursor-default";

  return (
    <div className="flex h-full min-h-0 flex-col gap-2">
      {/* Top bar: document, view controls and advanced tools */}
      <div className="flex flex-col gap-2 rounded-control bg-st-surface p-2 shadow-st-hairline">
        <div className="flex flex-wrap items-center gap-2">
          {onBack && <Btn variant="ghost" onClick={onBack} aria-label="Back"><ArrowLeft className="size-4" aria-hidden />Back</Btn>}
          <Pill tone="accent">Builder preview</Pill>
          <span className="text-micro text-ink-3">{hist.doc.name} · rev {hist.doc.revision}</span>
          <div className="ml-auto flex flex-wrap items-center gap-2">
            <Btn variant="icon" onClick={() => setLayersOpen((v) => !v)} aria-label={layersOpen ? "Hide layers panel" : "Show layers panel"} aria-pressed={layersOpen}><PanelLeft className="size-4" /></Btn>
            <Btn variant="icon" onClick={() => setPropsOpen((v) => !v)} aria-label={propsOpen ? "Hide properties panel" : "Show properties panel"} aria-pressed={propsOpen}><PanelRight className="size-4" /></Btn>
            <Btn variant="outline" onClick={() => setHist(undo(getCanvasHistory()))} disabled={!hist.past.length} aria-label="Undo"><Undo2 className="size-4" /></Btn>
            <Btn variant="outline" onClick={() => setHist(redo(getCanvasHistory()))} disabled={!hist.future.length} aria-label="Redo"><Redo2 className="size-4" /></Btn>
            <Btn variant="outline" onClick={() => { setHist(EMPTY()); setLog([]); setSel(undefined); }} disabled={running} aria-label="Reset canvas"><RotateCcw className="size-4" /></Btn>
            <Btn variant="outline" onClick={doExport} aria-label="Export scene JSON"><Download className="size-4" aria-hidden />{exported ? "Exported" : "Export"}</Btn>
            <Btn variant="outline" onClick={sendToChat} aria-label="Send canvas to Studio chat"><Send className="size-4" aria-hidden />Send to chat</Btn>
            {running
              ? <Btn variant="outline" onClick={() => { stopRef.current = true; }}><Square className="size-4" aria-hidden />Stop</Btn>
              : <Btn variant="primary" onClick={runAgent}><Bot className="size-4" aria-hidden />Design a pricing section</Btn>}
          </div>
        </div>
        {/* Fixed quick toolbar: tools + view controls, always visible */}
        <div className="flex flex-wrap items-center justify-center gap-1" role="toolbar" aria-label="Quick tools">
          {TOOLS.map(({ id, label, icon: Icon }) => (
            <button key={id} type="button" aria-label={label} aria-pressed={tool === id} title={`${label} (click, or drag onto the canvas)`}
              draggable={id !== "select" && id !== "hand"}
              onDragStart={(e) => e.dataTransfer.setData("application/x-promptly-tool", id)}
              onClick={() => setTool(id)}
              className={cn("flex size-8 items-center justify-center rounded-control transition-colors duration-micro ease-out-expo focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-st-focus-ring",
                tool === id ? "bg-st-accent text-st-on-accent" : "text-ink-2 hover:bg-hover hover:text-ink")}>
              <Icon className="size-4" aria-hidden />
            </button>
          ))}
          <span className="mx-1 h-5 w-px bg-line" aria-hidden />
          <button type="button" aria-label="Duplicate selection" disabled={!selected}
            onClick={() => selected && apply("Duplicate", [{ op: "create_tree", node: toInput(selected) }])}
            className="flex size-8 items-center justify-center rounded-control text-ink-2 transition-colors duration-micro ease-out-expo hover:bg-hover hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-st-focus-ring disabled:pointer-events-none disabled:opacity-50">
            <Copy className="size-4" aria-hidden />
          </button>
          <button type="button" aria-label="Delete selection" disabled={!selected}
            onClick={() => { if (selected) { apply("Delete", [{ op: "delete", id: selected.id }]); setSel(undefined); } }}
            className="flex size-8 items-center justify-center rounded-control text-ink-2 transition-colors duration-micro ease-out-expo hover:bg-hover hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-st-focus-ring disabled:pointer-events-none disabled:opacity-50">
            <Trash2 className="size-4" aria-hidden />
          </button>
          <span className="mx-1 h-5 w-px bg-line" aria-hidden />
          <Btn variant="icon" onClick={() => zoomButton(1 / 1.25)} aria-label="Zoom out" disabled={view.zoom <= MIN_ZOOM}><Minus className="size-4" /></Btn>
          <button type="button" onClick={() => zoomButton(1 / view.zoom)} aria-label={`Zoom ${Math.round(view.zoom * 100)} percent, click to reset`}
            className="h-8 rounded-control px-2 font-mono text-micro text-ink-2 transition-colors duration-micro ease-out-expo hover:bg-hover hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-st-focus-ring">
            {Math.round(view.zoom * 100)}%
          </button>
          <Btn variant="icon" onClick={() => zoomButton(1.25)} aria-label="Zoom in" disabled={view.zoom >= MAX_ZOOM}><Plus className="size-4" /></Btn>
          <Btn variant="icon" onClick={() => setView(DEFAULT_VIEW)} aria-label="Reset view"><Maximize className="size-4" /></Btn>
          <Btn variant="icon" onClick={() => setGridOn((v) => !v)} aria-label="Toggle grid" aria-pressed={gridOn}><Grid3X3 className="size-4" /></Btn>
          <Btn variant="icon" onClick={() => setSnapOn((v) => !v)} aria-label="Toggle snapping" aria-pressed={snapOn}><Magnet className="size-4" /></Btn>
          <label className="flex items-center gap-1">
            <span className="text-micro text-ink-3">Canvas</span>
            <select className={cn(inputClass, "w-auto")} value={canvasBg} onChange={(e) => setCanvasBg(e.target.value)} aria-label="Canvas background">
              {canvasBgKeys.map((k) => <option key={k} value={k}>{k}</option>)}
            </select>
          </label>
        </div>
      </div>

      <div className="flex min-h-0 flex-1 gap-2">
        {/* Layers */}
        {layersOpen && (
          <aside className="flex w-52 shrink-0 flex-col gap-1 overflow-y-auto rounded-control bg-st-surface p-2 shadow-st-hairline" aria-label="Layers">
            <span className="text-micro font-medium text-ink-2">Layers</span>
            {hist.doc.frames.length
              ? hist.doc.frames.map((f) => <LayerRow key={f.id} n={f} depth={0} sel={sel} open={open} onToggle={(id) => setOpen((o) => ({ ...o, [id]: !(o[id] ?? true) }))} onSelect={(id) => selectNode(id)} />)
              : <span className="text-micro text-ink-3">Empty</span>}
          </aside>
        )}

        {/* Infinite canvas: no scrollbars, pan with hand/space/middle mouse, zoom with the wheel */}
        <div ref={canvasRef} role="presentation"
          className={cn("relative min-h-0 flex-1 select-none overflow-hidden rounded-control shadow-st-hairline", cursor)}
          style={{ background: colorOf(tokens, canvasBg, isDark() ? "dark" : "light") }}
          onPointerDown={onCanvasPointerDown}
          onContextMenu={(e) => openMenu(e)}
          onDragOver={(e) => e.preventDefault()} onDrop={onCanvasDrop}>
          <canvas ref={gridRef} aria-hidden className="pointer-events-none absolute inset-0 h-full w-full" />
          <div className="absolute left-0 top-0" style={{ transform: `translate(${view.x}px, ${view.y}px) scale(${view.zoom})`, transformOrigin: "0 0" }}>
            {hist.doc.frames.map((f) => (
              <NodeView key={f.id} n={f} sel={sel} extra={extra} hot={hot} drag={drag} zoom={view.zoom} top onSelect={selectNode} onDragStart={onDragStart} onMenu={(e, n) => openMenu(e, n.id)} />
            ))}
            {draw && draw.w + draw.h > 0 && (
              <div aria-hidden className="pointer-events-none absolute outline outline-2 outline-st-accent"
                style={{ left: draw.x, top: draw.y, width: draw.w, height: draw.h, borderRadius: tool === "ellipse" ? "50%" : 0 }} />
            )}
            {marquee && (
              <div aria-hidden data-testid="marquee" className="pointer-events-none absolute bg-st-accent/10 outline outline-1 outline-st-accent"
                style={{ left: marquee.x, top: marquee.y, width: marquee.w, height: marquee.h }} />
            )}
            {handleBox && !drag && tool === "select" && (
              <div className="pointer-events-none absolute outline outline-1 outline-st-accent"
                style={{ left: handleBox.x, top: handleBox.y, width: handleBox.w, height: handleBox.h, transform: handleBox.rotation ? `rotate(${handleBox.rotation}deg)` : undefined }}>
                {HANDLES.map((h) => (
                  <span key={h} role="presentation" data-handle={h}
                    onPointerDown={(e) => startTransform(e, h)}
                    className="pointer-events-auto absolute rounded-chip bg-st-surface outline outline-1 outline-st-accent"
                    style={{ ...handlePos(h), width: 8 / view.zoom, height: 8 / view.zoom, margin: -4 / view.zoom, cursor: `${h}-resize` }} />
                ))}
                <span role="presentation" data-handle="rotate" title="Rotate (Shift snaps 15°)"
                  onPointerDown={(e) => startTransform(e, "rotate")}
                  className="pointer-events-auto absolute left-1/2 cursor-grab rounded-chip bg-st-accent"
                  style={{ top: -24 / view.zoom, width: 8 / view.zoom, height: 8 / view.zoom, marginLeft: -4 / view.zoom }} />
              </div>
            )}
          </div>
          <div className="pointer-events-none absolute left-2 top-2 z-sticky flex flex-col gap-1" aria-live="polite">
            {running && <p className="rounded-chip bg-st-surface px-2 text-micro text-ink-2 shadow-st-hairline">Agent is editing…</p>}
            {tool !== "select" && tool !== "hand" && <p className="rounded-chip bg-st-surface px-2 text-micro text-ink-2 shadow-st-hairline">Drag to draw a {tool}, or click to place it. Escape cancels.</p>}
          </div>
          {!hist.doc.frames.length && (
            <p className="pointer-events-none absolute inset-0 flex items-center justify-center text-ui text-ink-3">
              Right-click for shapes, pick a tool above, or let the agent design a pricing section.
            </p>
          )}
        </div>

        {/* Right-click menu */}
        {menu && (
          <div className="fixed inset-0 z-modal" role="presentation" onPointerDown={() => setMenu(null)} onContextMenu={(e) => { e.preventDefault(); setMenu(null); }}>
            <div role="menu" aria-label="Canvas actions"
              onPointerDown={(e) => e.stopPropagation()}
              className="absolute flex w-44 flex-col rounded-card bg-st-surface p-1 shadow-st-popover"
              style={{ left: Math.min(menu.sx, window.innerWidth - 190), top: Math.min(menu.sy, window.innerHeight - 260) }}>
              {CREATE_ITEMS.map(({ tool: t, label }) => (
                <button key={t} type="button" role="menuitem" onClick={() => createAt(t)}
                  className="flex h-8 items-center rounded-control px-2 text-left text-ui text-ink-2 transition-colors duration-micro hover:bg-hover hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-st-focus-ring">
                  Add {label.toLowerCase()}
                </button>
              ))}
              <span className="my-1 h-px bg-line" aria-hidden />
              <button type="button" role="menuitem" disabled={!selected}
                onClick={() => { if (selected) apply("Duplicate", [{ op: "create_tree", node: toInput(selected) }]); setMenu(null); }}
                className="flex h-8 items-center rounded-control px-2 text-left text-ui text-ink-2 transition-colors duration-micro hover:bg-hover hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-st-focus-ring disabled:pointer-events-none disabled:opacity-50">
                Duplicate
              </button>
              <button type="button" role="menuitem" disabled={!selected}
                onClick={() => { if (selected) { apply("Delete", [{ op: "delete", id: selected.id }]); setSel(undefined); } setMenu(null); }}
                className="flex h-8 items-center rounded-control px-2 text-left text-ui text-ink-2 transition-colors duration-micro hover:bg-hover hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-st-focus-ring disabled:pointer-events-none disabled:opacity-50">
                Delete
              </button>
            </div>
          </div>
        )}

        {/* Properties */}
        {propsOpen && (
          <aside className="flex w-64 shrink-0 flex-col gap-3 overflow-y-auto rounded-control bg-st-surface p-3 shadow-st-hairline" aria-label="Properties">
            <span className="text-micro font-medium text-ink-2">Properties</span>
            {selRects.length > 1 && (
              <div className="flex flex-col gap-1" role="toolbar" aria-label="Align selection">
                <span className="text-micro text-ink-3">{selRects.length} selected · Align</span>
                <div className="flex flex-wrap gap-1">
                  {ALIGN_BUTTONS.map(([mode, Icon, label]) => (
                    <Btn key={mode} variant="icon" aria-label={label} title={label}
                      disabled={(mode === "hdistribute" || mode === "vdistribute") && selRects.length < 3}
                      onClick={() => apply(label, alignOps(selRects, mode))}><Icon className="size-4" aria-hidden /></Btn>
                  ))}
                </div>
              </div>
            )}
            {selected ? (
              <div className="flex flex-col gap-3 text-micro text-ink-2">
                <label className="flex flex-col gap-1"><span className="text-micro text-ink-3">Name</span>
                  <input className={inputClass} value={selected.name}
                    onChange={(e) => updateSel("Rename", { name: e.target.value })} />
                </label>
                {selected.text && (
                  <>
                    <label className="flex flex-col gap-1"><span className="text-micro text-ink-3">Text</span>
                      <input className={inputClass} value={selected.text.value}
                        onChange={(e) => updateSel("Edit text", { text: { ...selected.text!, value: e.target.value } })} />
                    </label>
                    <TokenSelect label="Text size" value={leaf(selected.text.sizeToken)} options={sizeKeys}
                      onChange={(v) => updateSel("Change text size", { text: { ...selected.text!, sizeToken: { token: `type.size.${v}` } } })} />
                    <TokenSelect label="Font" value={leaf(selected.text.fontToken)} options={familyKeys}
                      onChange={(v) => updateSel("Change font", { text: { ...selected.text!, fontToken: { token: `type.family.${v}` } } })} />
                  </>
                )}
                <TokenSelect label="Fill" value={isColorRef(selected.fill) ? leaf(selected.fill) : "none"} options={colorKeys} noneLabel="none"
                  onChange={(v) => updateSel("Change fill", { fill: v === "none" ? "none" : `color.${v}` })} />
                <TokenSelect label="Stroke" value={selected.stroke === "none" ? "none" : leaf(selected.stroke)} options={colorKeys} noneLabel="none"
                  onChange={(v) => updateSel("Change stroke", { stroke: v === "none" ? "none" : `color.${v}` })} />
                <TokenSelect label="Radius" value={leaf(selected.radius)} options={radiusKeys}
                  onChange={(v) => updateSel("Change radius", { radius: v })} />
                <TokenSelect label="Shadow" value={selected.shadow && selected.shadow !== "none" ? leaf(selected.shadow) : "none"} options={shadowKeys} noneLabel="none"
                  onChange={(v) => updateSel("Change shadow", { shadow: v === "none" ? "none" : `shadow.${v}` })} />
                <div className="grid grid-cols-2 gap-2">
                  <NumberField label="X" value={selected.x} onCommit={(v) => updateSel("Move", { x: snap(v) })} />
                  <NumberField label="Y" value={selected.y} onCommit={(v) => updateSel("Move", { y: snap(v) })} />
                  <NumberField label="Width" value={selected.w} onCommit={(v) => updateSel("Resize", { w: Math.max(0, snap(v)) })} />
                  <NumberField label="Height" value={selected.h} onCommit={(v) => updateSel("Resize", { h: Math.max(0, snap(v)) })} />
                  <NumberField label="Rotation" value={selected.rotation} onCommit={(v) => updateSel("Rotate", { rotation: ((v % 360) + 360) % 360 })} />
                </div>
                <div className="flex flex-col gap-2 border-t border-line pt-2">
                  <span className="text-micro font-medium text-ink-2">Layout & spacing</span>
                  <TokenSelect label="Direction" value={ly?.mode ?? "none"} options={["row", "col"]} noneLabel="none"
                    onChange={(v) => updateSel("Change layout", { layout: { ...(ly ?? { gap: { token: "space.2" }, padding: { token: "space.0" }, align: "start" as const }), mode: v as "none" | "row" | "col" } })} />
                  {ly && ly.mode !== "none" && (
                    <TokenSelect label="Align" value={ly.align} options={["start", "center", "end", "stretch"]}
                      onChange={(v) => updateSel("Change align", { layout: { ...ly, align: v as "start" | "center" | "end" | "stretch" } })} />
                  )}
                  {ly && (
                    <>
                      <TokenSelect label="Gap" value={leaf(ly.gap)} options={spaceKeys} onChange={(v) => updateSel("Change gap", { gap: v })} />
                      <TokenSelect label="Padding" value={leaf(ly.padding)} options={spaceKeys} onChange={(v) => updateSel("Change padding", { padding: v })} />
                      <TokenSelect label="Margin" value={ly.margin ? leaf(ly.margin) : "0"} options={spaceKeys} onChange={(v) => updateSel("Change margin", { margin: v })} />
                    </>
                  )}
                  {!ly && <span className="text-micro text-ink-3">Pick a direction to enable spacing controls.</span>}
                </div>
              </div>
            ) : <span className="text-micro text-ink-3">Select a layer</span>}
            {log.length > 0 && (
              <div className="flex flex-col gap-2 border-t border-line pt-2">
                <span className="text-micro font-medium text-ink-2">Agent steps</span>
                {log.map((e, i) => (
                  <div key={i} className="flex flex-col gap-1 text-micro">
                    <span className="text-ink">{e.label} <Pill tone={e.result.ok ? "ok" : "bad"}>{e.result.ok ? `+${e.result.touched.length}` : e.result.error?.code}</Pill></span>
                    <span className="text-ink-3">{e.note}</span>
                    {e.result.snapped.map((s) => <span key={s} className="text-ink-2">Snapped {s}</span>)}
                  </div>
                ))}
              </div>
            )}
          </aside>
        )}
      </div>
    </div>
  );
}
