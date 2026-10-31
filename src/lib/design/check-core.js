// design-check-ignore-file — this file contains the banned patterns it detects.
/**
 * Pure design-token linter. No DOM and no Node APIs, so it runs in the browser
 * (in-app agent on virtual files), in Node scripts, ESLint and Vitest.
 */

export const RULES = [
  "no-raw-color", "no-arbitrary-value", "no-off-scale-spacing", "no-extra-font",
  "no-gradient-slop", "no-emoji-ui", "no-raw-motion", "no-animate-layout",
  "no-heavy-shadow", "no-placeholder-copy", "a11y-basics", "radius-consistency",
];

const CHECKED = /\.(tsx|ts|jsx|js|mjs|css|html)$/;
const SCALE = new Set(["0", "1", "2", "3", "4", "5", "6", "8", "10", "12", "16", "20", "24"]);
const PALETTE = "slate|gray|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose";
const COLOR_UTIL = "bg|text|border|border-[trblxy]|ring|ring-offset|outline|fill|stroke|from|via|to|divide|decoration|placeholder|caret|accent|shadow";
const NAMED = "white|black|red|blue|green|gray|grey|orange|purple|pink|yellow|navy|teal|silver|gold|maroon|lime|aqua|fuchsia|olive|indigo|violet|cyan|magenta|crimson|tomato|coral|salmon";

