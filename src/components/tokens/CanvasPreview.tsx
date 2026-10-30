import { useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { ArrowLeft, Bot, Plus, Redo2, RotateCcw, Square, Undo2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { defaultDoc } from "@/lib/design/library/builtins";
import { colorOf } from "@/lib/design/library/validate";
import { motion as motionTokens } from "@/lib/design/tokens";
import type { SceneNode, TokenRef } from "@/lib/studio/scene";
import { commit, createHistory, redo, undo, type BatchResult, type History } from "@/lib/studio/canvas-doc";
import { pricingScript } from "@/lib/studio/mock-design-agent";
import { Btn, Pill } from "./parts";

const tokens = defaultDoc();
const leaf = (r: TokenRef) => r.token.split(".").slice(r.token.startsWith("type.") ? 2 : 1).join(".");
const isDark = () => typeof document !== "undefined" && document.documentElement.classList.contains("dark");

function nodeStyle(n: SceneNode): CSSProperties {
  const mode = isDark() ? "dark" : "light";
  const s: CSSProperties = { borderRadius: Number(tokens.radius[leaf(n.radius)]?.value ?? 0) };
  if (n.type === "text") {
    if (n.fill !== "none") s.color = colorOf(tokens, leaf(n.fill), mode);
    const size = n.text && tokens.type.size[leaf(n.text.sizeToken)]?.value;
    if (size) { s.fontSize = size.size; s.lineHeight = `${size.lineHeight}px`; }
    return s;
  }
  if (n.fill !== "none") s.background = colorOf(tokens, leaf(n.fill), mode);
  if (n.stroke !== "none") s.boxShadow = `inset 0 0 0 1px ${colorOf(tokens, leaf(n.stroke), mode)}`;
  if (n.w && n.type === "frame") s.width = n.w;
  if (n.layout && n.layout.mode !== "none") {
    s.display = "flex"; s.flexDirection = n.layout.mode === "row" ? "row" : "column";
    s.gap = Number(tokens.space[leaf(n.layout.gap)]?.value ?? 0);
    s.padding = Number(tokens.space[leaf(n.layout.padding)]?.value ?? 0);
    s.alignItems = n.layout.align === "start" ? "flex-start" : n.layout.align === "end" ? "flex-end" : n.layout.align;
  }
  return s;
}

function NodeView({ n, sel, hot, onSelect }: { n: SceneNode; sel?: string; hot: Set<string>; onSelect: (id: string) => void }) {
  const El = n.type === "text" ? "p" : "div";
  return (
    <El style={nodeStyle(n)} onClick={(e) => { e.stopPropagation(); onSelect(n.id); }}
      className={cn("relative cursor-default outline-offset-2 transition-colors duration-micro",
        sel === n.id ? "outline outline-2 outline-st-accent" : hot.has(n.id) ? "outline outline-1 outline-green" : "outline-none")}>
      {n.text?.value}
      {n.children.map((c) => <NodeView key={c.id} n={c} sel={sel} hot={hot} onSelect={onSelect} />)}
    </El>
  );
}

function Layers({ nodes, depth = 0, sel, onSelect }: { nodes: SceneNode[]; depth?: number; sel?: string; onSelect: (id: string) => void }) {
  return <>{nodes.map((n) => (
    <div key={n.id}>
      <button type="button" onClick={() => onSelect(n.id)} style={{ paddingLeft: depth * 10 + 4 }}
        className={cn("block w-full truncate rounded-chip py-1 text-left text-micro", sel === n.id ? "bg-hover text-ink" : "text-ink-2 hover:bg-hover")}>{n.name}</button>
      <Layers nodes={n.children} depth={depth + 1} sel={sel} onSelect={onSelect} />
    </div>
  ))}</>;
}

const find = (nodes: SceneNode[], id?: string): SceneNode | undefined => {
  for (const n of nodes) { if (n.id === id) return n; const r = find(n.children, id); if (r) return r; }
};

const EMPTY = () => createHistory({ name: "Untitled design", revision: 0, frames: [] });

/** Internal builder preview of the design canvas. Not public. */
export function CanvasPreview({ onBack }: { onBack?: () => void }) {
  const [hist, setHist] = useState<History>(EMPTY);
  const histRef = useRef(hist); histRef.current = hist;
  const [sel, setSel] = useState<string>();
  const [hot, setHot] = useState<Set<string>>(new Set());
  const [log, setLog] = useState<{ label: string; note: string; result: BatchResult }[]>([]);
  const [running, setRunning] = useState(false);
  const stopRef = useRef(false);
  const selected = useMemo(() => find(hist.doc.frames, sel), [hist, sel]);

  const apply = (label: string, ops: Parameters<typeof commit>[3], ifRevision?: number) => {
    const { history, result } = commit(histRef.current, tokens, label, ops, ifRevision);
    histRef.current = history; setHist(history);
    if (result.ok) setHot(new Set(result.touched));
    return result;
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
  const fixParents = (o: ReturnType<typeof pricingScript>[number]["ops"][number]) =>
    o.op === "create_tree" && o.parent ? { ...o, parent: idMapRef.current[o.parent] ?? o.parent } : o;

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!(e.metaKey || e.ctrlKey) || e.key.toLowerCase() !== "z") return;
      e.preventDefault(); setHist((h) => (e.shiftKey ? redo(h) : undo(h)));
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const addFrame = () => apply("Add frame", [{ op: "create_tree", node: { type: "frame", name: `Frame ${hist.doc.frames.length + 1}`, w: 320, fill: "surface", stroke: "line", radius: "card", gap: "3", padding: "6",
    children: [{ type: "text", name: "Frame / Title", fill: "ink", text: { value: "New frame", fontToken: { token: "type.family.sans" }, sizeToken: { token: "type.size.h3" } } }] } }]);

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-2">
        {onBack && <Btn variant="ghost" onClick={onBack}><ArrowLeft className="size-4" aria-hidden />Back</Btn>}
        <Pill tone="accent">Builder preview</Pill>
        <span className="text-micro text-ink-3">Internal only · rev {hist.doc.revision}</span>
        <div className="ml-auto flex flex-wrap gap-2">
          <Btn variant="outline" onClick={() => setHist(undo)} disabled={!hist.past.length} aria-label="Undo"><Undo2 className="size-4" /></Btn>
          <Btn variant="outline" onClick={() => setHist(redo)} disabled={!hist.future.length} aria-label="Redo"><Redo2 className="size-4" /></Btn>
          <Btn variant="outline" onClick={addFrame} disabled={running}><Plus className="size-4" aria-hidden />Frame</Btn>
          <Btn variant="outline" onClick={() => { setHist(EMPTY()); setLog([]); setSel(undefined); }} disabled={running} aria-label="Reset"><RotateCcw className="size-4" /></Btn>
          {running
            ? <Btn variant="outline" onClick={() => { stopRef.current = true; }}><Square className="size-4" aria-hidden />Stop</Btn>
            : <Btn variant="primary" onClick={runAgent}><Bot className="size-4" aria-hidden />Design a pricing section</Btn>}
        </div>
      </div>

      <div className="grid min-h-0 gap-3 lg:grid-cols-5">
        <aside className="flex flex-col gap-1 lg:col-span-1 rounded-control bg-st-surface p-2 shadow-st-hairline">
          <span className="text-micro font-medium text-ink-2">Layers</span>
          {hist.doc.frames.length ? <Layers nodes={hist.doc.frames} sel={sel} onSelect={setSel} /> : <span className="text-micro text-ink-3">Empty</span>}
        </aside>
        <div className="min-h-96 overflow-auto rounded-control bg-canvas p-6 lg:col-span-3" role="presentation" onClick={() => setSel(undefined)} onKeyDown={(e) => e.key === "Escape" && setSel(undefined)}>
          {running && <p className="mb-3 text-micro text-ink-2" aria-live="polite">Agent is editing…</p>}
          <div className="flex flex-col gap-6">
            {hist.doc.frames.map((f) => <NodeView key={f.id} n={f} sel={sel} hot={hot} onSelect={setSel} />)}
          </div>
          {!hist.doc.frames.length && <p className="text-ui text-ink-3">Add a frame or let the agent design a pricing section.</p>}
        </div>
        <aside className="flex flex-col gap-3 rounded-control bg-st-surface p-2 shadow-st-hairline">
          <span className="text-micro font-medium text-ink-2">Properties</span>
          {selected ? (
            <div className="flex flex-col gap-2 text-micro text-ink-2">
              <label className="flex flex-col gap-1">Name
                <input className="rounded-chip bg-inset px-2 py-1 text-ink" value={selected.name}
                  onChange={(e) => apply("Rename", [{ op: "update", id: selected.id, set: { name: e.target.value } }])} />
              </label>
              {selected.text && (
                <label className="flex flex-col gap-1">Text
                  <input className="rounded-chip bg-inset px-2 py-1 text-ink" value={selected.text.value}
                    onChange={(e) => apply("Edit text", [{ op: "update", id: selected.id, set: { text: { ...selected.text!, value: e.target.value } } }])} />
                </label>
              )}
              <label className="flex flex-col gap-1">Fill token
                <select className="rounded-chip bg-inset px-2 py-1 text-ink" value={selected.fill === "none" ? "none" : leaf(selected.fill)}
                  onChange={(e) => apply("Change fill", [{ op: "update", id: selected.id, set: { fill: e.target.value === "none" ? "none" : `color.${e.target.value}` } }])}>
                  <option value="none">none</option>
                  {Object.keys(tokens.color).map((c) => <option key={c} value={c}>{c}</option>)}
                </select>
              </label>
              <span>Radius: {leaf(selected.radius)}</span>
              {selected.layout && <span>Layout: {selected.layout.mode} · gap {leaf(selected.layout.gap)} · pad {leaf(selected.layout.padding)}</span>}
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
      </div>
    </div>
  );
}
