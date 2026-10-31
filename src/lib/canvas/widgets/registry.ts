/**
 * Widget Registry (Phase 0 stub; the catalog lands in Phase 4). A widget is an
 * atomic canvas node whose props are validated against the widget's zod
 * schema. Unknown ids fail with WIDGET_UNKNOWN; a version mismatch runs the
 * widget's migrate().
 */
import { z } from "zod";
import type { WidgetRef } from "@/lib/studio/scene";

export interface WidgetDef {
  id: string;
  name: string;
  category: string;
  tags: string[];
  version: number;
  mode: "layers" | "widget";
  defaultSize: { w: number; h: number };
  propsSchema: z.ZodType<Record<string, unknown>>;
  defaults: Record<string, unknown>;
  detachable?: boolean;
  migrate?: (props: Record<string, unknown>, fromVersion: number) => Record<string, unknown>;
}

export interface WidgetCheck {
  ok: boolean;
  props?: Record<string, unknown>;
  error?: { code: "WIDGET_UNKNOWN" | "WIDGET_VERSION" | "WIDGET_PROPS"; message: string };
}

const registry = new Map<string, WidgetDef>();

export function registerWidget(def: WidgetDef): void {
  registry.set(def.id, def);
}
export function getWidget(id: string): WidgetDef | undefined {
  return registry.get(id);
}
export function listWidgets(): WidgetDef[] {
  return [...registry.values()];
}

/** Validates a widget node reference against the registry. */
export function validateWidgetNode(w: WidgetRef): WidgetCheck {
  const def = registry.get(w.widgetId);
  if (!def) return { ok: false, error: { code: "WIDGET_UNKNOWN", message: `Unknown widget "${w.widgetId}".` } };
  let props = { ...def.defaults, ...w.props };
  if (w.widgetVersion !== def.version) {
    if (!def.migrate) {
      return { ok: false, error: { code: "WIDGET_VERSION", message: `Widget "${w.widgetId}" is v${w.widgetVersion}, registry has v${def.version} and no migrate().` } };
    }
    props = { ...def.defaults, ...def.migrate(props, w.widgetVersion) };
  }
  const parsed = def.propsSchema.safeParse(props);
  if (!parsed.success) {
    return { ok: false, error: { code: "WIDGET_PROPS", message: `Widget "${w.widgetId}" props: ${parsed.error.issues[0]?.message ?? "invalid"}` } };
  }
  return { ok: true, props: parsed.data };
}
