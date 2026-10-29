// design-check-ignore-file — fixtures contain raw values on purpose.
import { describe, it, expect, beforeEach } from "vitest";
import { MemoryFileSystem } from "@/lib/agent/fs/memory";
import { setFsForTests } from "@/lib/agent/fs";
import { checkDesignTool } from "@/lib/agent/tools/design-tools";
import { finishTool } from "@/lib/agent/tools/file-tools";
import { listTokenSetsTool, compareTokenSetsTool } from "@/lib/agent/tools/token-tools";
import { MemoryTokenLibraryStore, setTokenLibraryForTests } from "@/lib/design/library/store";
import { withDesignStep } from "@/lib/agent/plan";
import { seedFiles } from "@/lib/agent/fs/seed";

let fs: MemoryFileSystem;
beforeEach(() => {
  fs = new MemoryFileSystem(true);
  setFsForTests(fs);
  setTokenLibraryForTests(new MemoryTokenLibraryStore());
});

describe("agent design tools", () => {
  it("check_design reports violations and turns ok after a fix", async () => {
    await fs.write("src/Bad.tsx", `export const B = () => <div className="bg-blue-500 text-[13px]" />;\n`);
    let res = JSON.parse(await checkDesignTool.invoke({ paths: ["src/Bad.tsx"] }));
    expect(res.ok).toBe(false);
    expect(res.violations.map((v: { rule: string }) => v.rule)).toEqual(expect.arrayContaining(["no-raw-color", "no-arbitrary-value"]));
    await fs.write("src/Bad.tsx", `export const B = () => <div className="bg-st-surface text-ui" />;\n`);
    res = JSON.parse(await checkDesignTool.invoke({ paths: ["src/Bad.tsx"] }));
    expect(res).toEqual({ ok: true, violations: [] });
  });

  it("finish is refused while changed files still violate tokens", async () => {
    await fs.write("src/Bad.tsx", `export const B = () => <h1 className="bg-gradient-to-r from-purple-500 to-blue-500" />;\n`);
    const res = JSON.parse(await finishTool.invoke({ summary: "done", filesChanged: ["src/Bad.tsx"] }));
    expect(res.code).toBe("DESIGN_VIOLATIONS");
  });

  it("seeds the virtual project with real token files", () => {
    expect(JSON.parse(seedFiles["design/tokens.json"]).color.ink.value.light).toBe("#1f2124");
    expect(seedFiles["design/DESIGN.md"]).toMatch(/Anti-slop checklist/);
    expect(seedFiles["src/tokens.css"]).toMatch(/--ink:/);
  });

  it("adds a Design check step to UI plans", () => {
    const steps = withDesignStep([{ id: "1", title: "Build the settings page", status: "pending" }, { id: "2", title: "Verify", status: "pending" }]);
    expect(steps.map((s) => s.title)).toEqual(["Build the settings page", "Design check", "Verify"]);
  });

  it("lists and compares token sets", async () => {
    const list = JSON.parse(await listTokenSetsTool.invoke({}));
    expect(list.sets).toHaveLength(3);
    const cmp = JSON.parse(await compareTokenSetsTool.invoke({ a: "builtin-current", b: "builtin-quiet-mono" }));
    expect(cmp.total).toBeGreaterThan(10);
  });
});
