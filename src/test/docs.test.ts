import { describe, expect, it } from "vitest";
import { docs, docsNav, flattenDocs, docMarkdown } from "@/lib/docs";
describe("Static documentation", () => {
  it("includes all five requested manual tool guides in order", () => {
    const integrations = docsNav.flatMap(section => section.items).find(item => item.title === "Integrations");
    expect(integrations?.children?.map(item => item.title)).toEqual(["Lovable", "Cursor", "Bolt", "ChatGPT", "Claude"]);
    for (const slug of ["lovable", "cursor", "bolt", "chatgpt", "claude"]) expect(docs.find(doc => doc.slug === slug)).toBeDefined();
  });
  it("gives every navigation item a unique page with useful content", () => {
    expect(docs.length).toBe(flattenDocs().length);
    expect(new Set(docs.map(doc => doc.slug)).size).toBe(docs.length);
    for (const doc of docs) {
      expect(doc.blocks.filter(block => block.type === "paragraph").length).toBeGreaterThanOrEqual(2);
      expect(doc.blocks.some(block => block.type === "h2")).toBe(true);
      expect(doc.blocks.some(block => block.type === "code" || block.type === "callout")).toBe(true);
    }
  });
  it("serializes code and node fields without losing their data", () => {
    const doc = docs.find(doc => doc.slug === "chain-builder");
    if (!doc) throw new Error("Missing chain-builder guide");
    expect(docMarkdown(doc)).toContain("{{draft_update}}");
    expect(docMarkdown(doc)).toContain("Success criteria / tools / handoff");
  });
});