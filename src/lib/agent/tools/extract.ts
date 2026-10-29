import { tool } from "@langchain/core/tools";
import { z } from "zod";
import { sanitizePageText, validateUrl, wrapUntrustedPageText } from "../config";
import { getProvider } from "../providers/registry";

/**
 * extract_facts — pull facts relevant to a question from one URL.
 *
 * Use when you need a targeted answer from a page rather than its full text,
 * e.g. a price, a version number or a date. Do NOT use for open-ended reading
 * (use read_page instead). Returns compact JSON: { url, facts }.
 */
export const extractFactsTool = tool(
  async ({ url, question }, { signal }) => {
    const check = validateUrl(url);
    if (check.ok === false) return JSON.stringify({ error: check.reason });
    const page = await getProvider().read(check.url, { signal });
    const text = sanitizePageText(page.text);
    const terms = question.toLowerCase().split(/\W+/).filter((t) => t.length > 2);
    const facts = text
      .split(/\n+|(?<=\.)\s+/)
      .filter((line) => terms.some((t) => line.toLowerCase().includes(t)))
      .slice(0, 8);
    return JSON.stringify({
      url: page.url,
      facts: facts.length ? facts : [wrapUntrustedPageText(text.slice(0, 600))],
    });
  },
  {
    name: "extract_facts",
    description:
      "Extract facts relevant to a specific question from one https URL. Use for targeted lookups (prices, dates, versions); use read_page for open-ended reading. Returns JSON: { url, facts: string[] }.",
    schema: z.object({
      url: z.string().url().describe("The https URL to extract from, typically from a web_search result."),
      question: z.string().min(3).describe("The question the extracted facts should answer."),
    }),
  },
);
