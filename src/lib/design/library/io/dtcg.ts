import type { ForeignEntry } from "./mapping";
import type { ParseOutput } from "./css";
import type { TokenDoc } from "../types";

type Json = Record<string, unknown>;
const isObj = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);

/** Our own design/tokens.json format: color tokens carry { value: { light, dark } }. */
export function isNativeDoc(json: unknown): json is TokenDoc {
  return isObj(json) && isObj(json.color) && isObj(json.radius) && Object.values(json.color).some((t) => isObj(t) && "value" in t);
}

const MODE = /^(light|dark)$/i;

function resolveAliases(value: unknown, root: Json, depth = 0): unknown {
  if (typeof value !== "string" || depth > 8) return value;
  const m = /^\{([^}]+)\}$/.exec(value.trim());
  if (!m) return value;
  const target = m[1].split(".").reduce<unknown>((o, k) => (isObj(o) ? o[k] : undefined), root);
  if (isObj(target)) return resolveAliases(target.$value ?? target.value, root, depth + 1);
  return value;
}

const kindFromType = (t: unknown): ForeignEntry["kind"] =>
  t === "color" ? "color" : t === "dimension" || t === "borderRadius" ? "radius" : t === "shadow" || t === "boxShadow" ? "shadow" : t === "fontFamily" || t === "fontFamilies" ? "font" : t === "duration" ? "duration" : "unknown";

function shadowToCss(v: unknown): string | undefined {
  const one = (s: Json) => `${s.offsetX ?? s.x ?? 0} ${s.offsetY ?? s.y ?? 0} ${s.blur ?? 0} ${s.spread ?? 0} ${s.color ?? ""}`.replace(/(\b\d+)(?=\s)/g, "$1px").trim();
  if (Array.isArray(v)) return v.filter(isObj).map(one).join(", ");
  if (isObj(v)) return one(v);
  return typeof v === "string" ? v : undefined;
}

/**
 * W3C Design Tokens ($value/$type) and the simple { value } format. Leaves under
 * a "light" / "dark" segment become that mode; everything else is light.
 */
export function parseDtcg(json: unknown, root: Json = json as Json): ParseOutput {
  const warnings: string[] = [];
  const map = new Map<string, ForeignEntry>();
  const walk = (node: unknown, path: string[], inheritedType?: unknown) => {
    if (!isObj(node)) return;
    const type = node.$type ?? node.type ?? inheritedType;
    if ("$value" in node || ("value" in node && !isObj(node.value))) {
      const raw = resolveAliases(node.$value ?? node.value, root);
      const mode = path.find((p) => MODE.test(p))?.toLowerCase() as "light" | "dark" | undefined;
      const name = path.filter((p) => !MODE.test(p) && !/^(color|colors|global|base|semantic)$/i.test(p)).join("-");
      const kind = kindFromType(type);
      const value = kind === "shadow" ? shadowToCss(raw) : Array.isArray(raw) ? raw.join(", ") : typeof raw === "number" ? `${raw}px` : String(raw);
      if (value == null) return;
      if (typeof value === "string" && /^\{/.test(value)) { warnings.push(`${path.join(".")}: unresolved alias ${value}`); return; }
      const e = map.get(name) ?? { name, kind };
      if (mode === "dark") e.dark = value; else e.light = value;
      map.set(name, e);
      return;
    }
    // Simple format with { value: { light, dark } } leaves.
    if ("value" in node && isObj(node.value) && ("light" in node.value || "dark" in node.value)) {
      const v = node.value as Json;
      const name = path.filter((p) => !/^(color|colors)$/i.test(p)).join("-");
      map.set(name, { name, light: String(resolveAliases(v.light, root)), dark: String(resolveAliases(v.dark, root)), kind: "color" });
      return;
    }
    for (const [k, v] of Object.entries(node)) if (!k.startsWith("$")) walk(v, [...path, k], type);
  };
  walk(json, []);
  return { entries: [...map.values()], warnings };
}
