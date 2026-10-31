/**
 * Pure design-canvas document engine (builder preview).
 * One atomic batch per `applyBatch` call = one undo step. Raw hex colors and
 * pixel spacing are snapped to the nearest token and reported; unknown tokens
 * fail with TOKEN_UNKNOWN; a stale `ifRevision` fails with CONFLICT.
 */
import type { Fill, SceneNode, TokenRef } from "./scene";
import { AGENT_ALPHA_STEPS, gradientDefSchema } from "./scene";
import type { TokenDoc } from "@/lib/design/library/types";
import { colorOf } from "@/lib/design/library/validate";
import { isValidHex, normalizeColor } from "@/lib/design/library/color";
import { MacroError, expandApplyPreset, expandTidy, type TidyDensity, type TidyMode } from "./presets";

export interface CanvasDoc {
  name: string;
  revision: number;
  frames: SceneNode[];
  /** Current schema version is 2; v1 documents (absent) migrate on commit. */
  schemaVersion?: number;
  meta?: { ignores: { rule: string; nodeId: string }[] };
}

export const SCHEMA_VERSION = 2;

/** Migrates a v1 document to v2 in place-free form; no data loss. */
export function migrateDocument(doc: CanvasDoc): CanvasDoc {
  if (doc.schemaVersion === SCHEMA_VERSION && doc.meta) return doc;
  return {
    ...doc,
    schemaVersion: SCHEMA_VERSION,
    meta: { ignores: doc.meta?.ignores ?? [] },
    frames: doc.frames.map(migrateNode),
  };
}

const migrateNode = (n: SceneNode): SceneNode => ({
  ...n,
  fill: (n.fill as Fill | null) ?? "none",
  children: n.children.map(migrateNode),
});

/** Records a dismissed advisor suggestion in meta.ignores. */
export function addIgnore(doc: CanvasDoc, rule: string, nodeId: string): CanvasDoc {
  const d = migrateDocument(doc);
  if (d.meta!.ignores.some((i) => i.rule === rule && i.nodeId === nodeId)) return d;
  return { ...d, meta: { ignores: [...d.meta!.ignores, { rule, nodeId }] } };
}

export type NodeInput = Partial<Omit<SceneNode, "children" | "fill" | "stroke" | "radius" | "shadow">> & {
  type: SceneNode["type"]; name: string;
  fill?: Fill | string; stroke?: TokenRef | "none" | string; radius?: TokenRef | string; shadow?: TokenRef | "none" | string;
  gap?: string | number; padding?: string | number; margin?: string | number;
  children?: NodeInput[];
};

export type Command =
  | { op: "create_tree"; parent?: string; node: NodeInput }
  | { op: "update"; id: string; set: Partial<NodeInput> }
  | { op: "delete"; id: string }
  | { op: "apply_preset"; ids: string[]; presetId: string }
  | { op: "tidy"; ids: string[]; mode: TidyMode; density?: TidyDensity };

export interface BatchResult {
  ok: boolean; revision: number; touched: string[]; idMap: Record<string, string>;
  snapped: string[]; warnings: string[];
  error?: { code: "CONFLICT" | "TOKEN_UNKNOWN" | "NOT_FOUND" | "LIMIT" | "PRESET_UNKNOWN" | "WIDGET_UNKNOWN"; message: string; hint?: string; changedIds?: string[] };
}

export interface History { doc: CanvasDoc; past: { label: string; doc: CanvasDoc; touched: string[] }[]; future: { label: string; doc: CanvasDoc }[] }

export const MAX_OPS = 40;
export const MAX_TREE = 120;
export const MAX_NODES = 500;
export const MAX_WIDGETS = 60;

const hexToRgb = (h: string) => {
  const m = h.replace("#", "");
  const f = m.length === 3 ? m.split("").map((c) => c + c).join("") : m.slice(0, 6);
  return [0, 2, 4].map((i) => parseInt(f.slice(i, i + 2), 16));
};

