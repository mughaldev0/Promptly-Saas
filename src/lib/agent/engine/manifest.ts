/**
 * Tool manifests: a precise, model-facing description of every tool —
 * what it does, what it costs, whether it mutates, and a worked example.
 * Built from the existing LangChain tools plus a metadata table below.
 */
import type { StructuredToolInterface } from "@langchain/core/tools";
import type { z } from "zod";
import { getTools } from "../tools/registry";

export type SideEffects = "none" | "read" | "write" | "destructive";
export type CostHint = "low" | "med" | "high";
export type ToolRequirement = "browsing" | "files" | "design";

export interface ToolExample {
  input: Record<string, unknown>;
  output: unknown;
}

export interface ToolManifest {
  name: string;
  description: string;
  tags: string[];
  sideEffects: SideEffects;
  costHint: CostHint;
  idempotent: boolean;
  cacheTtlMs?: number;
  requires?: ToolRequirement[];
  examples: ToolExample[];
  /** The tool's own zod schema (zod v3), kept for validation and adapters. */
  schema?: z.ZodTypeAny;
  /** The underlying LangChain tool, for execution. */
  tool: StructuredToolInterface;
}

interface Meta {
  tags: string[];
  sideEffects: SideEffects;
  costHint: CostHint;
  idempotent: boolean;
  cacheTtlMs?: number;
  requires?: ToolRequirement[];
  examples: ToolExample[];
}

const READ_CACHE = 60_000;

