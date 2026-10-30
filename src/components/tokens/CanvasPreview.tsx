import { useEffect, useMemo, useRef, useState, type CSSProperties, type DragEvent, type PointerEvent } from "react";
import { motion } from "framer-motion";
import {
  ArrowLeft, Bot, ChevronRight, Circle, Copy, Download, Frame, MousePointer2, PanelLeft, PanelRight,
  Plus, Redo2, RotateCcw, Square, Trash2, Type, Undo2,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { defaultDoc } from "@/lib/design/library/builtins";
import { colorOf } from "@/lib/design/library/validate";
import { motion as motionTokens } from "@/lib/design/tokens";
import type { SceneNode, TokenRef } from "@/lib/studio/scene";
import { commit, createHistory, redo, undo, type BatchResult, type Command, type History, type NodeInput } from "@/lib/studio/canvas-doc";
import { pricingScript } from "@/lib/studio/mock-design-agent";
import { exportForAI } from "@/lib/studio/export-for-ai";
import { Btn, Pill, inputClass } from "./parts";

const tokens = defaultDoc();
const leaf = (r: TokenRef) => r.token.split(".").slice(r.token.startsWith("type.") ? 2 : 1).join(".");
const isDark = () => typeof document !== "undefined" && document.documentElement.classList.contains("dark");

type Tool = "select" | "frame" | "rect" | "ellipse" | "text";

const TOOLS: { id: Tool; label: string; icon: typeof Frame }[] = [
  { id: "select", label: "Select / move", icon: MousePointer2 },
  { id: "frame", label: "Frame", icon: Frame },
  { id: "rect", label: "Rectangle", icon: Square },
  { id: "ellipse", label: "Ellipse", icon: Circle },
  { id: "text", label: "Text", icon: Type },
];

function toolNode(tool: Exclude<Tool, "select">, x: number, y: number): NodeInput {
  const base = { x, y };
  if (tool === "text") return { ...base, type: "text", name: "Text", fill: "ink", text: { value: "Text", fontToken: { token: "type.family.sans" }, sizeToken: { token: "type.size.ui" } } };
  if (tool === "ellipse") return { ...base, type: "ellipse", name: "Ellipse", w: 120, h: 120, fill: "accent", radius: "pill" };
  if (tool === "rect") return { ...base, type: "rect", name: "Rectangle", w: 160, h: 100, fill: "surface", stroke: "line", radius: "card" };
  return {
    ...base, type: "frame", name: "Frame", w: 320, fill: "surface", stroke: "line", radius: "card", gap: "3", padding: "6",
    children: [{ type: "text", name: "Frame / Title", fill: "ink", text: { value: "New frame", fontToken: { token: "type.family.sans" }, sizeToken: { token: "type.size.h3" } } }],
  };
}

/** Serializes a node back to a NodeInput so it can be duplicated through create_tree. */
function toInput(n: SceneNode): NodeInput {
  return {
    type: n.type, name: `${n.name} copy`, x: n.x + 12, y: n.y + 12, w: n.w, h: n.h,
    fill: n.fill, stroke: n.stroke, radius: n.radius, text: n.text,
    layout: n.layout, gap: n.layout?.gap, padding: n.layout?.padding, margin: n.layout?.margin,
    children: n.children.map(toInput),
  };
}

function nodeStyle(n: SceneNode): CSSProperties {
  const mode = isDark() ? "dark" : "light";
  const s: CSSProperties = {
    borderRadius: n.type === "ellipse" ? "50%" : Number(tokens.radius[leaf(n.radius)]?.value ?? 0),
    transform: n.x || n.y ? `translate(${n.x}px, ${n.y}px)` : undefined,
  };
  if (n.type === "text") {
    if (n.fill !== "none") s.color = colorOf(tokens, leaf(n.fill), mode);
    const size = n.text && tokens.type.size[leaf(n.text.sizeToken)]?.value;
    if (size) { s.fontSize = size.size; s.lineHeight = `${size.lineHeight}px`; }
    return s;
  }
  if (n.fill !== "none") s.background = colorOf(tokens, leaf(n.fill), mode);
  if (n.stroke !== "none") s.boxShadow = `inset 0 0 0 1px ${colorOf(tokens, leaf(n.stroke), mode)}`;
  if (n.w && n.type !== "text") s.width = n.w;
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
            <motion.span animate={{ rotate: expanded ? 90 : 0 }} transition={{ type: "spring", stiffness: 460, damping: 36 }}>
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

function NodeView({ n, sel, hot, drag, onSelect, onDragStart }: {
  n: SceneNode; sel?: string; hot: Set<string>; drag: DragState | null;
  onSelect: (id: string) => void; onDragStart: (e: PointerEvent, n: SceneNode) => void;
}) {
  const El = n.type === "text" ? "p" : "div";
  const style = nodeStyle(n);
  if (drag?.id === n.id) style.transform = `translate(${drag.baseX + drag.dx}px, ${drag.baseY + drag.dy}px)`;
  return (
    <El style={style} onClick={(e) => { e.stopPropagation(); onSelect(n.id); }}
      onPointerDown={(e) => onDragStart(e, n)}
      className={cn("relative cursor-default outline-offset-2 transition-colors duration-micro",
        sel === n.id ? "outline outline-2 outline-st-accent" : hot.has(n.id) ? "outline outline-1 outline-green" : "outline-none")}>
      {n.text?.value}
      {n.children.map((c) => <NodeView key={c.id} n={c} sel={sel} hot={hot} drag={drag} onSelect={onSelect} onDragStart={onDragStart} />)}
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

/* ---------- Editor ---------- */

/** Internal builder preview of the design canvas. Not public. */
export function CanvasPreview({ onBack }: { onBack?: () => void }) {
  const [hist, setHist] = useState<History>(EMPTY);
  const histRef = useRef(hist); histRef.current = hist;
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
  const canvasRef = useRef<HTMLDivElement>(null);
  const selected = useMemo(() => find(hist.doc.frames, sel), [hist, sel]);

  const apply = (label: string, ops: Command[], ifRevision?: number) => {
    const { history, result } = commit(histRef.current, tokens, label, ops, ifRevision);
    histRef.current = history; setHist(history);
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

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!(e.metaKey || e.ctrlKey)) return;
      if (e.key.toLowerCase() === "z") { e.preventDefault(); setHist((h) => (e.shiftKey ? redo(h) : undo(h))); }
      if (e.key.toLowerCase() === "d" && selected) { e.preventDefault(); apply("Duplicate", [{ op: "create_tree", node: toInput(selected) }]); }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [selected]);

  /* Drag to move: updates x/y live, commits one batch on release. */
  const onDragStart = (e: PointerEvent, n: SceneNode) => {
    if (tool !== "select" || e.button !== 0) return;
    e.stopPropagation();
    setSel(n.id);
    setDrag({ id: n.id, startX: e.clientX, startY: e.clientY, baseX: n.x, baseY: n.y, dx: 0, dy: 0 });
  };
  useEffect(() => {
    if (!drag) return;
    const move = (e: globalThis.PointerEvent) => setDrag((d) => d && { ...d, dx: e.clientX - d.startX, dy: e.clientY - d.startY });
    const up = () => setDrag((d) => {
      if (d && (d.dx || d.dy)) apply("Move", [{ op: "update", id: d.id, set: { x: d.baseX + d.dx, y: d.baseY + d.dy } }]);
      return null;
    });
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
    return () => { window.removeEventListener("pointermove", move); window.removeEventListener("pointerup", up); };
  }, [drag !== null]); // eslint-disable-line react-hooks/exhaustive-deps

  const canvasPoint = (clientX: number, clientY: number) => {
    const r = canvasRef.current?.getBoundingClientRect();
    return { x: Math.round(clientX - (r?.left ?? 0) - 24), y: Math.round(clientY - (r?.top ?? 0) - 24) };
  };
  const placeTool = (clientX: number, clientY: number, forced?: Exclude<Tool, "select">) => {
    const t = forced ?? tool;
    if (t === "select") return;
    const { x, y } = canvasPoint(clientX, clientY);
    const r = apply(`Add ${t}`, [{ op: "create_tree", node: toolNode(t, x, y) }]);
    if (r.ok) { setSel(r.touched[0]); setTool("select"); }
  };
  const onCanvasDrop = (e: DragEvent) => {
    const t = e.dataTransfer.getData("application/x-promptly-tool") as Exclude<Tool, "select">;
    if (!t) return;
    e.preventDefault();
    placeTool(e.clientX, e.clientY, t);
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

  const ly = selected?.layout;

  return (
    <div className="flex h-full min-h-0 flex-col gap-2">
      {/* Top bar: document + advanced tools */}
      <div className="flex flex-wrap items-center gap-2 rounded-control bg-st-surface p-2 shadow-st-hairline">
        {onBack && <Btn variant="ghost" onClick={onBack} aria-label="Back"><ArrowLeft className="size-4" aria-hidden />Back</Btn>}
        <Pill tone="accent">Builder preview</Pill>
        <span className="text-micro text-ink-3">{hist.doc.name} · rev {hist.doc.revision}</span>
        <div className="ml-auto flex flex-wrap items-center gap-2">
          <Btn variant="icon" onClick={() => setLayersOpen((v) => !v)} aria-label={layersOpen ? "Hide layers panel" : "Show layers panel"} aria-pressed={layersOpen}><PanelLeft className="size-4" /></Btn>
          <Btn variant="icon" onClick={() => setPropsOpen((v) => !v)} aria-label={propsOpen ? "Hide properties panel" : "Show properties panel"} aria-pressed={propsOpen}><PanelRight className="size-4" /></Btn>
          <Btn variant="outline" onClick={() => setHist(undo)} disabled={!hist.past.length} aria-label="Undo"><Undo2 className="size-4" /></Btn>
          <Btn variant="outline" onClick={() => setHist(redo)} disabled={!hist.future.length} aria-label="Redo"><Redo2 className="size-4" /></Btn>
          <Btn variant="outline" onClick={() => apply("Add frame", [{ op: "create_tree", node: toolNode("frame", 24 + hist.doc.frames.length * 24, 24 + hist.doc.frames.length * 24) }])} disabled={running}><Plus className="size-4" aria-hidden />Frame</Btn>
          <Btn variant="outline" onClick={() => { setHist(EMPTY()); setLog([]); setSel(undefined); }} disabled={running} aria-label="Reset canvas"><RotateCcw className="size-4" /></Btn>
          <Btn variant="outline" onClick={doExport} aria-label="Export scene JSON"><Download className="size-4" aria-hidden />{exported ? "Exported" : "Export"}</Btn>
          {running
            ? <Btn variant="outline" onClick={() => { stopRef.current = true; }}><Square className="size-4" aria-hidden />Stop</Btn>
            : <Btn variant="primary" onClick={runAgent}><Bot className="size-4" aria-hidden />Design a pricing section</Btn>}
        </div>
      </div>

      <div className="flex min-h-0 flex-1 gap-2">
        {/* Layers */}
        {layersOpen && (
          <aside className="flex w-52 shrink-0 flex-col gap-1 overflow-y-auto rounded-control bg-st-surface p-2 shadow-st-hairline" aria-label="Layers">
            <span className="text-micro font-medium text-ink-2">Layers</span>
            {hist.doc.frames.length
              ? hist.doc.frames.map((f) => <LayerRow key={f.id} n={f} depth={0} sel={sel} open={open} onToggle={(id) => setOpen((o) => ({ ...o, [id]: !(o[id] ?? true) }))} onSelect={setSel} />)
              : <span className="text-micro text-ink-3">Empty</span>}
          </aside>
        )}

        {/* Canvas */}
        <div ref={canvasRef} className="relative min-h-0 flex-1 overflow-auto rounded-control bg-canvas p-6" role="presentation"
          onClick={(e) => { if (tool === "select") setSel(undefined); else placeTool(e.clientX, e.clientY); }}
          onKeyDown={(e) => e.key === "Escape" && setSel(undefined)}
          onDragOver={(e) => e.preventDefault()} onDrop={onCanvasDrop}>
          {running && <p className="mb-3 text-micro text-ink-2" aria-live="polite">Agent is editing…</p>}
          {tool !== "select" && <p className="mb-3 text-micro text-ink-2" aria-live="polite">Click the canvas to place a {tool}, or press Escape to cancel.</p>}
          <div className="relative flex flex-col gap-6">
            {hist.doc.frames.map((f) => <NodeView key={f.id} n={f} sel={sel} hot={hot} drag={drag} onSelect={setSel} onDragStart={onDragStart} />)}
          </div>
          {!hist.doc.frames.length && <p className="text-ui text-ink-3">Pick a tool below and click to place it, or let the agent design a pricing section.</p>}

          {/* Bottom toolbar: quick tools */}
          <div className="sticky bottom-2 left-1/2 mt-6 flex w-fit translate-x-[-50%] items-center gap-1 rounded-control bg-st-surface p-1 shadow-st-popover" role="toolbar" aria-label="Quick tools" style={{ transform: "translateX(0)", marginInline: "auto" }}>
            {TOOLS.map(({ id, label, icon: Icon }) => (
              <button key={id} type="button" aria-label={label} aria-pressed={tool === id} title={`${label} (click, or drag onto the canvas)`}
                draggable={id !== "select"}
                onDragStart={(e) => e.dataTransfer.setData("application/x-promptly-tool", id)}
                onClick={() => setTool(id)}
                onKeyDown={(e) => e.key === "Escape" && setTool("select")}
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
          </div>
        </div>

        {/* Properties */}
        {propsOpen && (
          <aside className="flex w-64 shrink-0 flex-col gap-3 overflow-y-auto rounded-control bg-st-surface p-3 shadow-st-hairline" aria-label="Properties">
            <span className="text-micro font-medium text-ink-2">Properties</span>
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
                  </>
                )}
                <TokenSelect label="Fill" value={selected.fill === "none" ? "none" : leaf(selected.fill)} options={colorKeys} noneLabel="none"
                  onChange={(v) => updateSel("Change fill", { fill: v === "none" ? "none" : `color.${v}` })} />
                <TokenSelect label="Stroke" value={selected.stroke === "none" ? "none" : leaf(selected.stroke)} options={colorKeys} noneLabel="none"
                  onChange={(v) => updateSel("Change stroke", { stroke: v === "none" ? "none" : `color.${v}` })} />
                <TokenSelect label="Radius" value={leaf(selected.radius)} options={radiusKeys}
                  onChange={(v) => updateSel("Change radius", { radius: v })} />
                <div className="grid grid-cols-2 gap-2">
                  <NumberField label="X" value={selected.x} onCommit={(v) => updateSel("Move", { x: v })} />
                  <NumberField label="Y" value={selected.y} onCommit={(v) => updateSel("Move", { y: v })} />
                  <NumberField label="Width" value={selected.w} onCommit={(v) => updateSel("Resize", { w: Math.max(0, v) })} />
                  <NumberField label="Height" value={selected.h} onCommit={(v) => updateSel("Resize", { h: Math.max(0, v) })} />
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
