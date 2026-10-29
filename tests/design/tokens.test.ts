// design-check-ignore-file — fixtures intentionally contain banned values.
import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { checkDesign, newViolations } from "@/lib/design/check-core.js";
// @ts-expect-error plain .mjs helper without types
import { collectFiles, colorTokens } from "../../scripts/check-tokens.mjs";
import allowlist from "../../design/allowlist.json";

const run = (path: string, content: string) => checkDesign([{ path, content }], { allowlist }).map((v) => v.rule);

describe("design gate", () => {
  it("src/ has no design violations beyond the locked-in baseline", () => {
    const baseline = JSON.parse(readFileSync(resolve(__dirname, "../../design/baseline.json"), "utf8"));
    const all = checkDesign(collectFiles(), { allowlist, colorTokens: colorTokens() });
    const fresh = newViolations(all, baseline).filter((v) => v.severity === "error");
    expect(fresh.map((v) => `${v.path}:${v.line} ${v.rule} ${v.found}`)).toEqual([]);
  });

  it("generated files are up to date with design/tokens.json", async () => {
    const core = await import("@/lib/design/token-core.js");
    const doc = JSON.parse(readFileSync(resolve(__dirname, "../../design/tokens.json"), "utf8"));
    expect(readFileSync(resolve(__dirname, "../../src/styles/tokens.generated.css"), "utf8")).toBe(core.renderCss(doc));
  });
});

const cases: [string, string, string, string][] = [
  // rule, path, bad, good
  ["no-raw-color", "a.tsx", `<div className="bg-blue-500 text-ink" />`, `<div className="bg-st-surface text-ink" />`],
  ["no-raw-color", "a.css", `.x { color: #ff0000; }`, `.x { color: var(--ink); }`],
  ["no-raw-color", "a.tsx", `<p style={{ color: "red" }} />`, `<p className="text-red" />`],
  ["no-arbitrary-value", "a.tsx", `<p className="text-[13px] p-4" />`, `<p className="text-ui p-4" />`],
  ["no-arbitrary-value", "a.tsx", `<p className="z-[999]" />`, `<p className="z-modal" />`],
  ["no-arbitrary-value", "a.tsx", `<p className="w-[481px]" />`, `<p className="max-w-[380px]" />`],
  ["no-off-scale-spacing", "a.tsx", `<p className="gap-7" />`, `<p className="gap-8" />`],
  ["no-off-scale-spacing", "a.css", `.x { padding: 13px; }`, `.x { padding: 12px; }`],
  ["no-extra-font", "a.tsx", `<p className="font-bold" />`, `<p className="font-semibold" />`],
  ["no-extra-font", "a.css", `.x { font-family: Georgia, serif; }`, `.x { font-family: var(--st-font-sans); }`],
  ["no-gradient-slop", "a.tsx", `<h1 className="bg-gradient-to-r from-purple-500 to-blue-500 bg-clip-text" />`, `<h1 className="text-ink" />`],
  ["no-gradient-slop", "a.css", `.x { background: linear-gradient(red, blue); }`, `.x { background: var(--st-surface); } /* design-allow: input-fade */`],
  ["no-emoji-ui", "a.tsx", `<span>🚀 Launch</span>`, `<span>Launch</span>`],
  ["no-raw-motion", "a.tsx", `transition={{ duration: 0.3, ease: [0.4, 0, 0.2, 1] }}`, `transition={{ duration: motion.duration.base, ease: motion.ease.outExpo }}`],
  ["no-raw-motion", "a.css", `.x { transition: opacity 300ms ease; }`, `.x { transition: opacity var(--st-dur-base) var(--st-ease-out-expo); }`],
  ["no-animate-layout", "a.tsx", `<motion.div animate={{ height: 200 }} />`, `<motion.div animate={{ opacity: 1 }} />`],
  ["no-heavy-shadow", "a.tsx", `<div className="shadow-2xl" />`, `<div className="shadow-st-card" />`],
  ["no-heavy-shadow", "a.css", `.x { box-shadow: 0 0 40px violet; }`, `.x { box-shadow: var(--st-shadow-card); }`],
  ["no-placeholder-copy", "a.tsx", `<p>Lorem ipsum dolor</p>`, `<p data-placeholder>Lorem ipsum dolor</p>`],
  ["no-placeholder-copy", "a.tsx", `<p>Trusted by "10,000+ users"</p>`, `<p>Trusted by teams</p>`],
  ["a11y-basics", "a.tsx", `<button onClick={go}><X /></button>`, `<button aria-label="Close" onClick={go}><X /></button>`],
  ["a11y-basics", "a.tsx", `<img src={a} />`, `<img src={a} alt="" />`],
  ["a11y-basics", "a.tsx", `<div onClick={() => go()}>Go</div>`, `<button onClick={() => go()}>Go</button>`],
  ["radius-consistency", "a.tsx", `<a className="rounded-chip rounded-card rounded-window rounded-pill" />`, `<a className="rounded-chip rounded-card" />`],
];

describe("each rule catches a bad example and accepts a good one", () => {
  for (const [rule, path, bad, good] of cases) {
    it(`${rule}: ${bad.slice(0, 50)}`, () => {
      expect(run(path, bad)).toContain(rule);
      expect(run(path, good)).not.toContain(rule);
    });
  }
});
