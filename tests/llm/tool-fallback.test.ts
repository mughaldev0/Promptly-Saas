import { describe, expect, it } from "vitest";
import { buildToolInstruction, parseToolCallFromText } from "@/lib/llm/tool-fallback";

const tools = [{ name: "get_time", description: "Get the time", parameters: { type: "object", properties: { tz: { type: "string" } } } }];

describe("tool fallback", () => {
  it("instruction lists tools and the fenced JSON contract", () => {
    const text = buildToolInstruction(tools);
    expect(text).toContain("get_time");
    expect(text).toContain('{"tool": "<name>", "args": {...}}');
  });

  it("parses a valid fenced tool call", () => {
    const out = parseToolCallFromText('```json\n{"tool": "get_time", "args": {"tz": "UTC"}}\n```');
    expect(out).toMatchObject({ kind: "tool", name: "get_time", args: { tz: "UTC" }, repaired: false });
  });

  it("repairs messy JSON", () => {
    const out = parseToolCallFromText("```json\n{tool: 'get_time', args: {tz: 'UTC',}}\n```");
    expect(out).toMatchObject({ kind: "tool", name: "get_time", args: { tz: "UTC" } });
    if (out.kind === "tool") expect(out.repaired).toBe(true);
  });

  it("parses a bare JSON object without fences", () => {
    const out = parseToolCallFromText('{"tool": "get_time", "args": {}}');
    expect(out).toMatchObject({ kind: "tool", name: "get_time" });
  });

  it("treats plain text as text", () => {
    expect(parseToolCallFromText("The time is 3pm.").kind).toBe("text");
  });

  it("rejects JSON without a tool field", () => {
    expect(parseToolCallFromText('{"answer": 42}').kind).toBe("text");
  });

  it("rejects calls failing the validator without crashing", () => {
    const out = parseToolCallFromText('{"tool": "get_time", "args": {"bad": 1}}', { validate: () => false });
    expect(out.kind).toBe("text");
  });
});
