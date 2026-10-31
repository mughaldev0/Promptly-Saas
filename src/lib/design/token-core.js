// design-check-ignore-file — this module defines how token values become CSS.
/**
 * Pure token helpers shared by scripts/build-tokens.mjs (Node) and the runtime
 * Token Library (browser). No DOM, no Node APIs.
 */

/** Colors that predate the system keep their original unprefixed CSS names. */
const UNPREFIXED_COLORS = new Set([
  "page", "canvas", "inset", "hover", "hover-2", "ink", "ink-2", "ink-3",
  "line", "line-strong", "field", "accent-ink", "green", "orange", "red",
]);

export const REQUIRED_COLORS = [
  "page", "canvas", "surface", "inset", "hover", "hover-2", "ink", "ink-2", "ink-3",
  "line", "line-strong", "field", "accent", "on-accent", "accent-ink", "green", "orange", "red",
  "overlay", "focus-ring", "success", "warning", "danger",
];

export function colorVar(name) {
  return UNPREFIXED_COLORS.has(name) ? `--${name}` : `--st-${name}`;
}
export function shadowVar(name) {
  return `--st-shadow-${name}`;
}

function getPath(doc, path) {
  return path.split(".").reduce((o, k) => (o == null ? undefined : o[k]), doc);
}

/** Resolves `{group.key}` aliases (one level deep is enough, cycles stop at 8). */
export function resolveValue(doc, value, depth = 0) {
  if (typeof value === "string") {
    const m = /^\{([^}]+)\}$/.exec(value.trim());
    if (m && depth < 8) {
      const target = getPath(doc, m[1]);
      return target ? resolveValue(doc, target.value, depth + 1) : value;
    }
  }
  return value;
}

/** Per-mode value for a color or shadow token (string or {light,dark}). */
export function modeValue(doc, value, mode) {
  const v = resolveValue(doc, value);
  if (v && typeof v === "object" && ("light" in v || "dark" in v)) return v[mode] ?? v.light;
  return v;
}

const px = (n) => `${n}px`;
const bezier = (a) => `cubic-bezier(${a.join(", ")})`;

export function gradientVar(name) {
  return `--st-gradient-${name}`;
}

/** Resolves a gradient definition ({kind, angle, stops:[{color, at, alpha?}]}) to CSS for one mode. Stop colors may alias "{color.<name>}". */
export function gradientToCss(doc, def, mode) {
  if (!def || !Array.isArray(def.stops)) return "";
  const stops = def.stops
    .map((s) => {
      let c = resolveValue(doc, s.color);
      if (c && typeof c === "object") c = modeValue(doc, c, mode);
      if (s.alpha !== undefined && typeof c === "string" && /^#[0-9a-f]{6}$/i.test(c)) {
        c += Math.round(s.alpha * 255).toString(16).padStart(2, "0");
      }
      return `${c} ${s.at}%`;
    })
    .join(", ");
  const space = def.interpolation === "srgb" ? "in srgb" : "in oklch";
  if (def.kind === "radial") return `radial-gradient(${space}, ${stops})`;
  if (def.kind === "conic") return `conic-gradient(from ${def.angle ?? 0}deg ${space}, ${stops})`;
  return `linear-gradient(${def.angle ?? 180}deg ${space}, ${stops})`;
}

/** All CSS variables for a token doc, split by mode. */
export function docToCssVars(doc) {
  const light = {};
  const dark = {};
  for (const [name, tok] of Object.entries(doc.color ?? {})) {
    light[colorVar(name)] = modeValue(doc, tok.value, "light");
    dark[colorVar(name)] = modeValue(doc, tok.value, "dark");
  }
  for (const [name, tok] of Object.entries(doc.shadow ?? {})) {
    light[shadowVar(name)] = modeValue(doc, tok.value, "light");
    dark[shadowVar(name)] = modeValue(doc, tok.value, "dark");
  }
  for (const [name, tok] of Object.entries(doc.radius ?? {})) light[`--st-radius-${name}`] = px(tok.value);
  for (const [name, tok] of Object.entries(doc.space ?? {})) light[`--st-space-${name}`] = px(tok.value);
  const type = doc.type ?? {};
  for (const [name, tok] of Object.entries(type.family ?? {})) light[`--st-font-${name}`] = tok.value;
  for (const [name, tok] of Object.entries(type.size ?? {})) {
    light[`--st-text-${name}`] = px(tok.value.size);
    light[`--st-leading-${name}`] = px(tok.value.lineHeight);
    light[`--st-tracking-${name}`] = px(tok.value.tracking);
  }
  for (const [name, tok] of Object.entries(type.weight ?? {})) light[`--st-weight-${name}`] = String(tok.value);
  const motion = doc.motion ?? {};
  for (const [name, tok] of Object.entries(motion.duration ?? {})) light[`--st-dur-${name}`] = `${tok.value}ms`;
  for (const [name, tok] of Object.entries(motion.ease ?? {})) light[`--st-ease-${name}`] = bezier(tok.value);
  if (motion.ease?.["out-expo"]) light["--ease-out-studio"] = bezier(motion.ease["out-expo"].value);
  for (const [name, tok] of Object.entries(doc.z ?? {})) light[`--st-z-${name}`] = String(tok.value);
  for (const [name, tok] of Object.entries(doc.gradient ?? {})) {
    light[gradientVar(name)] = gradientToCss(doc, modeValue(doc, tok.value, "light"), "light");
    dark[gradientVar(name)] = gradientToCss(doc, modeValue(doc, tok.value, "dark"), "dark");
  }
  return { light, dark };
}

