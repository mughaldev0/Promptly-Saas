import { describe, expect, it } from "vitest";
import { slopWarnings } from "@/lib/design/library/slop";
import { defaultDoc } from "@/lib/design/library/builtins";
import { generateTokenSet, VIBE_IDS, RADIUS_PRESETS } from "@/lib/design/library/generate";
import type { TokenDoc } from "@/lib/design/library/types";

const clone = (d: TokenDoc) => JSON.parse(JSON.stringify(d)) as TokenDoc;

describe("slop warnings", () => {
  it("flags nothing in the default (current site) set", () => {
    expect(slopWarnings(defaultDoc())).toEqual([]);
  });

  it("flags nothing in any generated vibe/radius/density set", () => {
    for (const vibe of VIBE_IDS) {
      for (const radius of Object.keys(RADIUS_PRESETS) as (keyof typeof RADIUS_PRESETS)[]) {
        for (const density of ["compact", "default", "roomy"] as const) {
          const doc = generateTokenSet({ vibe, accent: "#0285ff", radius, density });
          expect(slopWarnings(doc), `${vibe}/${radius}/${density}`).toEqual([]);
        }
      }
    }
  });

  it("flags container radius over 16px and fixes it, but never flags pill", () => {
    const doc = clone(defaultDoc());
    doc.radius.card.value = 24;
    doc.radius.pill.value = 9999;
    const warnings = slopWarnings(doc);
    const w = warnings.find((x) => x.id === "radius-card");
    expect(w?.message).toContain("AI slop");
    expect(warnings.some((x) => x.token === "radius.pill")).toBe(false);
    expect(slopWarnings(w!.fix!(doc)).some((x) => x.id === "radius-card")).toBe(false);
  });

  it("flags slow micro and over-long durations with fixes", () => {
    const doc = clone(defaultDoc());
    doc.motion.duration.micro.value = 600;
    doc.motion.duration.panel.value = 1400;
    const warnings = slopWarnings(doc);
    expect(warnings.find((x) => x.id === "duration-micro")).toBeTruthy();
    expect(warnings.find((x) => x.id === "duration-panel")).toBeTruthy();
    let fixed = warnings.find((x) => x.id === "duration-micro")!.fix!(doc);
    fixed = warnings.find((x) => x.id === "duration-panel")!.fix!(fixed);
    expect(slopWarnings(fixed).filter((x) => x.id.startsWith("duration"))).toEqual([]);
  });

  it("flags oversized type with a fix", () => {
    const doc = clone(defaultDoc());
    doc.type.size.display.value.size = 72;
    const w = slopWarnings(doc).find((x) => x.id === "type-display");
    expect(w).toBeTruthy();
    expect(slopWarnings(w!.fix!(doc)).some((x) => x.id === "type-display")).toBe(false);
  });

  it("flags colored glows, heavy alpha, big blur and too many layers", () => {
    const doc = clone(defaultDoc());
    doc.shadow.card.value.light = "0 0 60px #8b5cf6";
    doc.shadow.card.value.dark = "0 2px 8px #0003, 0 8px 24px #00000066, 0 20px 60px #0009";
    const ids = slopWarnings(doc).map((x) => x.id);
    expect(ids).toContain("shadow-card-light-blur");
    expect(ids).toContain("shadow-card-light-glow");
    expect(ids).toContain("shadow-card-dark-layers");
    expect(ids).toContain("shadow-card-dark-y");
    expect(ids).toContain("shadow-card-dark-alpha");
  });

  it("treats hairline 0 0 0 1px borders as borders, not shadow layers", () => {
    const doc = clone(defaultDoc());
    expect(slopWarnings(doc).filter((x) => x.token.startsWith("shadow"))).toEqual([]);
  });
});
