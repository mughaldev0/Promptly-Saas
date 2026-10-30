import rawInstruction from "./system-instruction.md?raw";
import { getTools } from "../tools/registry";
import { studioFlags } from "@/lib/studio/flags";

/** Known modules, in order. DESIGN TOKENS makes the agent obey design/tokens.json. */
export const MODULE_NAMES = [
  "IDENTITY", "OPERATING PRINCIPLES", "TOOL USE PROTOCOL", "ASKING QUESTIONS", "FILE TOOLS",
  "PLANNING AND WORKFLOW", "CODING STANDARDS", "DESIGN AND MOTION", "DESIGN TOKENS",
  "PROMPT CHAIN AUTHORING", "SAFETY AND UNTRUSTED CONTENT", "COMMUNICATION STYLE",
  "ERROR RECOVERY AND EDGE CASES", "FINAL CHECKLISTS", "MOTION ENGINEERING", "DESIGN CANVAS (planned)",
] as const;

export interface SystemModule {
  name: string;
  text: string;
}

export interface BuiltInstruction {
  text: string;
  modules: SystemModule[];
  wordCount: number;
  tokenEstimate: number;
  /** Content hash — changes only when the instruction source changes. */
  version: string;
}

export interface BuildOptions {
  mode?: string;
  variables?: Record<string, string>;
  /** Module names to leave out (e.g. ["MOTION ENGINEERING"]). */
  disabledModules?: string[];
  /** Whether browsing tools are enabled — affects the generated tool list. */
  browsing?: boolean;
}

/** Splits the markdown on `## MODULE:` headings into named modules. */
export function parseModules(markdown: string): SystemModule[] {
  const modules: SystemModule[] = [];
  const re = /^## MODULE: (.+)$/gm;
  const heads = [...markdown.matchAll(re)];
  heads.forEach((head, i) => {
    const start = head.index! + head[0].length;
    const end = i + 1 < heads.length ? heads[i + 1].index! : markdown.length;
    modules.push({ name: head[1].trim(), text: markdown.slice(start, end).trim() });
  });
  if (modules.length === 0 && markdown.trim()) {
    modules.push({ name: "GENERAL", text: markdown.trim() });
  }
  return modules;
}

/** Excluded from the instruction while the design canvas flag is off. */
export const DESIGN_CANVAS_MODULE = "DESIGN CANVAS (planned)";

const MODULE_HEADING = (name: string) => `## MODULE: ${name}`;

/** One-line description per tool, generated from the real registry. */
export function buildToolList(browsing = false): string {
  return getTools({ browsing })
    .map((t) => `- \`${t.name}\` — ${t.description.split(".")[0]}.`)
    .join("\n");
}

/** FNV-1a hash — stable across runs for identical input. */
function hash(text: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return (h >>> 0).toString(16);
}

const DEFAULT_VARIABLES: Record<string, string> = {
  product_name: "Promptly",
  user_language: "the user's language",
  builder: "Lovable, Bolt, v0, Replit or Cursor",
};

/**
 * Builds the system instruction for one request.
 *
 * The output is byte-stable between requests: all volatile values live in the
 * caller-supplied variables ({{today}} is filled by the context engine's
 * system layer, kept in a small footer there) so provider prompt caching can
 * reuse the stable prefix.
 */
export function buildSystemInstruction(opts: BuildOptions = {}): BuiltInstruction {
  const modules = parseModules(rawInstruction).filter(
    (m) => !opts.disabledModules?.includes(m.name) && (m.name !== DESIGN_CANVAS_MODULE || studioFlags.enabled),
  );
  const variables: Record<string, string> = {
    ...DEFAULT_VARIABLES,
    tool_list: buildToolList(opts.browsing),
    ...opts.variables,
  };
  const substitute = (text: string) =>
    text.replace(/\{\{(\w+)\}\}/g, (_, key: string) => variables[key] ?? `{{${key}}}`);
  const text = modules
    .map((m) => `${MODULE_HEADING(m.name)}\n\n${substitute(m.text)}`)
    .join("\n\n");
  const wordCount = text.split(/\s+/).filter(Boolean).length;
  return {
    text,
    modules,
    wordCount,
    tokenEstimate: Math.ceil(wordCount * 1.33),
    version: hash(text),
  };
}
