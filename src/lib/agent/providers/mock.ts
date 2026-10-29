/**
 * Default mock provider: realistic fake results with 400–900ms latency and
 * zero network calls. Used until a real provider key is configured server-side.
 */
import type { BrowsingProvider, PageContent, SearchResult } from "./types";

const delay = (signal?: AbortSignal) =>
  new Promise<void>((resolve, reject) => {
    if (signal?.aborted) {
      reject(new DOMException("Aborted", "AbortError"));
      return;
    }
    const ms = 400 + Math.random() * 500;
    const t = setTimeout(resolve, ms);
    signal?.addEventListener("abort", () => {
      clearTimeout(t);
      reject(new DOMException("Aborted", "AbortError"));
    });
  });

const POOL: SearchResult[] = [
  { title: "OpenAI Cookbook — prompting techniques", url: "https://cookbook.openai.com/", snippet: "Recipes and examples for prompt engineering, chaining and tool use with language models.", publishedAt: "2026-09-12" },
  { title: "Anthropic Docs — prompt engineering overview", url: "https://docs.anthropic.com/en/docs/build-with-claude/prompt-engineering/overview", snippet: "Best practices for role, context and task framing, with worked examples of chained prompts.", publishedAt: "2026-08-30" },
  { title: "LangChain — structured tools with zod", url: "https://js.langchain.com/docs/concepts/tools/", snippet: "How to define agent tools with zod schemas and bind them to a chat model.", publishedAt: "2026-07-18" },
  { title: "Smashing Magazine — designing AI assistants", url: "https://www.smashingmagazine.com/category/ai/", snippet: "Articles on assistant UX: streaming answers, citations and transparent tool traces.", publishedAt: "2026-06-02" },
  { title: "MDN — AbortController", url: "https://developer.mozilla.org/en-US/docs/Web/API/AbortController", snippet: "Reference for cancelling async work such as fetches and agent tool calls.", publishedAt: "2025-11-21" },
  { title: "PromptingGuide.ai — chain-of-thought", url: "https://www.promptingguide.ai/techniques/cot", snippet: "Survey of reasoning techniques and when multi-step prompt chains outperform single prompts.", publishedAt: "2026-05-14" },
  { title: "The Verge — AI product launches", url: "https://www.theverge.com/ai-artificial-intelligence", snippet: "Coverage of new AI assistants and agent tooling released this year.", publishedAt: "2026-10-20" },
];

export function createMockProvider(): BrowsingProvider {
  return {
    async search(query, { maxResults, signal }) {
      await delay(signal);
      const terms = query.toLowerCase().split(/\W+/).filter(Boolean);
      const scored = POOL.map((r) => ({
        r,
        score: terms.filter((t) => `${r.title} ${r.snippet}`.toLowerCase().includes(t)).length,
      }));
      scored.sort((a, b) => b.score - a.score);
      const picked = scored.slice(0, maxResults).map((s) => s.r);
      // Guarantee a realistic non-empty result set even for off-topic queries.
      return picked.length ? picked : POOL.slice(0, maxResults);
    },
    async read(url, { signal } = {}) {
      await delay(signal);
      const match = POOL.find((r) => r.url === url);
      const title = match?.title ?? new URL(url).hostname;
      const body = [
        `# ${title}`,
        "",
        match?.snippet ?? "Mock page content for this URL.",
        "",
        "Key points:",
        `- The page covers ${title.toLowerCase()} with practical examples.`,
        "- It recommends clear role, context and task sections in every prompt.",
        "- It notes that chained prompts should hand named variables between steps.",
        "- It suggests citing sources inline with numbered markers like [1] and [2].",
      ].join("\n");
      return { url, title, text: body } satisfies PageContent;
    },
  };
}