/** Curated metadata for the built-in tools. Unknown tools get safe defaults. */
const META: Record<string, Meta> = {
  list_files: {
    tags: ["files", "explore", "tree"],
    sideEffects: "read",
    costHint: "low",
    idempotent: true,
    cacheTtlMs: READ_CACHE,
    requires: ["files"],
    examples: [{ input: { path: "src", depth: 2 }, output: { ok: true, tree: [{ name: "src", kind: "dir" }] } }],
  },
  read_file: {
    tags: ["files", "read", "code"],
    sideEffects: "read",
    costHint: "low",
    idempotent: true,
    cacheTtlMs: READ_CACHE,
    requires: ["files"],
    examples: [{ input: { path: "src/App.tsx", startLine: 1, endLine: 80 }, output: { ok: true, content: "1: ..." } }],
  },
  search_files: {
    tags: ["files", "search", "find"],
    sideEffects: "read",
    costHint: "low",
    idempotent: true,
    cacheTtlMs: READ_CACHE,
    requires: ["files"],
    examples: [{ input: { query: "PromptBox", glob: "src/**/*.tsx" }, output: { ok: true, matches: [] } }],
  },
  write_file: {
    tags: ["files", "write", "create", "edit", "code"],
    sideEffects: "write",
    costHint: "med",
    idempotent: false,
    requires: ["files"],
    examples: [{ input: { path: "src/new.ts", content: "export {};", description: "New module" }, output: { ok: true, created: true } }],
  },
  edit_file: {
    tags: ["files", "edit", "code", "change"],
    sideEffects: "write",
    costHint: "med",
    idempotent: false,
    requires: ["files"],
    examples: [
      { input: { path: "src/App.tsx", edits: [{ oldText: "old", newText: "new" }] }, output: { ok: true, added: 1, removed: 1 } },
    ],
  },
  rename_file: {
    tags: ["files", "move", "rename", "restructure"],
    sideEffects: "write",
    costHint: "med",
    idempotent: false,
    requires: ["files"],
    examples: [{ input: { from: "a.ts", to: "b.ts", updateReferences: true }, output: { ok: true } }],
  },
  delete_file: {
    tags: ["files", "delete", "remove"],
    sideEffects: "destructive",
    costHint: "med",
    idempotent: false,
    requires: ["files"],
    examples: [{ input: { path: "old.ts", reason: "Obsolete" }, output: { ok: true, deleted: "old.ts" } }],
  },
  create_directory: {
    tags: ["files", "folder", "create"],
    sideEffects: "write",
    costHint: "low",
    idempotent: true,
    requires: ["files"],
    examples: [{ input: { path: "src/new-dir" }, output: { ok: true } }],
  },
  update_plan: {
    tags: ["plan", "steps", "organize"],
    sideEffects: "none",
    costHint: "low",
    idempotent: true,
    examples: [{ input: { steps: [{ id: "step-1", title: "Research", status: "in_progress" }] }, output: { ok: true } }],
  },
  check_design: {
    tags: ["design", "tokens", "lint", "check", "ui"],
    sideEffects: "read",
    costHint: "med",
    idempotent: true,
    cacheTtlMs: READ_CACHE,
    requires: ["design"],
    examples: [{ input: { paths: ["src/App.tsx"] }, output: { ok: true, violations: [] } }],
  },
  list_token_sets: {
    tags: ["design", "tokens", "theme", "list"],
    sideEffects: "read",
    costHint: "low",
    idempotent: true,
    cacheTtlMs: READ_CACHE,
    requires: ["design"],
    examples: [{ input: {}, output: { ok: true, sets: [] } }],
  },
  compare_token_sets: {
    tags: ["design", "tokens", "theme", "compare", "diff"],
    sideEffects: "read",
    costHint: "low",
    idempotent: true,
    cacheTtlMs: READ_CACHE,
    requires: ["design"],
    examples: [{ input: { a: "current", b: "quiet-mono" }, output: { ok: true, total: 3 } }],
  },
  pick_token_set: {
    tags: ["design", "tokens", "theme", "apply"],
    sideEffects: "write",
    costHint: "med",
    idempotent: false,
    requires: ["design"],
    examples: [{ input: { id: "quiet-mono", reason: "Matches the brief" }, output: { ok: true } }],
  },
  create_token_set: {
    tags: ["design", "tokens", "theme", "create", "generate", "style"],
    sideEffects: "write",
    costHint: "low",
    idempotent: false,
    requires: ["design"],
    examples: [{ input: { description: "warm editorial with a green accent, sharp corners" }, output: { ok: true, id: "set_x", name: "Warm editorial (described)" } }],
  },
  view_design: {
    tags: ["design", "canvas", "scene", "view"],
    sideEffects: "read",
    costHint: "med",
    idempotent: true,
    requires: ["design"],
    examples: [{ input: { sceneId: "scene_fixture" }, output: { ok: true, summary: "..." } }],
  },
  design_get_tree: {
    tags: ["design", "canvas", "scene", "tree", "read"],
    sideEffects: "read",
    costHint: "low",
    idempotent: true,
    requires: ["design"],
    examples: [{ input: {}, output: { ok: true, revision: 3, summary: "..." } }],
  },
  design_apply: {
    tags: ["design", "canvas", "scene", "edit", "write"],
    sideEffects: "write",
    costHint: "med",
    idempotent: false,
    requires: ["design"],
    examples: [{ input: { label: "Add header", ops: [{ op: "create_tree", node: { type: "frame", name: "Header" } }], ifRevision: 0 }, output: { ok: true, revision: 1 } }],
  },
  ask_user_questions: {
    tags: ["ask", "question", "clarify", "user"],
    sideEffects: "none",
    costHint: "low",
    idempotent: false,
    examples: [
      {
        input: { reason: "Need direction", questions: [{ id: "q1", header: "Scope", question: "Which scope?", type: "radio", options: [{ label: "A" }, { label: "B" }] }] },
        output: { status: "answered", answers: {} },
      },
    ],
  },
  finish: {
    tags: ["finish", "done", "report"],
    sideEffects: "none",
    costHint: "low",
    idempotent: false,
    examples: [{ input: { summary: "Done", filesChanged: [] }, output: { ok: true } }],
  },
  web_search: {
    tags: ["web", "search", "browsing", "research", "current"],
    sideEffects: "read",
    costHint: "med",
    idempotent: true,
    cacheTtlMs: 5 * 60_000,
    requires: ["browsing"],
    examples: [{ input: { query: "prompt chaining techniques", maxResults: 5 }, output: [{ title: "...", url: "https://..." }] }],
  },
  read_page: {
    tags: ["web", "read", "browsing", "page", "fetch"],
    sideEffects: "read",
    costHint: "high",
    idempotent: true,
    cacheTtlMs: 5 * 60_000,
    requires: ["browsing"],
    examples: [{ input: { url: "https://example.com" }, output: { url: "...", title: "...", text: "..." } }],
  },
  extract_facts: {
    tags: ["web", "extract", "browsing", "facts", "lookup"],
    sideEffects: "read",
    costHint: "med",
    idempotent: true,
    cacheTtlMs: 5 * 60_000,
    requires: ["browsing"],
    examples: [{ input: { url: "https://example.com", question: "What is the price?" }, output: { facts: [] } }],
  },
  search_tools: {
    tags: ["meta", "tools", "discover"],
    sideEffects: "none",
    costHint: "low",
    idempotent: true,
    examples: [{ input: { query: "rename" }, output: { ok: true, tools: ["rename_file"] } }],
  },
};

const DEFAULT_META: Meta = {
  tags: ["misc"],
  sideEffects: "write", // safe default for unknown (e.g. MCP-registered) tools
  costHint: "med",
  idempotent: false,
  examples: [],
};

/** Builds the manifest for one LangChain tool, using curated metadata when known. */
export function manifestFor(tool: StructuredToolInterface, override?: Partial<Meta>): ToolManifest {
  const meta = { ...DEFAULT_META, ...META[tool.name], ...override };
  return {
    name: tool.name,
    description: tool.description ?? "",
    tags: meta.tags,
    sideEffects: meta.sideEffects,
    costHint: meta.costHint,
    idempotent: meta.idempotent,
    cacheTtlMs: meta.cacheTtlMs,
    requires: meta.requires,
    examples: meta.examples,
    schema: (tool as unknown as { schema?: z.ZodTypeAny }).schema,
    tool,
  };
}

/** Builds manifests for every enabled tool (browsing tools gated by the toggle). */
export function buildManifests({ browsing = false }: { browsing?: boolean } = {}): ToolManifest[] {
  return getTools({ browsing }).map((t) => manifestFor(t));
}
