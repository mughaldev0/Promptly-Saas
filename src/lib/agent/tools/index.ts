import { webSearchTool } from "./web-search";
import { readPageTool } from "./read-page";
import { extractFactsTool } from "./extract";

/** Tools available to the agent when Browsing is ON. */
export const browsingTools = [webSearchTool, readPageTool, extractFactsTool];
export { webSearchTool, readPageTool, extractFactsTool };
export { fileTools } from "./file-tools";
export { askUserQuestionsTool } from "./ask-user";
export { getTools, getTool, TOOL_NAMES, READ_ONLY_TOOLS, ASK_TOOLS } from "./registry";
export { checkDesignTool, checkVirtualFiles } from "./design-tools";
