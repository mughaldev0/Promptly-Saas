# Browsing agent

The Studio composer has a **Browsing** toggle. When on, the agent searches the web and reads pages before answering, showing a live tool trace and cited sources.

## Current state

Everything runs on a **mock provider** with realistic fake results and 400–900ms latency. There are no API keys and no real network calls. The architecture is ready for real providers.

## Switching providers

1. Set `browsingConfig.provider` in `src/lib/agent/config.ts` to `tavily`, `brave`, `serper`, `exa` or `firecrawl`.
2. Implement the matching stub in `src/lib/agent/providers/` — each file documents the expected request shape.
3. **Do this server-side.** Real browsing must run in a Supabase Edge Function (or similar): browsers block most cross-origin page fetches (CORS), and API keys must never ship in the frontend bundle. The frontend should call one endpoint, `POST /api/agent`, and stream events over SSE — swap `LocalMockTransport` for `HttpSseTransport` in `src/lib/agent/agent.ts`.

## Free / cheap options to try first

- **Search:** [Tavily](https://tavily.com) (free tier, built for agents) or [Brave Search API](https://brave.com/search/api/) (generous free tier).
- **Page reading:** [Jina Reader](https://jina.ai/reader) (`https://r.jina.ai/<url>` — free, returns clean markdown) or [Firecrawl](https://firecrawl.dev) (free credits, markdown extraction).

## Adding a new tool

1. Create `src/lib/agent/tools/<name>.ts` using LangChain `tool()` with a zod schema.
2. Write a precise `description` for the model: when to use it, when NOT to use it, what it returns.
3. Talk only to the `SearchProvider` / `PageReader` interfaces — never to a vendor directly.
4. Export it from `src/lib/agent/tools/index.ts` (respect the 3-tool-calls-per-step cap in config).

## Security guardrails (built in)

- Every URL is validated: **https only**; private/local hosts (`localhost`, `127.0.0.1`, `*.internal`, `10.*`, `192.168.*`) are blocked.
- Page text is **capped at 20,000 characters**, scripts/styles stripped.
- Never follow more than **2 redirects**; requests **time out at 12s** and are cancellable via `AbortSignal`.
- At most **3 tool calls per step**, **6 steps** per run.
- All fetched page text is treated as **untrusted data**: it is wrapped in a clearly delimited block with an explicit instruction never to follow instructions found inside pages (prompt-injection guard).
