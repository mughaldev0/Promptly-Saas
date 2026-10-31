/**
 * Turns a canvas scene into model-ready context: PNG per frame (browser only),
 * validated JSON, a compact text summary for models without vision, the
 * tokens used, and a token-only HTML/Tailwind sketch.
 */
import { sceneSchema, walk, type Scene, type SceneNode, type TokenRef } from "./scene";
import { fillName, isColorRef, paintColor } from "./paint";
import type { TokenDoc } from "@/lib/design/library/types";
import { defaultDoc } from "@/lib/design/library/builtins";
import { colorOf } from "@/lib/design/library/validate";
import { estimateTokens } from "@/lib/utils/ai";

export interface AIExport {
  /** PNG of the first frame (undefined where canvas rendering is unavailable). */
  image?: Blob;
  /** PNG per frame, same order as scene.frames. */
  images: Blob[];
  sceneJson: string;
  summary: string;
  tokensUsed: string[];
  warnings: string[];
}

const refs = (n: SceneNode): TokenRef[] => [
  isColorRef(n.fill) ? n.fill : undefined, n.stroke, n.radius, n.shadow, n.text?.fontToken, n.text?.sizeToken, n.layout?.gap, n.layout?.padding,
].filter((r): r is TokenRef => !!r && typeof r === "object" && "token" in r);

export function tokensUsed(scene: Scene): string[] {
  const set = new Set<string>();
  walk(scene.frames, (n) => {
    refs(n).forEach((r) => set.add(r.token));
    if (typeof n.fill === "object" && "gradient" in n.fill) set.add(`gradient.${n.fill.gradient}`);
  });
  return [...set].sort();
}

const name = (r: TokenRef) => r.token.split(".").pop()!;

/** Compact, readable description: frames, hierarchy, layout, texts, tokens. */
export function summarizeScene(scene: Scene, maxTextChars = 80): string {
  const lines = [`Scene ${scene.id} · tokens: ${scene.tokensSetId} · ${scene.frames.length} frame(s)`];
  walk(scene.frames, (n, depth) => {
    const parts = [`${n.type} "${n.name}" ${Math.round(n.w)}x${Math.round(n.h)}`];
    if (n.layout && n.layout.mode !== "none") parts.push(`${n.layout.mode} gap ${name(n.layout.gap)} pad ${name(n.layout.padding)} align ${n.layout.align}`);
    if (n.fill !== "none") parts.push(`fill ${fillName(n.fill)}`);
    if (n.type === "widget" && n.widget) parts.push(`widget ${n.widget.widgetId}@${n.widget.widgetVersion}`);
    if (n.radius) parts.push(`radius ${name(n.radius)}`);
    if (n.shadow && n.shadow !== "none") parts.push(`shadow ${name(n.shadow)}`);
    if (n.text) parts.push(`text "${n.text.value.slice(0, maxTextChars)}${n.text.value.length > maxTextChars ? "…" : ""}" (${name(n.text.sizeToken)})`);
    lines.push(`${"  ".repeat(depth)}- ${parts.join(", ")}`);
  });
  lines.push(`Tokens used: ${tokensUsed(scene).join(", ")}`);
  return lines.join("\n");
}

const TAG: Record<SceneNode["type"], string> = { frame: "section", rect: "div", ellipse: "div", text: "p", image: "figure", group: "div", component: "div", widget: "div" };

function classes(n: SceneNode): string {
  const c: string[] = [];
  if (n.layout && n.layout.mode !== "none") {
    c.push("flex", n.layout.mode === "col" ? "flex-col" : "flex-row", `gap-${name(n.layout.gap)}`, `p-${name(n.layout.padding)}`, `items-${n.layout.align}`);
  }
  if (n.fill !== "none" && isColorRef(n.fill)) c.push(n.type === "text" ? `text-${name(n.fill)}` : `bg-${name(n.fill)}`);
  else if (typeof n.fill === "object" && "gradient" in n.fill) c.push(`bg-st-gradient-${n.fill.gradient}`);
  if (n.stroke !== "none") c.push("border", `border-${name(n.stroke)}`);
  c.push(n.type === "ellipse" ? "rounded-pill" : `rounded-${name(n.radius)}`);
  if (n.shadow && n.shadow !== "none") c.push(`shadow-st-${name(n.shadow)}`);
  if (n.text) c.push(`text-${name(n.text.sizeToken)}`, `font-${name(n.text.fontToken)}`);
  return c.join(" ");
}

