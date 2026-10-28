import { describe, expect, it } from "vitest";
import { aiStacks } from "@/lib/prompts";
import {
  tools,
  addStackEntries,
  toggleComparison,
  readToolFilters,
  filterTools,
  defaultToolFilters,
  stackStudioUrl,
} from "@/lib/tools";
import { recommend, starterStacks } from "@/lib/recommend";
describe("AI stacks rules", () => {
  it("preserves every original name, URL, tag and description", () => {
    expect(tools).toHaveLength(16);
    tools.forEach((t, i) => {
      expect(t.name).toBe(aiStacks[i].name);
      expect(t.url).toBe(aiStacks[i].url);
      expect(t.tags).toEqual(aiStacks[i].tags);
      expect(t.bestFor).toEqual(aiStacks[i].bestFor);
      expect(t.description).toBe(aiStacks[i].description);
    });
  });
  it("limits comparisons to three tools", () => {
    const ids = tools.slice(0, 3).map((t) => t.id);
    expect(toggleComparison(ids, tools[3].id)).toEqual(ids);
    expect(toggleComparison(ids, ids[0])).toHaveLength(2);
  });
  it("adds each stack tool only once", () => {
    const id = tools[0].id;
    expect(
      addStackEntries([{ id, role: "Script" }], [id, id, tools[1].id]),
    ).toEqual([
      { id, role: "Script" },
      { id: tools[1].id, role: tools[1].bestFor[0] },
    ]);
  });
  it("uses existing audio tools for a podcast goal", () => {
    expect(
      recommend("podcast voiceover").steps.map((s) => s.tool.name),
    ).toEqual(["Claude", "ElevenLabs", "Suno"]);
    expect(recommend("podcast voiceover", 1).steps[0].tool.name).toBe(
      "ChatGPT",
    );
  });
  it("restores all URL filters", () => {
    expect(
      readToolFilters(
        "?q=voice&cat=Audio&price=Paid&best=Audio&rating=4.5%2B&sort=Top+rated&open=1",
      ),
    ).toEqual({
      q: "voice",
      cat: "Audio",
      price: "Paid",
      best: ["Audio"],
      rating: "4.5+",
      sort: "Top rated",
      open: true,
    });
  });
  it("applies pricing and category together", () => {
    expect(
      filterTools({ ...defaultToolFilters, cat: "Coding", price: "Paid" }).map(
        (t) => t.name,
      ),
    ).toEqual(["GitHub Copilot"]);
  });
  it("starter bundles all use preserved tools", () => {
    expect(starterStacks).toHaveLength(4);
    starterStacks.forEach((s) =>
      expect(s.ids.length).toBeGreaterThanOrEqual(3),
    );
  });
  it("sends stack names and edited roles to the existing Studio task field", () => {
    const url = stackStudioUrl([
      { id: tools[0].id, role: "Writes the script" },
    ]);
    const params = new URLSearchParams(url.split("?")[1]);
    expect(params.get("task")).toContain("ChatGPT");
    expect(params.get("task")).toContain("Writes the script");
  });
});
