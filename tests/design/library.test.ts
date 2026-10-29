// design-check-ignore-file — fixtures contain raw values on purpose.
import { describe, it, expect, beforeEach } from "vitest";
import { MemoryTokenLibraryStore, setTokenLibraryForTests, ReadOnlySetError } from "@/lib/design/library/store";
import { BUILTIN_SETS, DEFAULT_SET_ID, defaultDoc } from "@/lib/design/library/builtins";
import { validateSet, autoFixAll } from "@/lib/design/library/validate";
import { normalizeDoc } from "@/lib/design/library/schema";
import { diffSets } from "@/lib/design/library/diff";
import { contrast, normalizeColor } from "@/lib/design/library/color";
import { importText, remap, expandFiles, toDtcg, toNativeJson, sanitizeText, MAX_FILES } from "@/lib/design/library/io";
import { applyTokenSet } from "@/lib/design/library/apply";
import { zipSync, strToU8 } from "fflate";

let store: MemoryTokenLibraryStore;
beforeEach(() => { store = new MemoryTokenLibraryStore(); setTokenLibraryForTests(store); });

describe("builtin sets", () => {
  it("ships Current, Quiet Mono and Warm Editorial", () => {
    expect(BUILTIN_SETS.map((s) => s.name)).toEqual(["Current (default)", "Quiet Mono", "Warm Editorial"]);
  });
  it("Quiet Mono and Warm Editorial are complete and pass AA in light and dark", () => {
    for (const s of BUILTIN_SETS.slice(1)) {
      const v = validateSet(s.tokens);
      expect(v.errors).toEqual([]);
      expect(v.contrast.filter((c) => !c.pass)).toEqual([]);
      expect(v.contrast).toHaveLength(8);
    }
  });
  it("the default set cannot be edited or deleted, only duplicated", async () => {
    await expect(store.update(DEFAULT_SET_ID, { name: "x" })).rejects.toBeInstanceOf(ReadOnlySetError);
    await expect(store.delete(DEFAULT_SET_ID)).rejects.toBeInstanceOf(ReadOnlySetError);
    const copy = await store.duplicate(DEFAULT_SET_ID);
    expect(copy.name).toBe("Current copy");
    expect(copy.source).toBe("manual");
  });
});

describe("store", () => {
  it("creates, updates, deletes and restores sets; tracks active per project", async () => {
    const s = await store.create({ name: "A", description: "d", tags: [], source: "manual", tokens: defaultDoc() });
    expect((await store.update(s.id, { name: "B" })).version).toBe(2);
    await store.setActive(s.id, "p1");
    expect(await store.getActive("p1")).toBe(s.id);
    expect(await store.getActive("p2")).toBe(DEFAULT_SET_ID);
    const deleted = await store.delete(s.id);
    expect(await store.get(s.id)).toBeUndefined();
    await store.restore(deleted!);
    expect((await store.get(s.id))?.name).toBe("B");
  });
  it("persists drafts", async () => {
    await store.saveDraft({ setId: "x", tokens: defaultDoc(), meta: { name: "n", description: "", tags: [] }, savedAt: 1 });
    expect((await store.getDraft("x"))?.meta.name).toBe("n");
    await store.clearDraft("x");
    expect(await store.getDraft("x")).toBeUndefined();
  });
});

