import { describe, expect, it } from "vitest";
import { ideas, filterIdeas, DEFAULT_FILTERS, readFilters, ideaStudioUrl } from "@/lib/ideas";
import { promptIdeas } from "@/lib/prompts";
describe("Idea library", () => {
  it("preserves every existing role, context and task", () => {
    expect(ideas.map(({ role, context, task, category }) => ({ role, context, task, category }))).toEqual(promptIdeas);
    expect(ideas).toHaveLength(12);
  });
  it("combines category, chain length, builder and difficulty", () => {
    const result = filterIdeas({ ...DEFAULT_FILTERS, cat: "Coding", len: "8", builders: ["Cursor"], level: "Advanced" }, []);
    expect(result.map(idea => idea.id)).toEqual(["idea-3"]);
  });
  it("shows only bookmarked ideas when requested", () => {
    expect(filterIdeas({ ...DEFAULT_FILTERS, savedOnly: true }, ["idea-2"]).map(i => i.id)).toEqual(["idea-2"]);
  });
  it("restores shareable filters and rejects unknown choices", () => {
    expect(readFilters("?q=React&cat=Coding&len=8&builder=Cursor,Unknown&level=Advanced")).toEqual({ ...DEFAULT_FILTERS, q: "React", cat: "Coding", len: "8", builders: ["Cursor"], level: "Advanced" });
  });
  it("passes original content to Studio without truncation", () => {
    const params = new URL(ideaStudioUrl(ideas[0]), "https://example.test").searchParams;
    expect(params.get("task")).toBe(promptIdeas[0].task);
    expect(params.get("role")).toBe(promptIdeas[0].role);
    expect(params.get("context")).toBe(promptIdeas[0].context);
  });
});