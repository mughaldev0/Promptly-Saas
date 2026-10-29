import { tool } from "@langchain/core/tools";
import { z } from "zod";
import { getFs } from "../fs";
import type { MemoryFileSystem } from "../fs/memory";
import { checkDesign, type Violation } from "@/lib/design/check";
import { failFrom } from "./errors";

const UI_FILE = /\.(tsx|jsx|ts|css|html)$/;

/** Runs the design linter over virtual files. Shared by check_design and the finish gate. */
export async function checkVirtualFiles(paths?: string[]): Promise<Violation[]> {
  const vfs = getFs() as MemoryFileSystem;
  const files = (await vfs.list()).filter((f) => UI_FILE.test(f.path) && (!paths?.length || paths.includes(f.path)));
  return checkDesign(files.map((f) => ({ path: f.path, content: f.content })));
}

export const checkDesignTool = tool(
  async ({ paths }) => {
    try {
      const violations = (await checkVirtualFiles(paths)).filter((v) => v.severity === "error" || paths?.length);
      return JSON.stringify({
        ok: violations.length === 0,
        violations: violations.map(({ path, line, rule, found, suggestion }) => ({ path, line, rule, found, suggestion })),
      });
    } catch (err) {
      return failFrom(err);
    }
  },
  {
    name: "check_design",
    description:
      "Check UI files against the design tokens in design/tokens.json and the rules in design/DESIGN.md. Call after every UI change on the files you touched, fix every violation, and call again until ok is true. Returns { ok, violations: [{ path, line, rule, found, suggestion }] }.",
    schema: z.object({
      paths: z.array(z.string()).optional().describe("Files to check, relative to the project root. Omit to check every UI file."),
    }),
  },
);