describe("validation", () => {
  it("fills missing keys from the default and reports them", () => {
    const partial = { color: { ink: { value: { light: "#000000", dark: "#ffffff" } } } };
    const { filled, doc } = normalizeDoc(partial);
    expect(filled.length).toBeGreaterThan(20);
    expect(doc.radius.chip.value).toBe(6);
    expect(validateSet(partial as never).errors[0]).toMatch(/Missing/);
  });
  it("flags off-scale spacing, extra weights, extra families and wild durations, and auto-fixes them", () => {
    const d = defaultDoc();
    d.space["3"].value = 13;
    d.type.weight.semibold.value = 700;
    d.type.family = { ...d.type.family, serif: { value: "Georgia" } };
    d.motion.duration.base.value = 5000;
    const v = validateSet(d);
    expect(v.errors.join(" ")).toMatch(/4px scale/);
    expect(v.errors.join(" ")).toMatch(/400, 500 or 600/);
    expect(v.errors.join(" ")).toMatch(/two font families/);
    expect(v.errors.join(" ")).toMatch(/Durations/);
    const fixed = autoFixAll(d);
    expect(validateSet(fixed).errors).toEqual([]);
    expect(fixed.space["3"].value).toBe(12);
    expect(fixed.type.weight.semibold.value).toBe(600);
  });
  it("auto-fix raises failing contrast pairs to AA", () => {
    const d = defaultDoc();
    d.color["ink-2"] = { value: { light: "#c8c8c8", dark: "#a5a8ad" } };
    expect(validateSet(d).contrast.find((c) => c.pair === "ink-2 on surface" && c.mode === "light")?.pass).toBe(false);
    const fixed = autoFixAll(d);
    expect(validateSet(fixed).contrast.filter((c) => c.pair !== "white on accent").every((c) => c.pass)).toBe(true);
  });
  it("computes WCAG contrast", () => {
    expect(Math.round(contrast("#000000", "#ffffff"))).toBe(21);
  });
});

describe("diff", () => {
  it("groups changed keys by category", () => {
    const a = defaultDoc(), b = defaultDoc();
    b.radius.card.value = 12;
    b.color.ink = { value: { light: "#000000", dark: "#ffffff" } };
    const d = diffSets(a, b);
    expect(d.total).toBe(2);
    expect(d.radius?.[0]).toMatchObject({ key: "radius.card", old: 10, new: 12 });
    expect(d.color?.[0].key).toBe("color.ink");
  });
});

