import { beforeEach, describe, expect, it } from "vitest";
import { MemoryFileSystem } from "@/lib/agent/fs/memory";
import { setFsForTests } from "@/lib/agent/fs";
import { normalizePath, normalizeWritablePath } from "@/lib/agent/fs/path";
import { FsError } from "@/lib/agent/fs/types";
import { writeFileTool, editFileTool, renameFileTool, readFileTool, listFilesTool } from "@/lib/agent/tools/file-tools";
import { executeToolCall, resetExecutorCounters, type ExecutorContext } from "@/lib/agent/executor";
import { TOOL_NAMES } from "@/lib/agent/tools/registry";
import { parseModules, buildSystemInstruction, buildToolList } from "@/lib/agent/prompts/loader";

let fs: MemoryFileSystem;

beforeEach(() => {
  fs = new MemoryFileSystem(true);
  setFsForTests(fs);
  resetExecutorCounters();
});

const parse = (raw: string) => JSON.parse(raw) as { ok?: boolean; code?: string };

describe("path safety", () => {
  it("rejects absolute paths", () => {
    expect(() => normalizePath("/etc/passwd")).toThrow(FsError);
    expect(() => normalizePath("C:/Windows")).toThrow(FsError);
  });
  it("rejects .. segments", () => {
    expect(() => normalizePath("../secret")).toThrow(FsError);
    expect(() => normalizePath("src/../../x")).toThrow(FsError);
  });
  it("rejects null bytes and backslashes", () => {
    expect(() => normalizePath("a\0b")).toThrow(FsError);
    expect(() => normalizePath("src\\App.tsx")).toThrow(FsError);
  });
  it("blocks writes to .env, node_modules and .git", () => {
    for (const p of [".env", ".env.local", "node_modules/x/index.js", ".git/config"]) {
      expect(() => normalizeWritablePath(p)).toThrowError(/not allowed/);
    }
  });
  it("normalizes redundant segments", () => {
    expect(normalizePath("./src//App.tsx")).toBe("src/App.tsx");
  });
});

describe("write_file", () => {
  it("creates files with parent folders and refuses overwrite without the flag", async () => {
    const raw = await writeFileTool.invoke({ path: "src/new/deep/x.ts", content: "export {};\n", description: "test" });
    expect(parse(raw).ok).toBe(true);
    expect(await fs.exists("src/new/deep/x.ts")).toBe(true);

    const again = parse(await writeFileTool.invoke({ path: "src/new/deep/x.ts", content: "changed", description: "test" }));
    expect(again.ok).toBe(false);
    expect(again.code).toBe("FILE_EXISTS");

    const ok = parse(await writeFileTool.invoke({ path: "src/new/deep/x.ts", content: "changed", overwrite: true, description: "test" }));
    expect(ok.ok).toBe(true);
    expect((await fs.read("src/new/deep/x.ts")).content).toBe("changed");
  });
});

describe("edit_file", () => {
  it("returns NOT_FOUND for missing oldText", async () => {
    const res = parse(await editFileTool.invoke({ path: "src/App.tsx", edits: [{ oldText: "does not exist", newText: "x" }] }));
    expect(res.ok).toBe(false);
    expect(res.code).toBe("NOT_FOUND");
  });
  it("returns AMBIGUOUS for repeated oldText without replaceAll", async () => {
    await writeFileTool.invoke({ path: "a.ts", content: "foo\nfoo\nfoo\n", description: "t" });
    const res = parse(await editFileTool.invoke({ path: "a.ts", edits: [{ oldText: "foo", newText: "bar" }] }));
    expect(res.code).toBe("AMBIGUOUS");
    const all = parse(await editFileTool.invoke({ path: "a.ts", edits: [{ oldText: "foo", newText: "bar", replaceAll: true }] }));
    expect(all.ok).toBe(true);
    expect((await fs.read("a.ts")).content).toBe("bar\nbar\nbar\n");
  });
  it("applies edits atomically — none land if any edit fails", async () => {
    await writeFileTool.invoke({ path: "b.ts", content: "alpha\nbeta\n", description: "t" });
    const res = parse(await editFileTool.invoke({
      path: "b.ts",
      edits: [
        { oldText: "alpha", newText: "ALPHA" },
        { oldText: "missing", newText: "x" },
      ],
    }));
    expect(res.code).toBe("NOT_FOUND");
    expect((await fs.read("b.ts")).content).toBe("alpha\nbeta\n");
  });
});