const RE = {
  hex: /(?<![\w&/-])#(?:[0-9a-fA-F]{8}|[0-9a-fA-F]{6}|[0-9a-fA-F]{3,4})(?![\w-])/g,
  fn: /\b(?:rgba?|hsla?|oklch|oklab|lch|lab|color-mix)\(\s*(?!var\()/g,
  palette: new RegExp(`(?<![\\w-])(?:[a-z-]+:)*(?:${COLOR_UTIL})-(?:(?:${PALETTE})-\\d{2,3}|white|black)(?:\\/\\d+)?(?![\\w-])`, "g"),
  namedCss: new RegExp(`(?:^|[;{\\s])(?:color|background(?:-color)?|border(?:-[a-z]+)?-color|border|fill|stroke|outline(?:-color)?)\\s*:\\s*(?:[^;]*\\s)?(${NAMED})\\b`, "i"),
  namedJs: new RegExp(`\\b(?:color|background|backgroundColor|borderColor|fill|stroke)\\s*[:=]\\s*["'](${NAMED})["']`),
  arbitrary: /(?<![\w\]-])((?:[a-z0-9-]+:)*)(-?[a-z][a-z0-9-]*)-\[([^\]\s]+)\](?!:)/g,
  arbitraryProp: /(?<![\w-])\[(--?[a-z-]+):[^\]]+\](?!:)/g,
  spacingClass: /(?<![\w-])((?:[a-z0-9-]+:)*)-?(p|px|py|pt|pr|pb|pl|ps|pe|m|mx|my|mt|mr|mb|ml|ms|me|gap|gap-x|gap-y|space-x|space-y)-(\d+(?:\.\d+)?)(?![\w.\]/-])/g,
  spacingCss: /(?:^|[;{\s])(?:padding|margin|gap|row-gap|column-gap)(?:-[a-z]+)?\s*:\s*([^;{}]+)/g,
  fontClass: /(?<![\w-])(?:[a-z-]+:)*font-(serif|thin|extralight|light|bold|extrabold|black)(?![\w-])/g,
  fontWeightCss: /font-weight\s*:\s*(100|200|300|700|800|900|bold|bolder|lighter)\b/,
  fontWeightJs: /fontWeight\s*:\s*["']?(100|200|300|700|800|900|bold)\b/,
  fontFamily: /(?:font-family|fontFamily)\s*:\s*([^;}\n]+)/,
  googleFont: /fonts\.googleapis\.com\/css2\?family=(?!Inter\b)([A-Za-z+]+)/,
  gradient: /(?:repeating-)?(?:linear|radial|conic)-gradient\(|(?<![\w-])bg-gradient-to-[a-z]+|(?<![\w-])bg-clip-text(?![\w-])/g,
  allowTag: /(?:design-allow:\s*|data-design-allow=["'])([\w-]+)/,
  emoji: /[\u{1F300}-\u{1FAFF}\u{1F000}-\u{1F2FF}\u{2600}-\u{27BF}\u{2B50}\u{2B55}]/u,
  motionJs: /\b(duration|stiffness|damping|mass|bounce)\s*:\s*\d|\bease\s*:\s*\[|cubic-bezier\(/,
  motionStr: /\b(?:animation|transition)\s*:\s*["'`][^"'`]*\b\d+(?:\.\d+)?m?s\b/,
  motionCss: /(?:^|[;{\s])(?:transition|animation)(?:-duration|-delay)?\s*:\s*([^;}]+)/,
  durationClass: /(?<![\w-])(?:[a-z-]+:)*(duration|delay)-(\d+)(?![\w-])/g,
  layoutAnim: /\b(?:animate|initial|exit|whileHover|whileTap|whileInView|whileFocus)\s*=\s*\{\{[^}]*?\b(width|height|top|left|right|bottom|margin\w*|padding\w*|maxHeight|minHeight)\s*:/,
  layoutTransitionCss: /transition(?:-property)?\s*:[^;}]*\b(width|height|top|left|right|bottom|margin|padding|max-height)\b/,
  layoutTransitionClass: /(?<![\w-])transition-\[[^\]]*\b(width|height|top|left|margin|padding|max-height)\b[^\]]*\]/,
  heavyShadowClass: /(?<![\w-])(?:[a-z-]+:)*(shadow-(?:sm|md|lg|xl|2xl|inner)|drop-shadow(?:-[a-z0-9]+)?)(?![\w-])/g,
  bareShadow: /(?<![\w-])(?:[a-z-]+:)*shadow(?=["'`\s])(?!-)/,
  shadowCss: /(?:box-shadow|text-shadow)\s*:\s*(?!\s*(?:var\(|none|inherit|0 0 0 1px var\())([^;}]+)/,
  shadowJs: /\b(?:boxShadow|textShadow)\s*:\s*["'`](?!var\(|none)([^"'`]+)/,
  placeholder: /\b(lorem ipsum|john doe|jane doe|acme|your text here|click here)\b/i,
  fakeStat: /\b(\d{1,3}(?:,\d{3})+\+?\s*(?:users|customers|teams|companies|developers|creators|people)|\d+(?:\.\d+)?[KM]\+)/,
  classyLine: /className|class=|\bcn\(|\bcva\(|\bclsx\(|["'`][^"'`]*\b(?:bg|text|rounded|flex|grid)-/,
  radius: /(?<![\w-])(?:[a-z-]+:)*rounded(?:-(?:t|r|b|l|tl|tr|bl|br|s|e|ss|se|es|ee))?(?:-(chip|control|card|window|pill|full|none|sm|md|lg|xl|2xl|3xl|\[[^\]]+\]))?(?![\w-])/g,
};

const COLOR_ARB = /^(#|rgb|hsl|oklch|var\(--|color:)/;
const LENGTH = /^-?\d*\.?\d+(px|rem|em|%)?$/;

function categoryOf(util, value) {
  const u = util.replace(/^-/, "");
  if (/^(duration|delay|ease|animate)$/.test(u)) return "motion";
  if (/^(rounded)(-[a-z]{1,2})?$/.test(u)) return "radius";
  if (u === "shadow" || u === "drop-shadow") return "shadow";
  if (u === "z") return "z-index";
  if (/^(p|px|py|pt|pr|pb|pl|ps|pe|m|mx|my|mt|mr|mb|ml|ms|me|gap|gap-x|gap-y|space-x|space-y|scroll-m|scroll-p)$/.test(u)) return "spacing";
  if (u === "text") return COLOR_ARB.test(value) ? "color" : "font-size";
  if (/^(leading|tracking|font)$/.test(u)) return "type";
  if (/^(bg|fill|stroke|from|via|to|ring|outline|decoration|caret|accent|placeholder|divide)$/.test(u)) return COLOR_ARB.test(value) || !LENGTH.test(value) ? "color" : "layout";
  if (/^border(-[trblxy])?$/.test(u)) return LENGTH.test(value) ? "layout" : "color";
  return "layout";
}

function lineAt(content, offset) {
  let n = 1;
  for (let i = 0; i < offset && i < content.length; i++) if (content.charCodeAt(i) === 10) n++;
  return n;
}

/** Extracts JSX/HTML opening tags, tolerating `=>` and braces inside attributes. */
function extractTags(content, names) {
  const out = [];
  const re = new RegExp(`<(${names})(?=[\\s/>])`, "g");
  let m;
  while ((m = re.exec(content))) {
    let i = m.index + m[0].length;
    let depth = 0;
    let quote = null;
    for (; i < content.length; i++) {
      const c = content[i];
      if (quote) { if (c === quote) quote = null; continue; }
      if (c === '"' || c === "'" || c === "`") { quote = c; continue; }
      if (c === "{") depth++;
      else if (c === "}") depth--;
      else if (c === ">" && depth === 0) break;
    }
    const raw = content.slice(m.index, i + 1);
    out.push({ name: m[1], raw, start: m.index, end: i + 1, selfClosing: raw.endsWith("/>") });
  }
  return out;
}

const tokenSizeByPx = { "11.5": "text-micro", "12.5": "text-ui-sm", "13": "text-ui", "14": "text-body", "16": "text-lead", "20": "text-h3", "28": "text-h2", "40": "text-h1", "56": "text-display" };
const tokenRadiusByPx = { "6": "rounded-chip", "8": "rounded-control", "10": "rounded-card", "14": "rounded-window", "9999": "rounded-pill" };

function suggestArbitrary(cat, util, value, allowlist) {
  const n = value.replace(/px$/, "");
  if (cat === "font-size") return tokenSizeByPx[n] ?? "use a type size token (text-micro ... text-display)";
  if (cat === "radius") return tokenRadiusByPx[n] ?? "use rounded-chip, rounded-control, rounded-card, rounded-window or rounded-pill";
  if (cat === "color") return "use a color token class (bg-st-surface, text-ink-2, border-line)";
  if (cat === "spacing") return "use a 4px scale step (1=4px, 2=8px, 3=12px, 4=16px ...)";
  if (cat === "z-index") return "use z-base, z-sticky, z-popover, z-modal or z-toast";
  if (cat === "shadow") return "use shadow-st-btn, shadow-st-card, shadow-st-hairline or shadow-st-popover";
  if (cat === "motion") return "use duration-micro/base/panel/exit and ease-out-expo";
  if (cat === "type") return "use the line-height and tracking that come with the type size token";
  return `layout value: add "${util}-[${value}]" to design/allowlist.json with a reason`;
}

/**
 * @param {{path:string, content:string}[]} files
 * @param {{allowlist?: {arbitrary?: {value:string}[], gradients?: {id:string}[]}, colorTokens?: Record<string,string>}} [opts]
 */
export function checkDesign(files, opts = {}) {
  const allowArb = new Set((opts.allowlist?.arbitrary ?? []).map((a) => a.value));
  const allowGrad = new Set((opts.allowlist?.gradients ?? []).map((g) => g.id));
  const colorTokens = opts.colorTokens ?? {};
  const out = [];

  for (const file of files) {
    const { path, content } = file;
    if (!CHECKED.test(path) || /\.d\.ts$/.test(path) || /\.generated\./.test(path)) continue;
    if (content.slice(0, 400).includes("design-check-ignore-file")) continue;
    const isCss = path.endsWith(".css");
    const isJsx = /\.(tsx|jsx|html)$/.test(path);
    const isMarkup = isJsx || path.endsWith(".html");
    const lines = content.split("\n");
    const push = (line, rule, found, suggestion, severity = "error") =>
      out.push({ path, line, rule, found: String(found).slice(0, 120), suggestion, severity });
    let inBlockComment = false;

    lines.forEach((text, idx) => {
      const ln = idx + 1;
      const t = text.trim();
      if (inBlockComment) { if (t.includes("*/")) inBlockComment = false; return; }
      if (t.startsWith("/*") && !t.includes("*/")) { inBlockComment = true; return; }
      if (!t || t.startsWith("//") || t.startsWith("*") || (t.startsWith("/*") && t.endsWith("*/")) || t.startsWith("{/*")) return;
      if (text.includes("design-check-ignore-line") || (idx > 0 && lines[idx - 1].includes("design-check-ignore-next-line"))) return;
      const classy = isCss || RE.classyLine.test(text);

      // 1. no-raw-color
      for (const m of text.matchAll(RE.hex)) {
        const tok = colorTokens[m[0].toLowerCase()];
        push(ln, "no-raw-color", m[0], tok ? `use the ${tok} token` : "use a color token (text-ink, bg-st-surface, border-line ...)");
      }
      for (const m of text.matchAll(RE.fn)) push(ln, "no-raw-color", m[0].trim(), "use a color token instead of a color function");
      if (classy) for (const m of text.matchAll(RE.palette)) push(ln, "no-raw-color", m[0], "use a token class such as text-ink-2, bg-inset, border-line");
      const named = isCss ? RE.namedCss.exec(text) : RE.namedJs.exec(text);
      if (named && !/currentColor|transparent/.test(named[1])) push(ln, "no-raw-color", named[1], "use var(--ink) or another color token");

      // 2. no-arbitrary-value (+ motion/shadow categories routed to their rules)
      if (classy && !isCss) {
        for (const m of text.matchAll(RE.arbitrary)) {
          const [whole, , util, value] = m;
          const cls = whole.replace(/^(?:[a-z0-9-]+:)*/, "");
          if (allowArb.has(cls)) continue;
          const cat = categoryOf(util, value);
          const rule = cat === "motion" ? "no-raw-motion" : cat === "shadow" ? "no-heavy-shadow" : "no-arbitrary-value";
          push(ln, rule, cls, suggestArbitrary(cat, util, value, allowArb));
        }
        for (const m of text.matchAll(RE.arbitraryProp)) push(ln, "no-arbitrary-value", m[0], "use a token class instead of an arbitrary property");
      }

      // 3. no-off-scale-spacing
      if (classy && !isCss) {
        for (const m of text.matchAll(RE.spacingClass)) {
          if (!SCALE.has(m[3])) push(ln, "no-off-scale-spacing", m[0].replace(/^(?:[a-z0-9-]+:)*/, ""), "use a 4px scale step: 0, 1, 2, 3, 4, 5, 6, 8, 10, 12, 16, 20, 24");
        }
      }
      if (isCss) {
        for (const m of text.matchAll(RE.spacingCss)) {
          for (const v of m[1].matchAll(/(-?\d+(?:\.\d+)?)px/g)) {
            if (Math.abs(Number(v[1])) % 4 !== 0) push(ln, "no-off-scale-spacing", v[0], "use a multiple of 4px or var(--st-space-*)");
          }
        }
      }

      // 4. no-extra-font
      if (classy) for (const m of text.matchAll(RE.fontClass)) push(ln, "no-extra-font", m[0], m[1] === "serif" ? "use font-sans or font-mono" : "use font-normal, font-medium or font-semibold");
      const fw = (isCss ? RE.fontWeightCss : RE.fontWeightJs).exec(text);
      if (fw) push(ln, "no-extra-font", fw[1], "use weight 400, 500 or 600");
      const ff = RE.fontFamily.exec(text);
      if (ff && !/Inter|var\(--st-font|monospace|inherit|system-ui|theme\(/.test(ff[1])) push(ln, "no-extra-font", ff[1].trim(), "use the sans or mono family token");
      const gf = RE.googleFont.exec(text);
      if (gf) push(ln, "no-extra-font", gf[1], "only the sans and mono family tokens are allowed");

      // 5. no-gradient-slop
      for (const m of text.matchAll(RE.gradient)) {
        const tag = RE.allowTag.exec(text) ?? (idx > 0 ? RE.allowTag.exec(lines[idx - 1]) : null);
        if (tag && allowGrad.has(tag[1])) continue;
        push(ln, "no-gradient-slop", m[0], "use a gradient token (bg-st-gradient-*) or a flat token surface; raw gradient CSS is banned");
      }

      // 6. no-emoji-ui
      if (isMarkup && RE.emoji.test(text)) push(ln, "no-emoji-ui", RE.emoji.exec(text)[0], "use a lucide icon with aria-hidden instead of an emoji");

      // 7. no-raw-motion
      if (!isCss) {
        const mm = RE.motionJs.exec(text);
        if (mm) push(ln, "no-raw-motion", mm[0], "import motion.duration.*, motion.ease.* or motion.spring.* from @/lib/design/tokens");
        else if (RE.motionStr.test(text)) push(ln, "no-raw-motion", RE.motionStr.exec(text)[0], "use var(--st-dur-*) and var(--st-ease-*)");
        if (classy) for (const m of text.matchAll(RE.durationClass)) push(ln, "no-raw-motion", m[0].replace(/^(?:[a-z-]+:)*/, ""), `use ${m[1]}-micro, ${m[1]}-base, ${m[1]}-panel or ${m[1]}-exit`);
      } else {
        const mc = RE.motionCss.exec(text);
        if (mc && /\b\d+(?:\.\d+)?m?s\b|cubic-bezier\(/.test(mc[1].replace(/var\([^)]*\)/g, ""))) push(ln, "no-raw-motion", mc[1].trim(), "use var(--st-dur-*) and var(--st-ease-*)");
        else if (/cubic-bezier\(/.test(text) && !/^\s*--/.test(text)) push(ln, "no-raw-motion", "cubic-bezier(", "use var(--st-ease-out-expo)");
      }

      // 8. no-animate-layout
      const la = (isCss ? RE.layoutTransitionCss : RE.layoutAnim).exec(text) ?? (!isCss ? RE.layoutTransitionClass.exec(text) : null);
      if (la) push(ln, "no-animate-layout", la[1], "animate transform, opacity, filter or grid-template-rows instead");

      // 9. no-heavy-shadow
      if (classy && !isCss) {
        for (const m of text.matchAll(RE.heavyShadowClass)) push(ln, "no-heavy-shadow", m[1], "use shadow-st-btn, shadow-st-card, shadow-st-hairline or shadow-st-popover");
        if (RE.bareShadow.test(text) && /className|class=/.test(text)) push(ln, "no-heavy-shadow", "shadow", "use a shadow token class");
      }
      const sc = (isCss ? RE.shadowCss : RE.shadowJs).exec(text);
      if (sc) push(ln, "no-heavy-shadow", sc[1].trim(), "use var(--st-shadow-*)");

      // 10. no-placeholder-copy
      if (!text.includes("data-placeholder") && (isMarkup || /["'`]/.test(text))) {
        const pc = RE.placeholder.exec(text) ?? RE.fakeStat.exec(text);
        if (pc) push(ln, "no-placeholder-copy", pc[1], "write real, specific copy or mark the element data-placeholder");
      }
    });

    // 11. a11y-basics (tag level)
    if (isMarkup) {
      for (const tag of extractTags(content, "img|div|span|button|Button|a")) {
        const ln = lineAt(content, tag.start);
        const a = tag.raw;
        if (tag.name === "img" && !/\balt=/.test(a)) push(ln, "a11y-basics", "<img> without alt", 'add alt="..." (alt="" for decorative images)');
        if ((tag.name === "div" || tag.name === "span") && /\bonClick=/.test(a) && !/\brole=/.test(a)) push(ln, "a11y-basics", `<${tag.name} onClick>`, "use a <button> (or add role, tabIndex and key handling)");
        if (/\brole=["']button["']/.test(a) && !/focus-visible/.test(a)) push(ln, "a11y-basics", 'role="button" without focus-visible', "add focus-visible:ring-2 focus-visible:ring-st-focus-ring");
        if ((tag.name === "button" || tag.name === "Button") && !tag.selfClosing && !/\baria-label(ledby)?=|\btitle=/.test(a)) {
          const close = content.indexOf(`</${tag.name}>`, tag.end);
          if (close > 0) {
            const inner = content.slice(tag.end, close);
            const stripped = inner.replace(/<[^<>]*\/>/g, "").replace(/<\/?[^<>]*>/g, "").trim();
            if (!stripped && /<[A-Za-z]/.test(inner)) push(ln, "a11y-basics", "icon-only button without aria-label", 'add aria-label="Verb what it does"');
          }
        }
      }
    }

    // 12. radius-consistency
    if (isJsx) {
      const used = new Set();
      for (const m of content.matchAll(RE.radius)) used.add(m[1] ?? "default");
      if (used.size > 3) push(1, "radius-consistency", [...used].join(", "), "use at most three radius tokens per component", "warning");
    }
  }
  return out;
}

export const baselineKey = (v) => `${v.path}::${v.rule}::${v.found}`;

/** Counts violations per key. */
export function toBaseline(violations) {
  const b = {};
  for (const v of violations) b[baselineKey(v)] = (b[baselineKey(v)] ?? 0) + 1;
  return Object.fromEntries(Object.entries(b).sort(([a], [c]) => a.localeCompare(c)));
}

/** Violations not covered by the locked-in baseline (existing code). */
export function newViolations(violations, baseline) {
  const left = { ...baseline };
  return violations.filter((v) => {
    const k = baselineKey(v);
    if (left[k] > 0) { left[k]--; return false; }
    return true;
  });
}

export function renderReport(violations, { title = "Design token report", baselined = 0 } = {}) {
  const byRule = {};
  for (const v of violations) (byRule[v.rule] ??= []).push(v);
  const lines = [`# ${title}`, "", `Generated by \`npm run tokens:check\`. New violations: **${violations.length}**. Locked-in existing violations: ${baselined}.`, ""];
  if (!violations.length) lines.push("All checked files pass. Nothing to fix.");
  for (const rule of RULES) {
    const list = byRule[rule];
    if (!list) continue;
    lines.push(`## ${rule} (${list.length})`, "");
    for (const v of list) lines.push(`- \`${v.path}:${v.line}\` found \`${v.found}\`. Fix: ${v.suggestion}.`);
    lines.push("");
  }
  return lines.join("\n") + "\n";
}