export function renderCss(doc) {
  const { light, dark } = docToCssVars(doc);
  const block = (sel, vars) =>
    `${sel} {\n${Object.entries(vars).map(([k, v]) => `  ${k}: ${v};`).join("\n")}\n}`;
  const utils = Object.keys(doc.gradient ?? {})
    .map((name) => `.bg-st-gradient-${name} {\n  background-image: var(${gradientVar(name)});\n}`)
    .join("\n");
  return `/* GENERATED by scripts/build-tokens.mjs from design/tokens.json. Do not edit. */\n${block(":root", light)}\n${block(".dark", dark)}${utils ? `\n${utils}` : ""}\n`;
}

/** Tailwind 3 theme.extend fragment. Values point at CSS variables so live re-theming works. */
export function tailwindExtend(doc) {
  const t = doc.type ?? {};
  const sizes = Object.keys(t.size ?? {});
  const obj = (keys, fn) => Object.fromEntries(keys.map((k) => [k, fn(k)]));
  return {
    fontFamily: obj(Object.keys(t.family ?? {}).map((k) => `st-${k}`), (k) => `var(--st-font-${k.slice(3)})`),
    fontSize: obj(sizes, (k) => `var(--st-text-${k})`),
    lineHeight: obj(sizes, (k) => `var(--st-leading-${k})`),
    letterSpacing: obj(sizes, (k) => `var(--st-tracking-${k})`),
    borderRadius: obj(Object.keys(doc.radius ?? {}), (k) => `var(--st-radius-${k})`),
    colors: Object.fromEntries(
      Object.keys(doc.color ?? {})
        .filter((k) => !UNPREFIXED_COLORS.has(k) && k !== "surface")
        .map((k) => [`st-${k}`, `var(${colorVar(k)})`]),
    ),
    boxShadow: Object.fromEntries(
      Object.keys(doc.shadow ?? {})
        .filter((k) => k !== "btn" && k !== "card")
        .map((k) => [`st-${k}`, `var(${shadowVar(k)})`]),
    ),
    transitionDuration: obj(Object.keys(doc.motion?.duration ?? {}), (k) => `var(--st-dur-${k})`),
    transitionTimingFunction: obj(Object.keys(doc.motion?.ease ?? {}), (k) => `var(--st-ease-${k})`),
    zIndex: obj(Object.keys(doc.z ?? {}), (k) => `var(--st-z-${k})`),
    backgroundImage: obj(Object.keys(doc.gradient ?? {}).map((k) => `st-gradient-${k}`), (k) => `var(--st-gradient-${k.slice(12)})`),
  };
}

const camel = (s) => s.replace(/-([a-z0-9])/g, (_, c) => c.toUpperCase());

export function renderTs(doc) {
  const m = doc.motion ?? {};
  const duration = Object.fromEntries(Object.entries(m.duration ?? {}).map(([k, v]) => [camel(k), v.value / 1000]));
  const durationMs = Object.fromEntries(Object.entries(m.duration ?? {}).map(([k, v]) => [camel(k), v.value]));
  const ease = Object.fromEntries(Object.entries(m.ease ?? {}).map(([k, v]) => [camel(k), v.value]));
  const easeCss = Object.fromEntries(Object.entries(m.ease ?? {}).map(([k, v]) => [camel(k), bezier(v.value)]));
  const spring = Object.fromEntries(
    Object.entries(m.spring ?? {}).map(([k, v]) => [camel(k), { type: "spring", ...v.value }]),
  );
  const motion = { duration, durationMs, ease, easeCss, spring, blurReveal: m.blurReveal?.value ?? {} };
  const colorVars = Object.fromEntries(Object.keys(doc.color ?? {}).map((k) => [k, `var(${colorVar(k)})`]));
  const j = (v) => JSON.stringify(v, null, 2);
  const union = (keys) => (keys.length ? keys.map((k) => JSON.stringify(k)).join(" | ") : "never");
  return `// design-check-ignore-file
/* GENERATED by scripts/build-tokens.mjs from design/tokens.json. Do not edit. */

export const tokenDoc = ${j(doc)} as const;

/** CSS variable reference per color token, e.g. color.ink -> "var(--ink)". */
export const color = ${j(colorVars)} as const;

/** Framer-motion ready values. Durations are seconds; durationMs for CSS/JS timers. */
export const motion = ${j(motion)} as const;

export const radius = ${j(Object.fromEntries(Object.entries(doc.radius ?? {}).map(([k, v]) => [k, v.value])))} as const;
export const space = ${j(Object.fromEntries(Object.entries(doc.space ?? {}).map(([k, v]) => [k, v.value])))} as const;
export const z = ${j(Object.fromEntries(Object.entries(doc.z ?? {}).map(([k, v]) => [k, v.value])))} as const;
export const breakpoint = ${j(Object.fromEntries(Object.entries(doc.breakpoint ?? {}).map(([k, v]) => [k, v.value])))} as const;

export type ColorToken = ${union(Object.keys(doc.color ?? {}))};
export type RadiusToken = ${union(Object.keys(doc.radius ?? {}))};
export type ShadowToken = ${union(Object.keys(doc.shadow ?? {}))};
export type SpaceToken = ${union(Object.keys(doc.space ?? {}))};
export type GradientToken = ${union(Object.keys(doc.gradient ?? {}))};
export type TypeSizeToken = ${union(Object.keys(doc.type?.size ?? {}))};
export type MotionToken = ${union([
    ...Object.keys(m.duration ?? {}).map((k) => `duration.${k}`),
    ...Object.keys(m.ease ?? {}).map((k) => `ease.${k}`),
    ...Object.keys(m.spring ?? {}).map((k) => `spring.${k}`),
  ])};
`;
}