describe("rename_file with updateReferences", () => {
  it("rewrites relative imports, including moves to another folder", async () => {
    await writeFileTool.invoke({ path: "src/util.ts", content: "export const x = 1;\n", description: "t" });
    await writeFileTool.invoke({ path: "src/user.ts", content: 'import { x } from "./util";\nconsole.log(x);\n', description: "t" });
    await writeFileTool.invoke({ path: "src/deep/nested.ts", content: 'import { x } from "../util";\n', description: "t" });

    const res = parse(await renameFileTool.invoke({ from: "src/util.ts", to: "src/lib/util.ts", updateReferences: true })) as { ok: boolean; updatedFiles: string[] };
    expect(res.ok).toBe(true);
    expect(res.updatedFiles.sort()).toEqual(["src/deep/nested.ts", "src/user.ts"]);
    expect((await fs.read("src/user.ts")).content).toContain('from "./lib/util"');
    expect((await fs.read("src/deep/nested.ts")).content).toContain('from "../lib/util"');
    expect((await fs.read("src/lib/util.ts")).content).toContain("export const x");
  });
  it("fails when the destination exists", async () => {
    const res = parse(await renameFileTool.invoke({ from: "src/App.tsx", to: "README.md" }));
    expect(res.code).toBe("FILE_EXISTS");
  });
});

describe("undo/redo", () => {
  it("restores exact content for write, edit, rename and delete", async () => {
    const original = (await fs.read("src/App.tsx")).content;

    fs.beginTurn("t1");
    await writeFileTool.invoke({ path: "new.ts", content: "v1\n", description: "t" });
    fs.endTurn();
    await fs.undo();
    expect(await fs.exists("new.ts")).toBe(false);
    await fs.redo();
    expect((await fs.read("new.ts")).content).toBe("v1\n");

    fs.beginTurn("t2");
    await editFileTool.invoke({ path: "src/App.tsx", edits: [{ oldText: "<h1>Promptly Demo</h1>", newText: "<h1>Changed</h1>" }] });
    fs.endTurn();
    expect((await fs.read("src/App.tsx")).content).toContain("Changed");
    await fs.undo();
    expect((await fs.read("src/App.tsx")).content).toBe(original);

    fs.beginTurn("t3");
    await renameFileTool.invoke({ from: "new.ts", to: "renamed.ts" });
    fs.endTurn();
    await fs.undo();
    expect(await fs.exists("new.ts")).toBe(true);
    expect(await fs.exists("renamed.ts")).toBe(false);

    fs.beginTurn("t4");
    await fs.write("doomed.ts", "bye\n");
    fs.endTurn();
    fs.beginTurn("t5");
    await fs.delete("doomed.ts");
    fs.endTurn();
    await fs.undo();
    expect((await fs.read("doomed.ts")).content).toBe("bye\n");
  });

  it("snapshots and restores", async () => {
    const id = await fs.snapshot("clean");
    await fs.write("temp.ts", "x");
    await fs.restore(id);
    expect(await fs.exists("temp.ts")).toBe(false);
    expect(await fs.exists("src/App.tsx")).toBe(true);
  });
});

