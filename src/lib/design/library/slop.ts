import type { TokenDoc } from "./types";

/**
 * "Kill AI Slop" warnings for token sets (skill: design/NO-SLOP.md).
 * Advisory only: these never block validation or saving. Each warning names
 * the token, says why it reads as default AI output, and offers a one-click
 * fix where a safe automatic fix exists.
 */
export interface SlopWarning {
  id: string;
  /** Token path, e.g. "radius.card". */
  token: string;
  message: string;
  fix?: (doc: TokenDoc) => TokenDoc;
}

const clone = (d: TokenDoc) => JSON.parse(JSON.stringify(d)) as TokenDoc;
const MAX_CONTAINER_RADIUS = 16;
const PILL = 1000; // pill radii (9999) are intentional, never slop
const TYPE_SIZE_MAX = 64;
const MICRO_MS_MAX = 250;
const DURATION_MS_MAX = 1000;
const SHADOW_BLUR_MAX = 40;
const SHADOW_Y_MAX = 16;
const SHADOW_LAYERS_MAX = 2;
const ALPHA_MAX: Record<"light" | "dark", number> = { light: 0.16, dark: 0.4 };

/** Splits a box-shadow into layers without breaking rgba()/var() commas. */
function shadowLayers(value: string): string[] {
  return value.split(/,(?![^(]*\))/).map((s) => s.trim()).filter(Boolean);
}

interface Layer { y: number; blur: number; color: string }
/** Parses "x y blur [spread] color". Layers with blur 0 are hairline borders and return null. */
function parseLayer(layer: string): Layer | null {
  const parts = layer.split(/\s+/);
  const isLen = (p: string) => /^-?\d*\.?\d+(px)?$/.test(p); // bare 0 is a valid offset
  const lengths = parts.filter(isLen).map((p) => parseFloat(p));
  if (lengths.length < 3 || lengths[2] === 0) return null;
  return { y: lengths[1], blur: lengths[2], color: parts.filter((p) => !isLen(p)).join(" ") };
}

function alphaOf(color: string): number | null {
  const hex = color.match(/^#([0-9a-f]{4}|[0-9a-f]{6}|[0-9a-f]{8})$/i)?.[1];
  if (hex) {
    if (hex.length === 4) return parseInt(hex[3] + hex[3], 16) / 255;
    if (hex.length === 8) return parseInt(hex.slice(6, 8), 16) / 255;
    return 1;
  }
  const rgb = color.match(/rgba?\(([^)]*)\)/);
  if (rgb) {
    const nums = rgb[1].split(",").map((n) => parseFloat(n));
    return nums.length === 4 ? nums[3] : 1;
  }
  return null; // var(), currentColor, keywords: cannot judge
}

/** True when the shadow color carries a visible hue (a colored glow). */
function isColored(color: string): boolean {
  const hex = color.match(/^#([0-9a-f]{3,8})$/i)?.[1];
  let rgb: number[] | null = null;
  if (hex) {
    const h = hex.length <= 4 ? hex.split("").map((c) => c + c).join("") : hex.slice(0, 6);
    rgb = [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16));
  } else {
    const m = color.match(/rgba?\(([^)]*)\)/);
    if (m) rgb = m[1].split(",").slice(0, 3).map((n) => parseFloat(n));
  }
  if (!rgb || rgb.some((n) => !Number.isFinite(n))) return false;
  return Math.max(...rgb) - Math.min(...rgb) > 24;
}

/** Advisory slop warnings for a token document. */
export function slopWarnings(doc: TokenDoc): SlopWarning[] {
  const out: SlopWarning[] = [];

  for (const [k, t] of Object.entries(doc.radius)) {
    if (t.value > MAX_CONTAINER_RADIUS && t.value < PILL) {
      out.push({
        id: `radius-${k}`, token: `radius.${k}`,
        message: `AI slop: radius.${k} is ${t.value}px — containers cap at 16px; bigger corners read as default AI output.`,
        fix: (d) => { const c = clone(d); c.radius[k].value = MAX_CONTAINER_RADIUS; return c; },
      });
    }
  }

  for (const [k, t] of Object.entries(doc.type.size)) {
    if (t.value.size > TYPE_SIZE_MAX) {
      out.push({
        id: `type-${k}`, token: `type.size.${k}`,
        message: `AI slop: type.size.${k} is ${t.value.size}px — the type scale tops out at ${TYPE_SIZE_MAX}px.`,
        fix: (d) => { const c = clone(d); c.type.size[k].value.size = TYPE_SIZE_MAX; return c; },
      });
    }
  }

  for (const [k, t] of Object.entries(doc.motion.duration)) {
    if (t.value > DURATION_MS_MAX) {
      out.push({
        id: `duration-${k}`, token: `motion.duration.${k}`,
        message: `AI slop: motion.duration.${k} is ${t.value}ms — over ${DURATION_MS_MAX}ms feels like a loading animation, not a transition.`,
        fix: (d) => { const c = clone(d); c.motion.duration[k].value = DURATION_MS_MAX; return c; },
      });
    } else if (k === "micro" && t.value > MICRO_MS_MAX) {
      out.push({
        id: `duration-${k}`, token: `motion.duration.${k}`,
        message: `AI slop: micro duration is ${t.value}ms — hover and press feedback should stay under ${MICRO_MS_MAX}ms.`,
        fix: (d) => { const c = clone(d); c.motion.duration[k].value = MICRO_MS_MAX; return c; },
      });
    }
  }

  for (const [k, t] of Object.entries(doc.shadow)) {
    for (const mode of ["light", "dark"] as const) {
      const raw = t.value[mode];
      if (!raw || raw === "none") continue;
      const layers = shadowLayers(raw).map(parseLayer).filter((l): l is Layer => l !== null);
      const base = { id: `shadow-${k}-${mode}`, token: `shadow.${k}` };
      if (layers.length > SHADOW_LAYERS_MAX) {
        out.push({ ...base, id: `${base.id}-layers`, message: `AI slop: shadow.${k} (${mode}) stacks ${layers.length} layers — use one shadow, two at most.` });
      }
      for (const l of layers) {
        if (l.blur > SHADOW_BLUR_MAX) {
          out.push({ ...base, id: `${base.id}-blur`, message: `AI slop: shadow.${k} (${mode}) blurs ${l.blur}px — huge soft shadows are a default-AI tell; cap is ${SHADOW_BLUR_MAX}px.` });
          break;
        }
      }
      for (const l of layers) {
        if (Math.abs(l.y) > SHADOW_Y_MAX) {
          out.push({ ...base, id: `${base.id}-y`, message: `AI slop: shadow.${k} (${mode}) drops ${Math.abs(l.y)}px — keep the offset within ${SHADOW_Y_MAX}px.` });
          break;
        }
      }
      for (const l of layers) {
        const a = alphaOf(l.color);
        if (a !== null && a > ALPHA_MAX[mode]) {
          out.push({ ...base, id: `${base.id}-alpha`, message: `AI slop: shadow.${k} (${mode}) is ${Math.round(a * 100)}% opaque — shadows stay subtle (max ${Math.round(ALPHA_MAX[mode] * 100)}% in ${mode} mode).` });
          break;
        }
      }
      for (const l of layers) {
        if (isColored(l.color)) {
          out.push({ ...base, id: `${base.id}-glow`, message: `AI slop: shadow.${k} (${mode}) uses a colored glow — shadows are neutral; color is not decoration.` });
          break;
        }
      }
    }
  }

  return out;
}