function table(headers, rows) {
  return [`| ${headers.join(" | ")} |`, `| ${headers.map(() => "---").join(" | ")} |`, ...rows.map((r) => `| ${r.join(" | ")} |`)].join("\n");
}

export function renderTokenTables(doc) {
  const out = [];
  out.push("### Color\n", table(["Token", "Light", "Dark", "CSS", "Use"], Object.entries(doc.color ?? {}).map(([k, t]) => [
    `\`${k}\``, `\`${modeValue(doc, t.value, "light")}\``, `\`${modeValue(doc, t.value, "dark")}\``, `\`${colorVar(k)}\``, t.description ?? "",
  ])));
  out.push("\n### Radius\n", table(["Token", "Value", "Class", "Use"], Object.entries(doc.radius ?? {}).map(([k, t]) => [`\`${k}\``, `${t.value}px`, `\`rounded-${k}\``, t.description ?? ""])));
  out.push("\n### Shadow\n", table(["Token", "Light", "Dark", "Use"], Object.entries(doc.shadow ?? {}).map(([k, t]) => [`\`${k}\``, `\`${t.value.light}\``, `\`${t.value.dark}\``, t.description ?? ""])));
  out.push("\n### Space (4px scale)\n", table(["Step", "px"], Object.entries(doc.space ?? {}).map(([k, t]) => [`\`${k}\``, String(t.value)])));
  out.push("\n### Type sizes\n", table(["Token", "Size", "Line height", "Tracking", "Class"], Object.entries(doc.type?.size ?? {}).map(([k, t]) => [`\`${k}\``, `${t.value.size}px`, `${t.value.lineHeight}px`, `${t.value.tracking}px`, `\`text-${k}\``])));
  out.push("\n### Families and weights\n", table(["Token", "Value"], [
    ...Object.entries(doc.type?.family ?? {}).map(([k, t]) => [`family.${k}`, `\`${t.value}\``]),
    ...Object.entries(doc.type?.weight ?? {}).map(([k, t]) => [`weight.${k}`, String(t.value)]),
  ]));
  const m = doc.motion ?? {};
  out.push("\n### Motion\n", table(["Token", "Value", "Import"], [
    ...Object.entries(m.duration ?? {}).map(([k, t]) => [`duration.${k}`, `${t.value}ms`, `\`motion.duration.${camel(k)}\``]),
    ...Object.entries(m.ease ?? {}).map(([k, t]) => [`ease.${k}`, `\`${bezier(t.value)}\``, `\`motion.ease.${camel(k)}\``]),
    ...Object.entries(m.spring ?? {}).map(([k, t]) => [`spring.${k}`, `${t.value.stiffness} / ${t.value.damping}`, `\`motion.spring.${camel(k)}\``]),
    ["blurReveal", `blur ${m.blurReveal?.value.blur}px, y ${m.blurReveal?.value.y}px, stagger ${m.blurReveal?.value.staggerMin}-${m.blurReveal?.value.staggerMax}ms`, "`motion.blurReveal`"],
  ]));
  out.push("\n### Gradients\n", table(["Token", "Kind", "CSS", "Use"], Object.entries(doc.gradient ?? {}).map(([k, t]) => {
    const def = modeValue(doc, t.value, "light");
    return [`\`${k}\``, def?.kind ?? "linear", `\`${gradientVar(k)}\` / \`bg-st-gradient-${k}\``, t.description ?? ""];
  })));
  out.push("\n### Z-index and breakpoints\n", table(["Token", "Value"], [
    ...Object.entries(doc.z ?? {}).map(([k, t]) => [`z.${k}`, String(t.value)]),
    ...Object.entries(doc.breakpoint ?? {}).map(([k, t]) => [`breakpoint.${k}`, `${t.value}px`]),
  ]));
  return out.join("\n");
}
