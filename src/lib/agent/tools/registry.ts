import type { StructuredToolInterface } from "@langchain/core/tools";
import { browsingTools } from "./index";
import { askUserQuestionsTool } from "./ask-user";
import { fileTools } from "./file-tools";
import { checkDesignTool } from "./design-tools";
import { tokenTools } from "./token-tools";
import { studioFlags } from "@/lib/studio/flags";
import { viewDesignTool } from "@/lib/studio/view-design-tool";
import { designCanvasTools } from "@/lib/studio/design-tools";

/** Canonical tool names — tests compare these against the system instruction. */
export const TOOL_NAMES = [
  "list_files",
  "read_file",
  "search_files",
  "write_file",
  "edit_file",
  "rename_file",
  "delete_file",
  "create_directory",
  "update_plan",
  "check_design",
  "list_token_sets",
  "compare_token_sets",
  "pick_token_set",
  "create_token_set",
  "ask_user_questions",
  "finish",
  "web_search",
  "read_page",
  "extract_facts",
] as const;

export type ToolName = (typeof TOOL_NAMES)[number];

/** Tools that never mutate the virtual FS — safe to run in parallel. */
export const READ_ONLY_TOOLS: ReadonlySet<string> = new Set([
  "list_files",
  "read_file",
  "search_files",
  "check_design",
  "list_token_sets",
  "compare_token_sets",
  "web_search",
  "read_page",
  "extract_facts",
]);

/** Default permission policy per tool under the "ask" preset. */
export const ASK_TOOLS: ReadonlySet<string> = new Set(["delete_file"]);

/** Returns the enabled tool set. Browsing tools are gated by the toggle. */
export function getTools({ browsing = false }: { browsing?: boolean } = {}): StructuredToolInterface[] {
  const tools: StructuredToolInterface[] = [...fileTools, checkDesignTool, ...tokenTools, askUserQuestionsTool];
  // Design-canvas tools are registered but disabled (hidden from router and
  // tool list) until the canvas flag is on; the builder preview turns it on.
  if (studioFlags.enabled) tools.push(viewDesignTool, ...designCanvasTools);
  return browsing ? [...tools, ...browsingTools] : tools;
}

export function getTool(name: string, browsing = false): StructuredToolInterface | undefined {
  return getTools({ browsing }).find((t) => t.name === name);
}
