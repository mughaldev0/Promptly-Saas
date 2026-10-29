/**
 * Provider registry. getProvider() reads browsingConfig.provider and returns
 * the matching implementation; it defaults to the mock provider so the app
 * always works with zero API keys.
 */
import { browsingConfig } from "../config";
import { createMockProvider } from "./mock";
import type { BrowsingProvider } from "./types";

export function getProvider(): BrowsingProvider {
  switch (browsingConfig.provider) {
    case "mock":
      return createMockProvider();
    case "tavily": {
      // Lazily imported so stub files never ship real code paths.
      const { createTavilyProvider } = require("./tavily") as typeof import("./tavily");
      return createTavilyProvider();
    }
    case "brave": {
      const { createBraveProvider } = require("./brave") as typeof import("./brave");
      return createBraveProvider();
    }
    case "serper": {
      const { createSerperProvider } = require("./serper") as typeof import("./serper");
      return createSerperProvider();
    }
    case "exa": {
      const { createExaProvider } = require("./exa") as typeof import("./exa");
      return createExaProvider();
    }
    case "firecrawl": {
      const { createFirecrawlProvider } = require("./firecrawl") as typeof import("./firecrawl");
      return createFirecrawlProvider();
    }
  }
}
