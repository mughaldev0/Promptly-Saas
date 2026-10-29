// design-check-ignore-file — color math necessarily handles raw color values.
/** Pure color helpers: parse any CSS color to RGBA, hex output, OKLCH, WCAG contrast. */

export interface Rgba { r: number; g: number; b: number; a: number }

const clamp = (n: number, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, n));

function hslToRgb(h: number, s: number, l: number): [number, number, number] {
  h = ((h % 360) + 360) % 360; s = clamp(s); l = clamp(l);
  const c = (1 - Math.abs(2 * l - 1)) * s;
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = l - c / 2;
  const [r, g, b] = h < 60 ? [c, x, 0] : h < 120 ? [x, c, 0] : h < 180 ? [0, c, x] : h < 240 ? [0, x, c] : h < 300 ? [x, 0, c] : [c, 0, x];
  return [(r + m) * 255, (g + m) * 255, (b + m) * 255];
}

const toLinear = (c: number) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
const fromLinear = (c: number) => (c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055);

export function oklchToRgb(L: number, C: number, H: number): [number, number, number] {
  const hr = (H * Math.PI) / 180;
  const a = C * Math.cos(hr), b = C * Math.sin(hr);
  const l_ = L + 0.3963377774 * a + 0.2158037573 * b;
  const m_ = L - 0.1055613458 * a - 0.0638541728 * b;
  const s_ = L - 0.0894841775 * a - 1.291485548 * b;
  const l = l_ ** 3, m = m_ ** 3, s = s_ ** 3;
  const r = 4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s;
  const g = -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s;
  const bl = -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s;
  return [clamp(fromLinear(r)) * 255, clamp(fromLinear(g)) * 255, clamp(fromLinear(bl)) * 255];
}

export function rgbToOklch({ r, g, b }: Rgba): { l: number; c: number; h: number } {
  const lr = toLinear(r / 255), lg = toLinear(g / 255), lb = toLinear(b / 255);
  const l = Math.cbrt(0.4122214708 * lr + 0.5363325363 * lg + 0.0514459929 * lb);
  const m = Math.cbrt(0.2119034982 * lr + 0.6806995451 * lg + 0.1073969566 * lb);
  const s = Math.cbrt(0.0883024619 * lr + 0.2817188376 * lg + 0.6299787005 * lb);
  const L = 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s;
  const A = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s;
  const B = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s;
  const C = Math.sqrt(A * A + B * B);
  const H = ((Math.atan2(B, A) * 180) / Math.PI + 360) % 360;
  return { l: L, c: C, h: C < 1e-4 ? 0 : H };
}

const num = (s: string, pctScale = 1) => (s.trim().endsWith("%") ? (parseFloat(s) / 100) * pctScale : parseFloat(s));
const alpha = (s?: string) => (s == null ? 1 : clamp(num(s, 1)));

/** Parses hex, rgb(), hsl(), oklch() and bare shadcn HSL triplets ("220 20% 14%"). */
export function parseColor(input: string): Rgba | null {
  const v = input.trim().toLowerCase();
  let m = /^#([0-9a-f]{3,8})$/.exec(v);
  if (m) {
    let h = m[1];
    if (h.length === 3 || h.length === 4) h = h.split("").map((c) => c + c).join("");
    if (h.length !== 6 && h.length !== 8) return null;
    return { r: parseInt(h.slice(0, 2), 16), g: parseInt(h.slice(2, 4), 16), b: parseInt(h.slice(4, 6), 16), a: h.length === 8 ? parseInt(h.slice(6, 8), 16) / 255 : 1 };
  }
  const parts = (inner: string) => inner.replace(/[,/]/g, " ").split(/\s+/).filter(Boolean);
  m = /^rgba?\(([^)]+)\)$/.exec(v);
  if (m) {
    const p = parts(m[1]);
    return { r: num(p[0], 255), g: num(p[1], 255), b: num(p[2], 255), a: alpha(p[3]) };
  }
  m = /^hsla?\(([^)]+)\)$/.exec(v) ?? /^(\d+(?:\.\d+)?(?:deg)?\s+\d+(?:\.\d+)?%\s+\d+(?:\.\d+)?%(?:\s*\/\s*[\d.]+%?)?)$/.exec(v);
  if (m) {
    const p = parts(m[1]);
    const [r, g, b] = hslToRgb(parseFloat(p[0]), num(p[1]), num(p[2]));
    return { r, g, b, a: alpha(p[3]) };
  }
  m = /^oklch\(([^)]+)\)$/.exec(v);
  if (m) {
    const p = parts(m[1]);
    const [r, g, b] = oklchToRgb(num(p[0]), num(p[1], 0.4), parseFloat(p[2]) || 0);
    return { r, g, b, a: alpha(p[3]) };
  }
  return null;
}

const hex2 = (n: number) => Math.round(clamp(n, 0, 255)).toString(16).padStart(2, "0");

export function toHex({ r, g, b, a }: Rgba): string {
  return `#${hex2(r)}${hex2(g)}${hex2(b)}${a < 1 ? hex2(a * 255) : ""}`;
}

/** Normalizes any supported color to hex, or null when unparseable. */
export function normalizeColor(input: string): string | null {
  const c = parseColor(input);
  return c ? toHex(c) : null;
}

export function isValidHex(v: string): boolean {
  return /^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{4}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/.test(v);
}

export function luminance(c: Rgba): number {
  return 0.2126 * toLinear(c.r / 255) + 0.7152 * toLinear(c.g / 255) + 0.0722 * toLinear(c.b / 255);
}

/** Flattens a translucent color over a background. */
function over(fg: Rgba, bg: Rgba): Rgba {
  return { r: fg.r * fg.a + bg.r * (1 - fg.a), g: fg.g * fg.a + bg.g * (1 - fg.a), b: fg.b * fg.a + bg.b * (1 - fg.a), a: 1 };
}

export function contrast(fgHex: string, bgHex: string): number {
  const bg = parseColor(bgHex), fg = parseColor(fgHex);
  if (!bg || !fg) return 0;
  const a = luminance(over(fg, bg)), b = luminance(bg);
  return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
}

export function hexToOklchString(hex: string): string {
  const c = parseColor(hex);
  if (!c) return "";
  const { l, c: ch, h } = rgbToOklch(c);
  return `oklch(${(l * 100).toFixed(1)}% ${ch.toFixed(3)} ${h.toFixed(1)})`;
}

/** Shifts OKLCH lightness by delta (−1..1), keeping hue and chroma. */
export function shiftLightness(hex: string, delta: number): string {
  const c = parseColor(hex);
  if (!c) return hex;
  const { l, c: ch, h } = rgbToOklch(c);
  const [r, g, b] = oklchToRgb(clamp(l + delta), ch, h);
  return toHex({ r, g, b, a: c.a });
}

/** Mirrors lightness (L -> 1 - L, slightly compressed) to derive the opposite mode. */
export function invertForMode(hex: string): string {
  const c = parseColor(hex);
  if (!c) return hex;
  const { l, c: ch, h } = rgbToOklch(c);
  const target = clamp(1 - l) * 0.86 + 0.08;
  const [r, g, b] = oklchToRgb(target, ch * 0.9, h);
  return toHex({ r, g, b, a: c.a });
}
