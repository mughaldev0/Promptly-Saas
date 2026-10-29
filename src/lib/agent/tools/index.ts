import { webSearchTool } from "./web-search";
import { readPageTool } from "./read-page";
import { extractFactsTool } from "./extract";

/** Tools available to the agent when Browsing is ON. */
export const browsingTools = [webSearchTool, readPageTool, extractFactsTool];
export { webSearchTool, readPageTool, extractFactsTool };