export function nearestColor(tokens: TokenDoc, hex: string): string {
  const [r, g, b] = hexToRgb(hex);
  let best = "ink", dist = Infinity;
  for (const name of Object.keys(tokens.color)) {
    const v = colorOf(tokens, name, "light");
    if (!/^#[0-9a-f]{6}/i.test(v)) continue;
    const [r2, g2, b2] = hexToRgb(v);
    const d = (r - r2) ** 2 + (g - g2) ** 2 + (b - b2) ** 2;
    if (d < dist) { dist = d; best = name; }
  }
  return best;
}

export function nearestSpace(tokens: TokenDoc, px: number): string {
  let best = "0", dist = Infinity;
  for (const [k, t] of Object.entries(tokens.space)) {
    const d = Math.abs(Number(t.value) - px);
    if (d < dist) { dist = d; best = k; }
  }
  return best;
}

const nearestName = (names: string[], want: string) =>
  names.find((n) => n.startsWith(want.slice(0, 2))) ?? names[0];

class BatchError extends Error { constructor(public err: NonNullable<BatchResult["error"]>) { super(err.message); } }

function makeCtx(tokens: TokenDoc, existing: Set<string>) {
  const snapped: string[] = [];
  const warnings0: string[] = [];
  let n = 0;
  const newId = () => { let id: string; do { id = `n${Date.now().toString(36)}${(n++).toString(36)}`; } while (existing.has(id)); existing.add(id); return id; };

  const colorName = (v: string, field: string): TokenRef => {
    if (v.startsWith("#")) {
      const name = nearestColor(tokens, v);
      snapped.push(`${field} ${v} → color.${name}`);
      return { token: `color.${name}` };
    }
    const name = v.replace(/^color\./, "");
    if (!tokens.color[name]) throw new BatchError({ code: "TOKEN_UNKNOWN", message: `Unknown color token "${v}"`, hint: `Did you mean color.${nearestName(Object.keys(tokens.color), name)}?` });
    return { token: `color.${name}` };
  };

  const paint = (v: NodeInput["stroke"], field: string): TokenRef | "none" => {
    if (v === undefined || v === "none") return "none";
    return colorName(typeof v === "object" ? v.token : v, field);
  };

  /** fill accepts token colors (with alpha), raw colors and gradient refs. */
  const fillPaint = (v: NodeInput["fill"], field: string): Fill => {
    if (v === undefined || v === null || v === "none") return "none";
    if (typeof v === "string") return colorName(v, field);
    if ("raw" in v) {
      const hex = normalizeColor(v.raw);
      if (!hex || !isValidHex(hex)) throw new BatchError({ code: "TOKEN_UNKNOWN", message: `Unparseable raw color "${v.raw}" in ${field}` });
      warnings0.push(`${field} uses a raw color (off-system)`);
      return { raw: hex };
    }
    if ("gradient" in v) {
      if (!tokens.gradient?.[v.gradient]) throw new BatchError({ code: "TOKEN_UNKNOWN", message: `Unknown gradient token "${v.gradient}"`, hint: `Use one of ${Object.keys(tokens.gradient ?? {}).join(", ")}` });
      return { gradient: v.gradient };
    }
    if ("rawGradient" in v) {
      const parsed = gradientDefSchema.safeParse(v.rawGradient);
      if (!parsed.success) throw new BatchError({ code: "TOKEN_UNKNOWN", message: `Invalid raw gradient in ${field}: ${parsed.error.issues[0]?.message ?? "invalid"}` });
      warnings0.push(`${field} uses a raw gradient (off-system)`);
      return { rawGradient: parsed.data };
    }
    const cv = v as { token: string; alpha?: number };
    const ref = colorName(cv.token, field);
    if (cv.alpha === undefined) return ref;
    // Human steps are 0.05; the agent's coarser steps (0.04, 0.12, ...) also pass through.
    const onHumanStep = Math.abs(cv.alpha / 0.05 - Math.round(cv.alpha / 0.05)) < 1e-9;
    const onAgentStep = AGENT_ALPHA_STEPS.some((a) => Math.abs(a - cv.alpha!) < 1e-9);
    if (onHumanStep || onAgentStep) return { ...ref, alpha: cv.alpha };
    const step = Math.round(cv.alpha / 0.05) * 0.05;
    snapped.push(`${field} alpha ${cv.alpha} → ${step.toFixed(2)}`);
    return { ...ref, alpha: Number(step.toFixed(2)) };
  };
  const space = (v: string | number | undefined, field: string): TokenRef => {
    if (v === undefined) return { token: "space.0" };
    if (typeof v === "number" || /^\d+px$/.test(v)) {
      const px = typeof v === "number" ? v : parseInt(v, 10);
      const name = nearestSpace(tokens, px);
      snapped.push(`${field} ${px}px → space.${name}`);
      return { token: `space.${name}` };
    }
    const name = v.replace(/^space\./, "");
    if (!tokens.space[name]) throw new BatchError({ code: "TOKEN_UNKNOWN", message: `Unknown space token "${v}"`, hint: `Use one of ${Object.keys(tokens.space).join(", ")}` });
    return { token: `space.${name}` };
  };
  const shadow = (v: NodeInput["shadow"]): TokenRef | "none" => {
    if (v === undefined || v === "none") return "none";
    const name = (typeof v === "object" ? v.token : v).replace(/^shadow\./, "");
    if (!tokens.shadow[name]) throw new BatchError({ code: "TOKEN_UNKNOWN", message: `Unknown shadow token "${name}"`, hint: `Use one of ${Object.keys(tokens.shadow).join(", ")}` });
    return { token: `shadow.${name}` };
  };
  const radius = (v: NodeInput["radius"]): TokenRef => {
    if (v === undefined) return { token: "radius.control" };
    const name = (typeof v === "object" ? v.token : v).replace(/^radius\./, "");
    if (!tokens.radius[name]) throw new BatchError({ code: "TOKEN_UNKNOWN", message: `Unknown radius token "${name}"`, hint: `Did you mean radius.${nearestName(Object.keys(tokens.radius), name)}?` });
    return { token: `radius.${name}` };
  };

  const build = (input: NodeInput, idMap: Record<string, string>, touched: string[]): SceneNode => {
    const id = newId();
    if (input.id) idMap[input.id] = id;
    touched.push(id);
    const node: SceneNode = {
      id, type: input.type, name: input.name, x: input.x ?? 0, y: input.y ?? 0, w: input.w ?? 0, h: input.h ?? 0, rotation: 0,
      fill: fillPaint(input.fill, `${input.name}.fill`), stroke: paint(input.stroke, `${input.name}.stroke`), radius: radius(input.radius), shadow: shadow(input.shadow),
      text: input.text, widget: input.widget, children: [],
    };
    if (input.layout || input.gap !== undefined || input.padding !== undefined || input.margin !== undefined) {
      node.layout = {
        mode: input.layout?.mode ?? "col", align: input.layout?.align ?? "start",
        gap: input.layout?.gap ?? space(input.gap, `${input.name}.gap`),
        padding: input.layout?.padding ?? space(input.padding, `${input.name}.padding`),
        margin: input.margin !== undefined ? space(input.margin, `${input.name}.margin`) : input.layout?.margin,
      };
    }
    node.children = input.type === "widget" ? [] : (input.children ?? []).map((c) => build(c, idMap, touched));
    if (input.type === "widget" && !input.widget) throw new BatchError({ code: "WIDGET_UNKNOWN", message: `Widget node "${input.name}" needs a widget { widgetId, widgetVersion } payload.` });
    return node;
  };
  return { snapped, warnings0, build, paint, fillPaint, space, radius, shadow };
}

const count = (n: NodeInput): number => 1 + (n.children ?? []).reduce((s, c) => s + count(c), 0);
const countWhere = (n: NodeInput, pred: (n: NodeInput) => boolean): number =>
  (pred(n) ? 1 : 0) + (n.children ?? []).reduce((s, c) => s + countWhere(c, pred), 0);
const countNodes = (nodes: SceneNode[], pred: (n: SceneNode) => boolean): number =>
  nodes.reduce((s, n) => s + (pred(n) ? 1 : 0) + countNodes(n.children, pred), 0);

function findIn(nodes: SceneNode[], id: string): { node: SceneNode; list: SceneNode[] } | null {
  for (const n of nodes) {
    if (n.id === id) return { node: n, list: nodes };
    const r = findIn(n.children, id);
    if (r) return r;
  }
  return null;
}

export function allIds(nodes: SceneNode[], out = new Set<string>()) {
  for (const n of nodes) { out.add(n.id); allIds(n.children, out); }
  return out;
}

/** Applies one atomic batch. On any error the document is unchanged. */
export function applyBatch(doc: CanvasDoc, tokens: TokenDoc, ops: Command[], ifRevision?: number, changedSince: string[] = []): { doc: CanvasDoc; result: BatchResult } {
  const fail = (error: NonNullable<BatchResult["error"]>) => ({ doc, result: { ok: false, revision: doc.revision, touched: [], idMap: {}, snapped: [], warnings: [], error } });
  if (ifRevision !== undefined && ifRevision !== doc.revision)
    return fail({ code: "CONFLICT", message: `Document changed (revision ${ifRevision} → ${doc.revision}).`, hint: "Re-read the changed nodes, adapt, then retry with the new revision.", changedIds: changedSince });
  if (ops.length > MAX_OPS) return fail({ code: "LIMIT", message: `Max ${MAX_OPS} ops per batch.` });

  const next: CanvasDoc = structuredClone(migrateDocument(doc));
  const ctx = makeCtx(tokens, allIds(next.frames));
  const touched: string[] = [], idMap: Record<string, string> = {}, warnings: string[] = [];

  // Macro commands expand into plain update ops (still one atomic batch).
  let expanded: Command[];
  try {
    expanded = ops.flatMap((op): Command[] => {
      if (op.op === "apply_preset") return expandApplyPreset(op.ids, op.presetId, tokens);
      if (op.op === "tidy") return expandTidy(op.ids, op.mode, op.density, next.frames);
      return [op];
    });
  } catch (e) {
    if (e instanceof MacroError) return fail({ code: e.code, message: e.message });
    throw e;
  }

  try {
    for (const op of expanded) {
      if (op.op === "create_tree") {
        if (count(op.node) > MAX_TREE) throw new BatchError({ code: "LIMIT", message: `create_tree is capped at ${MAX_TREE} nodes.` });
        if (allIds(next.frames).size + count(op.node) > MAX_NODES) throw new BatchError({ code: "LIMIT", message: `Documents are capped at ${MAX_NODES} nodes.` });
        const widgetsIn = countWhere(op.node, (nd) => nd.type === "widget");
        if (widgetsIn && countNodes(next.frames, (nd) => nd.type === "widget") + widgetsIn > MAX_WIDGETS)
          throw new BatchError({ code: "LIMIT", message: `Documents are capped at ${MAX_WIDGETS} widgets.` });
        const node = ctx.build(op.node, idMap, touched);
        const parentId = op.parent && (idMap[op.parent] ?? op.parent);
        if (!parentId) next.frames.push(node);
        else {
          const p = findIn(next.frames, parentId);
          if (!p) throw new BatchError({ code: "NOT_FOUND", message: `Parent "${op.parent}" not found.` });
          p.node.children.push(node);
        }
      } else if (op.op === "update") {
        const id = idMap[op.id] ?? op.id;
        const f = findIn(next.frames, id);
        if (!f) throw new BatchError({ code: "NOT_FOUND", message: `Node "${op.id}" not found.` });
        const s = op.set;
        if (s.name !== undefined) f.node.name = s.name;
        if (s.text !== undefined) f.node.text = s.text;
        if (s.fill !== undefined) f.node.fill = ctx.fillPaint(s.fill, `${f.node.name}.fill`);
        if (s.widget !== undefined) f.node.widget = s.widget;
        if (s.stroke !== undefined) f.node.stroke = ctx.paint(s.stroke, `${f.node.name}.stroke`);
        if (s.radius !== undefined) f.node.radius = ctx.radius(s.radius);
        if (s.shadow !== undefined) f.node.shadow = ctx.shadow(s.shadow);
        if (s.rotation !== undefined) f.node.rotation = s.rotation;
        if (f.node.layout && s.gap !== undefined) f.node.layout.gap = ctx.space(s.gap, `${f.node.name}.gap`);
        if (f.node.layout && s.padding !== undefined) f.node.layout.padding = ctx.space(s.padding, `${f.node.name}.padding`);
        if (f.node.layout && s.margin !== undefined) f.node.layout.margin = ctx.space(s.margin, `${f.node.name}.margin`);
        if (s.layout?.mode !== undefined || s.layout?.align !== undefined) {
          f.node.layout = f.node.layout ?? { mode: "col", align: "start", gap: { token: "space.2" }, padding: { token: "space.0" } };
          if (s.layout.mode !== undefined) f.node.layout.mode = s.layout.mode;
          if (s.layout.align !== undefined) f.node.layout.align = s.layout.align;
        }
        for (const k of ["x", "y", "w", "h"] as const) if (s[k] !== undefined) f.node[k] = s[k]!;
        touched.push(id);
      } else if (op.op === "delete") {
        const id = idMap[op.id] ?? op.id;
        const f = findIn(next.frames, id);
        if (!f) throw new BatchError({ code: "NOT_FOUND", message: `Node "${op.id}" not found.` });
        f.list.splice(f.list.indexOf(f.node), 1);
        touched.push(id);
      }
    }
  } catch (e) {
    if (e instanceof BatchError) return fail(e.err);
    throw e;
  }
  next.revision = doc.revision + 1;
  if (ctx.snapped.length) warnings.push(`${ctx.snapped.length} value(s) snapped to tokens`);
  warnings.push(...ctx.warnings0);
  return { doc: next, result: { ok: true, revision: next.revision, touched, idMap, snapped: ctx.snapped, warnings } };
}

export const createHistory = (doc: CanvasDoc): History => ({ doc, past: [], future: [] });

export function commit(h: History, tokens: TokenDoc, label: string, ops: Command[], ifRevision?: number): { history: History; result: BatchResult } {
  const changed = ifRevision !== undefined ? h.past.filter((p) => p.doc.revision >= ifRevision).flatMap((p) => p.touched) : [];
  const { doc, result } = applyBatch(h.doc, tokens, ops, ifRevision, changed);
  if (!result.ok) return { history: h, result };
  return { history: { doc, past: [...h.past, { label, doc: h.doc, touched: result.touched }], future: [] }, result };
}

export function undo(h: History): History {
  const last = h.past[h.past.length - 1];
  if (!last) return h;
  return { doc: { ...last.doc, revision: h.doc.revision + 1 }, past: h.past.slice(0, -1), future: [{ label: last.label, doc: h.doc }, ...h.future] };
}

export function redo(h: History): History {
  const [first, ...rest] = h.future;
  if (!first) return h;
  return { doc: { ...first.doc, revision: h.doc.revision + 1 }, past: [...h.past, { label: first.label, doc: h.doc, touched: [] }], future: rest };
}
