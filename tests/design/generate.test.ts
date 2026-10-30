// design-check-ignore-file — fixtures contain raw values on purpose.
import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { generateTokenSet, remixTokenSet, describeToOptions, seededRandom, VIBE_IDS, ACCENT_SWATCHES } from "@/lib/design/library/generate";
import { validateSet } from "@/lib/design/library/validate";
import { requiredKeys, getAt } from "@/lib/design/library/schema";
import { MemoryTokenLibraryStore, setTokenLibraryForTests } from "@/lib/design/library/store";
import { executeToolCall, resetExecutorCounters } from "@/lib/agent/executor";
import { getTools } from "@/lib/agent/tools/registry";
import { buildSystemInstruction } from "@/lib/agent/prompts/loader";
import { setStudioEnabled } from "@/lib/studio/flags";
import { fixtureScene } from "@/lib/studio/fixtures";
import { exportForAI, sceneToHtmlSketch } from "@/lib/studio/export-for-ai";
import { sceneSchema } from "@/lib/studio/scene";
import { checkDesign } from "@/lib/design/check";
import { estimateTokens } from "@/lib/utils/ai";

describe("generateTokenSet", () => {
  it("produces a complete, AA-valid set for every vibe, radius and density", () => {
    for (const vibe of VIBE_IDS) {
      for (const radius of ["sharp", "soft", "round"] as const) {
        for (const density of ["compact", "comfortable"] as const) {
          const doc = generateTokenSet({ vibe, accent: ACCENT_SWATCHES[3], radius, density });
          const v = validateSet(doc);
          expect(v.errors, `${vibe}/${radius}/${density}`).toEqual([]);
          expect(v.contrast.filter((c) => !c.pass), `${vibe}/${radius}/${density}`).toEqual([]);
          for (const key of requiredKeys()) expect(getAt(doc, key), key).toBeDefined();
        }
      }
    }
  });
  it("passes AA even with a very light accent", () => {
    const v = validateSet(generateTokenSet({ vibe: "soft-pastel", accent: "#ffee88", radius: "soft", density: "comfortable" }));
    expect(v.contrast.every((c) => c.pass)).toBe(true);
  });
  it("applies radius presets and compact density", () => {
    const sharp = generateTokenSet({ vibe: "bold-tech", accent: "#2563eb", radius: "sharp", density: "compact" });
    expect(sharp.radius.card.value).toBe(6);
    expect(sharp.space["4"].value).toBe(12);
    const round = generateTokenSet({ vibe: "bold-tech", accent: "#2563eb", radius: "round", density: "comfortable" });
    expect(round.radius.card.value).toBe(14); // round preset stays within the 16px container cap
    expect(round.radius.window.value).toBe(16);
    expect(round.space["4"].value).toBe(16);
  });
  it("is deterministic", () => {
    const o = { vibe: "midnight" as const, accent: "#6d5bd0", radius: "soft" as const, density: "comfortable" as const };
    expect(generateTokenSet(o)).toEqual(generateTokenSet(o));
  });
});

describe("remix and describe", () => {
  const base = generateTokenSet({ vibe: "corporate", accent: "#1f5fa8", radius: "soft", density: "comfortable" });
  it("keeps locked categories and stays AA-valid", () => {
    const r = remixTokenSet(base, ["radius"], seededRandom(7));
    expect(r.radius).toEqual(base.radius);
    expect(r.color.accent.value).not.toEqual(base.color.accent.value);
    expect(validateSet(r).contrast.every((c) => c.pass)).toBe(true);
    const locked = remixTokenSet(base, ["color"], seededRandom(9));
    expect(locked.color.accent.value).toEqual(base.color.accent.value);
  });
  it("maps plain words to options", () => {
    const o = describeToOptions("Warm editorial look with a green accent and sharp corners, compact");
    expect(o).toMatchObject({ vibe: "warm-editorial", accent: "#15803d", radius: "sharp", density: "compact" });
  });
});

describe("create_token_set tool", () => {
  beforeEach(() => { setTokenLibraryForTests(new MemoryTokenLibraryStore()); resetExecutorCounters(); });
  it("creates a saved, valid set through the executor", async () => {
    const res = await executeToolCall({ toolCallId: "c1", name: "create_token_set", args: { description: "midnight with a purple accent" } }, { policy: "auto" });
    const out = JSON.parse(res.result);
    expect(out.ok).toBe(true);
    expect(out.valid).toBe(true);
    expect(out.aaFailures).toBe(0);
  });
});

describe("design canvas handoff", () => {
  afterEach(() => setStudioEnabled(false));
  it("exportForAI returns valid JSON, a short summary and tokens-only references", async () => {
    const out = await exportForAI(fixtureScene);
    expect(() => sceneSchema.parse(JSON.parse(out.sceneJson))).not.toThrow();
    expect(estimateTokens(out.summary)).toBeLessThan(1500);
    expect(out.summary).toContain("Pricing card");
    expect(out.tokensUsed.every((t) => /^(color|radius|space|type)\./.test(t))).toBe(true);
    expect(out.warnings.filter((w) => w.startsWith("Unknown token"))).toEqual([]);
    expect(out.sceneJson).not.toMatch(/#[0-9a-f]{3,8}\b|rgb\(|\d+px/i);
  });
  it("rejects raw color values in a scene", () => {
    const bad = JSON.parse(JSON.stringify(fixtureScene));
    bad.frames[0].fill = "#ff0000";
    expect(() => sceneSchema.parse(bad)).toThrow();
  });
  it("HTML sketch passes checkDesign", () => {
    const html = sceneToHtmlSketch(fixtureScene);
    expect(html).toContain("<section");
    expect(checkDesign([{ path: "sketch.html", content: html }])).toEqual([]);
  });
  it("view_design and the canvas module stay hidden until the flag is on", () => {
    expect(getTools().some((t) => t.name === "view_design")).toBe(false);
    expect(buildSystemInstruction().text).not.toContain("DESIGN CANVAS");
    setStudioEnabled(true);
    expect(getTools().some((t) => t.name === "view_design")).toBe(true);
    expect(buildSystemInstruction().text).toContain("## MODULE: DESIGN CANVAS (planned)");
  });
});
