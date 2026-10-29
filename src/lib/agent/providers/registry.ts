/**
 * Provider registry. getProvider() reads browsingConfig.provider and returns
 * the matching implementation; it defaults to the mock provider so the app
 * always works with zero API keys.
 */
import { browsingConfig } from "../config";
import { createMockProvider } from "./mock";
import { createTavilyProvider } from "./tavily";
import { createBraveProvider } from "./brave";
import { createSerperProvider } from "./serper";
import { createExaProvider } from "./exa";
import { createFirecrawlProvider } from "./firecrawl";
import type { BrowsingProvider } from "./types";

export function getProvider(): BrowsingProvider {
  switch (browsingConfig.provider) {
    case "mock":
      return createMockProvider();
    case "tavily":
      return createTavilyProvider();
    case "brave":
      return createBraveProvider();
    case "serper":
      return createSerperProvider();
    case "exa":
      return createExaProvider();
    case "firecrawl":
      return createFirecrawlProvider();
  }
}