const esc = (s: string) => s.replace(/[&<>"]/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[ch]!);

/** Semantic HTML skeleton with token-only Tailwind classes. */
export function sceneToHtmlSketch(scene: Scene): string {
  const render = (n: SceneNode, depth: number): string => {
    const pad = "  ".repeat(depth);
    const tag = TAG[n.type];
    const inner = n.text ? esc(n.text.value) : n.children.map((ch) => `\n${render(ch, depth + 1)}`).join("") + (n.children.length ? `\n${pad}` : "");
    return `${pad}<${tag} data-name="${esc(n.name)}" class="${classes(n)}">${inner}</${tag}>`;
  };
  return scene.frames.map((f) => render(f, 0)).join("\n\n");
}

function resolve(doc: TokenDoc, ref: SceneNode["fill"] | TokenRef | "none", mode: "light" | "dark"): string | null {
  if (ref === "none" || typeof ref !== "object") return null;
  if ("gradient" in ref || "rawGradient" in ref) return null; // canvas 2D has no CSS gradients; the summary carries them
  if ("raw" in ref) return (ref as { raw: string }).raw;
  const cr = ref as TokenRef;
  if (!cr.token.startsWith("color.")) return null;
  return paintColor(doc, cr, mode);
}

async function renderFrame(frame: SceneNode, doc: TokenDoc): Promise<Blob | null> {
  if (typeof document === "undefined") return null;
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(frame.w));
  canvas.height = Math.max(1, Math.round(frame.h));
  let ctx: CanvasRenderingContext2D | null = null;
  try { ctx = canvas.getContext("2d"); } catch { ctx = null; }
  if (!ctx) return null;
  const draw = (n: SceneNode, ox: number, oy: number) => {
    const x = ox + n.x, y = oy + n.y;
    const fill = resolve(doc, n.fill, "light");
    const r = n.type === "ellipse" ? Math.min(n.w, n.h) / 2 : Number(doc.radius[name(n.radius)]?.value ?? 0);
    if (fill && n.type !== "text") { ctx!.fillStyle = fill; ctx!.beginPath(); ctx!.roundRect(x, y, n.w, n.h, Math.min(r, n.h / 2)); ctx!.fill(); }
    if (n.text) {
      const size = doc.type.size[name(n.text.sizeToken)]?.value.size ?? 14;
      ctx!.fillStyle = fill ?? colorOf(doc, "ink", "light");
      ctx!.font = `${size}px ${doc.type.family.sans.value}`;
      ctx!.fillText(n.text.value, x, y + size);
    }
    n.children.forEach((ch) => draw(ch, x, y));
  };
  draw({ ...frame, x: 0, y: 0 }, 0, 0);
  return new Promise((res) => canvas.toBlob((b) => res(b), "image/png"));
}

export async function exportForAI(scene: Scene, doc: TokenDoc = defaultDoc()): Promise<AIExport> {
  const parsed = sceneSchema.parse(scene);
  const warnings: string[] = [];
  const used = tokensUsed(parsed);
  for (const t of used) {
    const [group, ...rest] = t.split(".");
    const key = rest.join(".");
    const known = group === "type"
      ? !!(doc.type as unknown as Record<string, Record<string, unknown>>)[rest[0]]?.[rest[1]]
      : !!(doc as unknown as Record<string, Record<string, unknown>>)[group]?.[key];
    if (!known) warnings.push(`Unknown token ${t}`);
  }
  let summary = summarizeScene(parsed);
  if (estimateTokens(summary) > 1500) {
    summary = summarizeScene(parsed, 20);
    warnings.push("Summary shortened to stay under 1,500 tokens.");
  }
  const images: Blob[] = [];
  for (const f of parsed.frames) {
    const blob = await renderFrame(f, doc).catch(() => null);
    if (blob) images.push(blob);
  }
  if (images.length < parsed.frames.length) warnings.push("PNG rendering is unavailable here; use the summary and sketch.");
  return { image: images[0], images, sceneJson: JSON.stringify(parsed), summary, tokensUsed: used, warnings };
}
