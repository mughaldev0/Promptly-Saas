import { tool } from "@langchain/core/tools";
import { z } from "zod";
import { getFs } from "../fs";
import { baseName, parentDir } from "../fs/path";
import { diffStats } from "../fs/diff";
import type { MemoryFileSystem } from "../fs/memory";
import { fail, failFrom } from "./errors";

const fs = () => getFs() as MemoryFileSystem;

/** Rewrites relative imports in all files after a rename/move. Returns changed paths. */
async function updateReferences(from: string, to: string): Promise<string[]> {
  const vfs = fs();
  const fromNoExt = from.replace(/\.[^./]+$/, "");
  const changed: string[] = [];
  const importRe = /(from\s+|import\s*\(\s*|import\s+)["'](\.[^"']+)["']/g;
  for (const file of await vfs.list()) {
    if (file.path === to) continue;
    if (!/\.(tsx?|jsx?|mjs|cjs)$/.test(file.path)) continue;
    let content = file.content;
    let touched = false;
    content = content.replace(importRe, (whole, prefix: string, spec: string) => {
      const fileDir = parentDir(file.path) ?? "";
      const resolved = resolveRelative(fileDir, spec);
      if (resolved !== from && resolved !== fromNoExt) return whole;
      const newSpec = relativeImport(fileDir, toNoExt(to));
      touched = true;
      return `${prefix}"${newSpec}"`;
    });
    if (touched) {
      await vfs.write(file.path, content);
      changed.push(file.path);
    }
  }
  return changed;

  function toNoExt(p: string) {
    return p.replace(/\.[^./]+$/, "");
  }
  function resolveRelative(dir: string, spec: string): string {
    const parts = (dir ? dir.split("/") : []).concat(spec.split("/"));
    const out: string[] = [];
    for (const part of parts) {
      if (part === "." || part === "") continue;
      else if (part === "..") out.pop();
      else out.push(part);
    }
    return out.join("/");
  }
  function relativeImport(fromDir: string, target: string): string {
    const fromParts = fromDir ? fromDir.split("/") : [];
    const toParts = toNoExt(target).split("/");
    while (fromParts.length && toParts.length && fromParts[0] === toParts[0]) {
      fromParts.shift();
      toParts.shift();
    }
    const rel = [...fromParts.map(() => ".."), ...toParts].join("/");
    return rel.startsWith("..") ? rel : "./" + rel;
  }
}

export const listFilesTool = tool(
  async ({ path, depth }) => {
    try {
      const tree = await fs().tree(path, depth ?? Infinity);
      return JSON.stringify({ ok: true, tree });
    } catch (err) {
      return failFrom(err);
    }
  },
  {
    name: "list_files",
    description:
      "List the project as a tree with file sizes. Use to orient yourself before reading or editing, or to confirm a path exists. Do NOT use to read file contents — use read_file. Returns { ok:true, tree } of nested { name, path, kind, size?, children? }.",
    schema: z.object({
      path: z.string().optional().describe("Folder to list, relative to project root. Omit for the whole project."),
      depth: z.number().int().min(1).max(10).optional().describe("How many levels deep to include (default: all)."),
    }),
  },
);

export const readFileTool = tool(
  async ({ path, startLine, endLine }) => {
    try {
      const file = await fs().read(path);
      const lines = file.content.split("\n");
      const start = Math.max(1, startLine ?? 1);
      const end = Math.min(lines.length, endLine ?? start + 399);
      const slice = lines.slice(start - 1, end);
      const numbered = slice.map((line, i) => `${start + i}: ${line}`).join("\n");
      const truncated = end < lines.length;
      return JSON.stringify({
        ok: true,
        path: file.path,
        language: file.language,
        totalLines: lines.length,
        showing: { startLine: start, endLine: end },
        truncated,
        ...(truncated ? { hint: `File has ${lines.length} lines; request more with startLine/endLine.` } : {}),
        content: numbered,
      });
    } catch (err) {
      return failFrom(err);
    }
  },
  {
    name: "read_file",
    description:
      "Read a file's contents with line numbers. Use before editing so edits match exactly. Do NOT use to browse folders — use list_files. Returns at most 400 lines; for longer files request ranges with startLine/endLine. Returns { ok:true, content, totalLines, truncated }.",
    schema: z.object({
      path: z.string().describe("File path relative to the project root, e.g. src/App.tsx"),
      startLine: z.number().int().min(1).optional().describe("First line to read (1-based, default 1)."),
      endLine: z.number().int().min(1).optional().describe("Last line to read (default startLine+399)."),
    }),
  },
);

export const searchFilesTool = tool(
  async ({ query, regex, glob, maxResults }) => {
    try {
      const matches = await fs().search(query, { regex, glob, maxResults });
      return JSON.stringify({ ok: true, count: matches.length, matches });
    } catch (err) {
      return failFrom(err);
    }
  },
  {
    name: "search_files",
    description:
      "Search file contents for a string or regular expression. Use to find where something is defined or referenced before editing. Do NOT use to read whole files — use read_file. Returns { ok:true, matches: [{ path, line, preview }] }.",
    schema: z.object({
      query: z.string().min(1).describe("Text or regex pattern to search for."),
      regex: z.boolean().optional().describe("Treat query as a regular expression (default false)."),
      glob: z.string().optional().describe("Limit to matching paths, e.g. src/**/*.tsx"),
      maxResults: z.number().int().min(1).max(100).optional().describe("Max matches (default 50)."),
    }),
  },
);

export const writeFileTool = tool(
  async ({ path, content, overwrite, description }) => {
    try {
      const vfs = fs();
      if (await vfs.exists(path)) {
        if (!overwrite) {
          const stat = await vfs.read(path);
          return fail(
            "FILE_EXISTS",
            `"${path}" already exists (${stat.size} bytes)`,
            "Pass overwrite: true to replace it, or use edit_file for targeted changes",
          );
        }
      }
      const stats = await vfs.diffAgainst(path, content);
      const file = await vfs.write(path, content);
      return JSON.stringify({
        ok: true,
        path: file.path,
        created: file.version === 1,
        bytes: file.size,
        linesAdded: stats.added,
        description,
      });
    } catch (err) {
      return failFrom(err);
    }
  },
  {
    name: "write_file",
    description:
      "Create a new file (or replace one with overwrite:true). Use for new files or full rewrites; for targeted changes prefer edit_file. Do NOT use on an existing file without overwrite:true — it will fail with FILE_EXISTS. Parent folders are created automatically. Returns { ok:true, path, created, bytes, linesAdded }.",
    schema: z.object({
      path: z.string().describe("File path relative to the project root."),
      content: z.string().describe("The complete file content."),
      overwrite: z.boolean().optional().describe("Replace the file if it already exists (default false)."),
      description: z.string().describe("One sentence describing what this file is for."),
    }),
  },
);

export const editFileTool = tool(
  async ({ path, edits }) => {
    try {
      const vfs = fs();
      const file = await vfs.read(path);
      let next = file.content;
      // Validate every edit before touching anything — all apply or none do.
      for (const [i, edit] of edits.entries()) {
        if (!edit.oldText) return fail("INVALID_INPUT", `edits[${i}].oldText is empty`, "oldText must be a non-empty exact substring of the file");
        const occurrences = next.split(edit.oldText).length - 1;
        if (occurrences === 0) {
          return fail(
            "NOT_FOUND",
            `edits[${i}]: oldText was not found in ${path}`,
            "Re-read the file with read_file and copy the exact text, including whitespace",
          );
        }
        if (occurrences > 1 && !edit.replaceAll) {
          return fail(
            "AMBIGUOUS",
            `edits[${i}]: oldText appears ${occurrences} times in ${path}`,
            "Include more surrounding context to make it unique, or pass replaceAll: true",
          );
        }
        next = edit.replaceAll ? next.split(edit.oldText).join(edit.newText) : next.replace(edit.oldText, edit.newText);
      }
      const stats = diffStats(file.content, next);
      await vfs.write(path, next);
      return JSON.stringify({ ok: true, path, editsApplied: edits.length, added: stats.added, removed: stats.removed });
    } catch (err) {
      return failFrom(err);
    }
  },
  {
    name: "edit_file",
    description:
      "Make targeted exact-match replacements in an existing file. Use for small changes; use write_file(overwrite:true) for full rewrites. oldText must match the file exactly and be unique unless replaceAll is true. All edits apply atomically or none do. Returns { ok:true, added, removed }.",
    schema: z.object({
      path: z.string().describe("File path relative to the project root."),
      edits: z
        .array(
          z.object({
            oldText: z.string().min(1).describe("Exact text to replace, copied from read_file output."),
            newText: z.string().describe("Replacement text."),
            replaceAll: z.boolean().optional().describe("Replace every occurrence (default false)."),
          }),
        )
        .min(1)
        .describe("Edits to apply in order."),
    }),
  },
);

export const renameFileTool = tool(
  async ({ from, to, updateReferences: updateRefs }) => {
    try {
      const vfs = fs();
      if (!(await vfs.exists(from))) return fail("NOT_FOUND", `"${from}" does not exist`, "Run list_files to see the project tree");
      if (await vfs.exists(to)) return fail("FILE_EXISTS", `"${to}" already exists`, "Choose a different name");
      await vfs.rename(from, to);
      let updatedFiles: string[] = [];
      if (updateRefs) updatedFiles = await updateReferences(from, to);
      return JSON.stringify({ ok: true, from, to, updatedFiles });
    } catch (err) {
      return failFrom(err);
    }
  },
  {
    name: "rename_file",
    description:
      "Rename or move a file or folder. Use to restructure the project; set updateReferences:true so relative imports in other files are rewritten. Do NOT use to duplicate a file — use read_file + write_file. Fails with FILE_EXISTS if the destination exists. Returns { ok:true, from, to, updatedFiles }.",
    schema: z.object({
      from: z.string().describe("Current path, relative to the project root."),
      to: z.string().describe("New path, relative to the project root."),
      updateReferences: z.boolean().optional().describe("Rewrite relative imports that point at the old path (default false)."),
    }),
  },
);

export const deleteFileTool = tool(
  async ({ path, recursive, reason }) => {
    try {
      const vfs = fs();
      if (!(await vfs.exists(path))) return fail("NOT_FOUND", `"${path}" does not exist`, "Run list_files to see the project tree");
      await vfs.delete(path, { recursive });
      return JSON.stringify({ ok: true, deleted: path, reason });
    } catch (err) {
      return failFrom(err);
    }
  },
  {
    name: "delete_file",
    description:
      "Delete a file, or an empty folder (folders with contents need recursive:true). Use only when the user asked for removal or the file is clearly obsolete — prefer editing. Always give a reason. Returns { ok:true, deleted }.",
    schema: z.object({
      path: z.string().describe("Path to delete, relative to the project root."),
      recursive: z.boolean().optional().describe("Delete a folder and everything inside it (default false)."),
      reason: z.string().describe("Why this file or folder is being deleted."),
    }),
  },
);

export const createDirectoryTool = tool(
  async ({ path }) => {
    try {
      await fs().mkdir(path);
      return JSON.stringify({ ok: true, created: path });
    } catch (err) {
      return failFrom(err);
    }
  },
  {
    name: "create_directory",
    description:
      "Create a folder. Usually unnecessary — write_file creates parent folders automatically. Use only to create an empty folder. Returns { ok:true, created }.",
    schema: z.object({
      path: z.string().describe("Folder path relative to the project root."),
    }),
  },
);

export const updatePlanTool = tool(
  async ({ steps }) => {
    const { setPlan } = await import("../plan");
    const { withDesignStep } = await import("../plan");
    const applied = setPlan(withDesignStep(steps as import("../plan").PlanStep[]));
    return JSON.stringify({ ok: true, steps: applied });
  },
  {
    name: "update_plan",
    description:
      "Set the visible plan checklist for this task. Use at the start of multi-step work and update it as steps complete. Do NOT use for single-step tasks. At most one step may be in_progress. Returns { ok:true, steps }.",
    schema: z.object({
      steps: z
        .array(
          z.object({
            id: z.string().describe("Stable step id, e.g. step-1"),
            title: z.string().describe("Short step title."),
            status: z.enum(["pending", "in_progress", "done", "blocked"]),
          }),
        )
        .min(1),
    }),
  },
);

export const finishTool = tool(
  async ({ summary, filesChanged, followUps }) => {
    // Design gate: finish is refused while touched UI files break the token rules.
    const { checkVirtualFiles } = await import("./design-tools");
    const existing = new Set((await fs().list()).map((f) => f.path));
    const touched = filesChanged.filter((p) => existing.has(p));
    if (touched.length) {
      const violations = (await checkVirtualFiles(touched)).filter((v) => v.severity === "error");
      if (violations.length) {
        return fail(
          "DESIGN_VIOLATIONS",
          `${violations.length} design violation(s) in files you changed, e.g. ${violations[0].path}:${violations[0].line} ${violations[0].rule} "${violations[0].found}".`,
          "Call check_design on the files you touched, fix every violation using tokens, then call finish again.",
        );
      }
    }
    return JSON.stringify({ ok: true, summary, filesChanged, followUps: followUps ?? [] });
  },
  {
    name: "finish",
    description:
      "End the turn and report to the user. Call exactly once when all work is done and verified — never mid-task. summary says what changed in plain language; filesChanged lists touched paths; followUps suggests next steps. Returns { ok:true }.",
    schema: z.object({
      summary: z.string().describe("Plain-language summary of what was done."),
      filesChanged: z.array(z.string()).describe("Paths created, edited, renamed or deleted."),
      followUps: z.array(z.string()).optional().describe("Optional suggested next steps."),
    }),
  },
);

export const fileTools = [
  listFilesTool,
  readFileTool,
  searchFilesTool,
  writeFileTool,
  editFileTool,
  renameFileTool,
  deleteFileTool,
  createDirectoryTool,
  updatePlanTool,
  finishTool,
];

export { baseName };
