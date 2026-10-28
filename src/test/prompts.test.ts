import { describe, it, expect } from "vitest";
import { generate, suggestStacks } from "@/lib/prompts";

const input = { role: "a chef", context: "Vegan restaurant", task: "Write a menu" };

describe("prompt engine", () => {
  it("chain mode produces 5 steps", () => {
    expect(generate("chain", input)).toHaveLength(5);
  });
  it("linked mode produces 3 linked prompts", () => {
    expect(generate("linked", input)).toHaveLength(3);
  });
  it("variations respects the requested count", () => {
    expect(generate("variations", input, 6)).toHaveLength(6);
  });
  it("RTC prompt includes role and task", () => {
    const [p] = generate("rtc", input);
    expect(p.body).toContain("You are a chef.");
    expect(p.body).toContain("Write a menu");
  });
  it("suggests image tools for image tasks", () => {
    expect(suggestStacks("poster image").map((s) => s.category)).toContain("Image");
  });
});
