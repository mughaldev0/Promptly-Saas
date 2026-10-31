/**
 * Document validation (spec 0.8): schema, node/widget caps, widget registry
 * checks, alpha steps, gradient references. Raw colors and raw gradients are
 * off-system warnings, not errors.
 */
import type { TokenDoc } from "@/lib/design/library/types";
import { AGENT_ALPHA_STEPS, walk, type Fill, type SceneNode } from "./scene";
import { MAX_NODES, MAX_WIDGETS, type CanvasDoc } from "./canvas-doc";
import { validateWidgetNode } from "@/lib/canvas/widgets/registry";

export interface DocIssue {
  code: "WIDGET_UNKNOWN" | "WIDGET_VERSION" | "WIDGET_PROPS" | "LIMIT" | "ALPHA_STEP" | "TOKEN_UNKNOWN" | "OFF_SYSTEM" | "SCHEMA";
  message: string;
  nodeId?: string;
  severity: "error" | "warning";
}

const ALPHA_STEP = 0.05;

function checkFill(fill: Fill, node: SceneNode, tokens: TokenDoc, issues: DocIssue[]): void {
  if (fill === "none" || typeof fill !== "object") return;
  if ("raw" in fill) {
    issues.push({ code: "OFF_SYSTEM", message: `${node.name}.fill is a raw color (off-system)`, nodeId: node.id, severity: "warning" });
    return;
  }
  if ("rawGradient" in fill) {
    issues.push({ code: "OFF_SYSTEM", message: `${node.name}.fill is a raw gradient (off-system)`, nodeId: node.id, severity: "warning" });
    return;
  }
  if ("gradient" in fill) {
    if (!tokens.gradient?.[fill.gradient])
      issues.push({ code: "TOKEN_UNKNOWN", message: `${node.name}.fill references unknown gradient token "${fill.gradient}"`, nodeId: node.id, severity: "error" });
    return;
  }
  if (!("token" in fill) || !fill.token) return;
  const ref = fill as { token: string; alpha?: number };
  const name = ref.token.replace(/^color\./, "");
  if (!tokens.color[name])
    issues.push({ code: "TOKEN_UNKNOWN", message: `${node.name}.fill references unknown color token "${ref.token}"`, nodeId: node.id, severity: "error" });
  if (
    ref.alpha !== undefined &&
    Math.abs(ref.alpha / ALPHA_STEP - Math.round(ref.alpha / ALPHA_STEP)) > 1e-9 &&
    !AGENT_ALPHA_STEPS.some((a) => Math.abs(a - ref.alpha!) < 1e-9)
  )
    issues.push({ code: "ALPHA_STEP", message: `${node.name}.fill alpha ${ref.alpha} is not a 0.05 step`, nodeId: node.id, severity: "error" });
}

/** Validates a document against the token set and the widget registry. */
export function validateDocument(doc: CanvasDoc, tokens: TokenDoc): { ok: boolean; issues: DocIssue[] } {
  const issues: DocIssue[] = [];
  let nodes = 0;
  let widgets = 0;
  walk(doc.frames, (n) => {
    nodes++;
    checkFill(n.fill, n, tokens, issues);
    if (n.type === "widget") {
      widgets++;
      if (n.children.length)
        issues.push({ code: "SCHEMA", message: `Widget "${n.name}" must not have children`, nodeId: n.id, severity: "error" });
      if (!n.widget) {
        issues.push({ code: "WIDGET_UNKNOWN", message: `Widget node "${n.name}" has no widget payload`, nodeId: n.id, severity: "error" });
      } else {
        const check = validateWidgetNode(n.widget);
        if (!check.ok) issues.push({ code: check.error!.code, message: check.error!.message, nodeId: n.id, severity: "error" });
      }
    }
  });
  if (nodes > MAX_NODES) issues.push({ code: "LIMIT", message: `${nodes} nodes exceeds the ${MAX_NODES} cap`, severity: "error" });
  if (widgets > MAX_WIDGETS) issues.push({ code: "LIMIT", message: `${widgets} widgets exceeds the ${MAX_WIDGETS} cap`, severity: "error" });
  return { ok: !issues.some((i) => i.severity === "error"), issues };
}