describe("ask_user_questions executor guardrails", () => {
  const ctx = (overrides: Partial<ExecutorContext> = {}): ExecutorContext => ({
    policy: "auto",
    askUser: async () => ({ status: "answered", answers: { scope: { selected: ["Minimal"] } } }),
    ...overrides,
  });
  const validQ = (id: string) => ({
    id, header: "Scope", question: "Pick one?", type: "radio",
    options: [{ label: "A" }, { label: "B" }],
  });

  it("pauses the loop and resumes with answers", async () => {
    const seen: string[] = [];
    const res = await executeToolCall(
      { toolCallId: "q1", name: "ask_user_questions", args: { reason: "why", questions: [validQ("scope")] } },
      ctx({ onEvent: (e) => seen.push(e.type) }),
    );
    expect(seen).toContain("awaiting_user");
    expect(res.ok).toBe(true);
    expect(JSON.parse(res.result).status).toBe("answered");
  });

  it("resumes with dismissed when the user dismisses", async () => {
    const res = await executeToolCall(
      { toolCallId: "q2", name: "ask_user_questions", args: { reason: "why", questions: [validQ("scope")] } },
      ctx({ askUser: async () => ({ status: "dismissed" }) }),
    );
    expect(JSON.parse(res.result).status).toBe("dismissed");
  });

  it("rejects duplicate question ids", async () => {
    const res = await executeToolCall(
      { toolCallId: "q3", name: "ask_user_questions", args: { reason: "why", questions: [validQ("dup"), validQ("dup")] } },
      ctx(),
    );
    expect(res.ok).toBe(false);
    expect(JSON.parse(res.result).code).toBe("DUPLICATE_IDS");
  });

  it("allows at most 2 ask calls per turn", async () => {
    const c = ctx();
    const mk = (i: number) => ({ toolCallId: `qa${i}`, name: "ask_user_questions", args: { reason: "r", questions: [validQ(`q${i}`)] } });
    expect((await executeToolCall(mk(1), c)).ok).toBe(true);
    expect((await executeToolCall(mk(2), c)).ok).toBe(true);
    const third = await executeToolCall(mk(3), c);
    expect(third.ok).toBe(false);
    expect(JSON.parse(third.result).code).toBe("LIMIT_REACHED");
  });

  it("refuses questions already answered in the project layer", async () => {
    const res = await executeToolCall(
      { toolCallId: "q4", name: "ask_user_questions", args: { reason: "r", questions: [validQ("scope")] } },
      ctx({ isAnswered: (id) => id === "scope" }),
    );
    expect(JSON.parse(res.result).code).toBe("ALREADY_ANSWERED");
  });
});

describe("system instruction", () => {
  it("tool names in the instruction match the registry exactly", () => {
    const { text } = buildSystemInstruction();
    const catalog = text.match(/<tool_catalog>([\s\S]*?)<\/tool_catalog>/)?.[1] ?? "";
    const inCatalog = [...catalog.matchAll(/`(\w+)`/g)].map((m) => m[1]);
    if (inCatalog.length > 0) {
      // The catalog lists the always-on tools; browsing tools are gated behind the toggle.
      const alwaysOn = TOOL_NAMES.filter((n) => !["web_search", "read_page", "extract_facts"].includes(n));
      expect([...inCatalog].sort()).toEqual([...alwaysOn].sort());
    }
    // The generated {{tool_list}} must contain every registered tool name.
    const toolList = buildToolList(true);
    for (const name of TOOL_NAMES) expect(toolList).toContain(`\`${name}\``);
  });

  it("has at least 8000 words", () => {
    const { wordCount } = buildSystemInstruction();
    expect(wordCount).toBeGreaterThanOrEqual(8000);
  });

  it("splits into named modules", () => {
    const modules = parseModules("# x\n## MODULE: ONE\na\n## MODULE: TWO\nb");
    expect(modules.map((m) => m.name)).toEqual(["ONE", "TWO"]);
  });

  it("substitutes variables and is byte-stable", () => {
    const a = buildSystemInstruction({ variables: { today: "2026-10-29" } });
    const b = buildSystemInstruction({ variables: { today: "2026-10-29" } });
    expect(a.text).toBe(b.text);
    expect(a.version).toBe(b.version);
    expect(a.text).not.toContain("{{product_name}}");
    expect(a.text).toContain("Promptly");
  });
});

describe("read/list tools", () => {
  it("read_file truncates at 400 lines with a hint", async () => {
    await fs.write("big.ts", Array.from({ length: 500 }, (_, i) => `line ${i + 1}`).join("\n"));
    const res = JSON.parse(await readFileTool.invoke({ path: "big.ts" })) as { truncated: boolean; content: string };
    expect(res.truncated).toBe(true);
    expect(res.content).toContain("400: line 400");
  });
  it("list_files returns a tree", async () => {
    const res = JSON.parse(await listFilesTool.invoke({})) as { ok: boolean; tree: unknown[] };
    expect(res.ok).toBe(true);
    expect(res.tree.length).toBeGreaterThan(0);
  });
});