describe("importers", () => {
  it("converts hsl, oklch and shadcn triplets to hex", () => {
    expect(normalizeColor("hsl(0 0% 100%)")).toBe("#ffffff");
    expect(normalizeColor("0 0% 0%")).toBe("#000000");
    expect(normalizeColor("oklch(1 0 0)")).toBe("#ffffff");
  });
  it("maps a shadcn theme onto our tokens", () => {
    const css = `:root { --background: 0 0% 100%; --foreground: 222 47% 11%; --primary: 221 83% 53%; --muted-foreground: 215 16% 47%; --border: 214 32% 91%; --radius: 0.5rem; --chart-1: 12 76% 61%; }
      .dark { --background: 222 47% 11%; --foreground: 210 40% 98%; }`;
    const r = importText("theme.css", css);
    expect(r.set.source).toBe("import-css");
    expect(r.set.tokens.color.canvas.value).toEqual({ light: "#ffffff", dark: normalizeColor("222 47% 11%") });
    expect(r.set.tokens.radius.control.value).toBe(8);
    expect(r.mapped.map((m) => m.to)).toContain("color.ink-2");
    expect(r.unmapped.map((u) => u.name)).toContain("chart-1");
    const re = remap(r, { "chart-1": "color.orange" });
    expect(re.unmapped).toHaveLength(0);
  });
  it("parses a Tailwind 4 @theme block", () => {
    const r = importText("app.css", `@theme { --color-background: #fafafa; --radius-card: 12px; --font-sans: "Geist", sans-serif; }`);
    expect(r.set.tokens.color.canvas.value).toMatchObject({ light: "#fafafa" });
    expect(r.set.tokens.radius.card.value).toBe(12);
  });
  it("parses a tailwind.config theme.extend as text without eval", () => {
    const cfg = `module.exports = { theme: { extend: { colors: { primary: { DEFAULT: "#1d4ed8", foreground: "#fff" }, border: "hsl(214 32% 91%)" }, borderRadius: { lg: "12px" }, fontFamily: { sans: ["Geist", "sans-serif"] } } }, plugins: [require("x")] }`;
    const r = importText("tailwind.config.js", cfg);
    expect(r.set.source).toBe("import-tailwind");
    expect(r.set.tokens.color.accent.value).toMatchObject({ light: "#1d4ed8" });
    expect(r.set.tokens.type.family.sans.value).toBe("Geist, sans-serif");
  });
  it("parses W3C DTCG with aliases and modes", () => {
    const json = { base: { blue: { $type: "color", $value: "#2563eb" } }, color: { light: { accent: { $type: "color", $value: "{base.blue}" } }, dark: { accent: { $type: "color", $value: "#60a5fa" } } } };
    const r = importText("tokens.json", JSON.stringify(json));
    expect(r.set.tokens.color.accent.value).toEqual({ light: "#2563eb", dark: "#60a5fa" });
  });
  it("parses Tokens Studio multi-set and Figma variables", () => {
    const ts = { $themes: [], light: { background: { value: "#ffffff", type: "color" } }, dark: { background: { value: "#111111", type: "color" } } };
    expect(importText("studio.json", JSON.stringify(ts)).set.tokens.color.canvas.value).toEqual({ light: "#ffffff", dark: "#111111" });
    const fv = { collections: [{ modes: [{ modeId: "1", name: "Light" }, { modeId: "2", name: "Dark" }] }], variables: [{ name: "semantic/foreground", resolvedType: "COLOR", valuesByMode: { "1": { r: 0, g: 0, b: 0, a: 1 }, "2": { r: 1, g: 1, b: 1, a: 1 } } }] };
    expect(importText("figma.json", JSON.stringify(fv)).set.tokens.color.ink.value).toEqual({ light: "#000000", dark: "#ffffff" });
  });
  it("round-trips native JSON exactly and DTCG for colors and radii", () => {
    const set = { ...BUILTIN_SETS[2] };
    expect(importText("w.json", toNativeJson(set)).set.tokens).toEqual(normalizeDoc(set.tokens).doc);
    const back = importText("w.tokens.json", toDtcg(set)).set.tokens;
    expect(back.color.accent.value).toEqual(set.tokens.color.accent.value);
    expect(back.radius.window.value).toBe(set.tokens.radius.window.value);
  });
  it("strips dangerous content and enforces limits", () => {
    expect(sanitizeText(`@import "x.css"; a { background: url(javascript:alert(1)); } <script>x</script>`)).not.toMatch(/@import|url\(|javascript:|<script>/);
    const many = Array.from({ length: MAX_FILES + 1 }, (_, i) => ({ name: `${i}.css`, bytes: strToU8(":root{}") }));
    expect(() => expandFiles(many)).toThrow(/40 files/);
    expect(() => expandFiles([{ name: "big.css", bytes: new Uint8Array(600 * 1024) }])).toThrow(/500 KB/);
    expect(() => expandFiles([{ name: "x.exe", bytes: strToU8("x") }])).toThrow(/only/);
  });
  it("expands zip archives", () => {
    const zip = zipSync({ "a/theme.css": strToU8(":root{--background:#fff}"), "b/tokens.json": strToU8("{}") });
    expect(expandFiles([{ name: "sets.zip", bytes: zip }]).map((f) => f.name)).toEqual(["a/theme.css", "b/tokens.json"]);
  });
});

describe("applyTokenSet", () => {
  it("blocks invalid sets unless forced and stores the active id", async () => {
    const bad = defaultDoc();
    bad.space["3"].value = 13;
    const s = await store.create({ name: "Bad", description: "", tags: [], source: "manual", tokens: bad });
    expect((await applyTokenSet(s.id)).blocked).toBe(true);
    expect(await store.getActive()).toBe(DEFAULT_SET_ID);
    expect((await applyTokenSet(s.id, { force: true })).ok).toBe(true);
    expect(await store.getActive()).toBe(s.id);
  });
});
