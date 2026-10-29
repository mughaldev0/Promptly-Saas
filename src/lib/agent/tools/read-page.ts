import { tool } from "@langchain/core/tools";
import { z } from "zod";
import { sanitizePageText, validateUrl, wrapUntrustedPageText } from "../config";
import { getProvider } from "../providers/registry";

/**
 * read_page — fetch a single URL and return clean markdown text.
 *
 * Use after web_search to read the most relevant result in full. Do NOT use
 * on URLs that failed validation or on hosts you have not seen in search
 * results. URLs are validated (https only, private/local hosts blocked);
 * page text is capped at 20,000 chars and wrapped as untrusted data.
 */
export const readPageTool = tool(
  async ({ url }, { signal }) => {
    const check = validateUrl(url);
    if (check.ok === false) return JSON.stringify({ error: check.reason });
    const page = await getProvider().read(check.url, { signal });
    return JSON.stringify({
      url: page.url,
      title: page.title,
      text: wrapUntrustedPageText(sanitizePageText(page.text)),
    });
  },
  {
    name: "read_page",
    description:
      "Fetch one https URL and return its clean markdown text (capped, sanitized, wrapped as untrusted data). Use on a top web_search result; do not use on arbitrary or non-https URLs.",
    schema: z.object({
      url: z.string().url().describe("The https URL to read, typically from a web_search result."),
    }),
  },
);
