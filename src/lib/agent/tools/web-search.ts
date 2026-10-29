import { tool } from "@langchain/core/tools";
import { z } from "zod";
import { browsingConfig } from "../config";
import { getProvider } from "../providers/registry";

/**
 * web_search — search the web for current information.
 *
 * Use when the user asks about recent facts, tools, docs or comparisons that
 * may not be in the model's training data. Do NOT use for questions the model
 * can answer from general knowledge. Returns compact JSON: an array of
 * { title, url, snippet, publishedAt? }.
 */
export const webSearchTool = tool(
  async ({ query, maxResults }, { signal }) => {
    const results = await getProvider().search(query, {
      maxResults: Math.min(maxResults ?? browsingConfig.maxResults, browsingConfig.maxResults),
      signal,
    });
    return JSON.stringify(results);
  },
  {
    name: "web_search",
    description:
      "Search the web for current information. Use for recent facts, tools, docs or comparisons; do not use for general knowledge the model already has. Returns JSON: { title, url, snippet, publishedAt? }[].",
    schema: z.object({
      query: z.string().min(2).describe("The search query, phrased like a human web search."),
      maxResults: z.number().int().min(1).max(browsingConfig.maxResults).optional().describe("Max results to return (default 5)."),
    }),
  },
);
