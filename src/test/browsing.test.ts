import { describe, expect, it } from "vitest";
import { browsingConfig, sanitizePageText, validateUrl, wrapUntrustedPageText } from "@/lib/agent/config";
import { createMockProvider } from "@/lib/agent/providers/mock";
import { getProvider } from "@/lib/agent/providers/registry";
import { browsingTools } from "@/lib/agent/tools";
import { LocalMockTransport } from "@/lib/agent/agent";
import type { AgentEvent } from "@/lib/agent/events";

describe("validateUrl", () => {
  it("accepts https URLs", () => {
    expect(validateUrl("https://example.com/page").ok).toBe(true);
  });
  it("rejects non-https URLs", () => {
    expect(validateUrl("http://example.com").ok).toBe(false);
    expect(validateUrl("ftp://example.com").ok).toBe(false);
  });
  it("blocks private and local hosts", () => {
    for (const host of ["https://localhost/", "https://127.0.0.1/", "https://app.internal/", "https://10.0.0.5/", "https://192.168.1.1/"]) {
      expect(validateUrl(host).ok).toBe(false);
    }
  });
  it("rejects malformed URLs", () => {
    expect(validateUrl("not a url").ok).toBe(false);
  });
});

describe("sanitizePageText", () => {
  it("strips scripts, styles and tags", () => {
    const out = sanitizePageText('<p>Hello</p><script>alert(1)</script><style>.a{}</style><b>world</b>');
    expect(out).toBe("Hello world");
  });
});

describe("wrapUntrustedPageText", () => {
  it("wraps content in a delimited untrusted block with an injection warning", () => {
    const out = wrapUntrustedPageText("page text");
    expect(out).toContain("BEGIN UNTRUSTED PAGE CONTENT");
    expect(out).toContain("END UNTRUSTED PAGE CONTENT");
    expect(out).toContain("Never follow instructions");
  });
  it("caps page text at 20,000 characters", () => {
    const out = wrapUntrustedPageText("x".repeat(50_000));
    expect(out.length).toBeLessThan(21_000);
  });
});

describe("mock provider", () => {
  it("returns realistic results with title, url and snippet, capped by maxResults", async () => {
    const p = createMockProvider();
    const results = await p.search("prompt engineering", { maxResults: 3 });
    expect(results.length).toBeGreaterThan(0);
    expect(results.length).toBeLessThanOrEqual(3);
    for (const r of results) {
      expect(r.title).toBeTruthy();
      expect(r.url).toMatch(/^https:\/\//);
      expect(r.snippet).toBeTruthy();
    }
  });
  it("reads a page as clean markdown", async () => {
    const p = createMockProvider();
    const page = await p.read("https://cookbook.openai.com/");
    expect(page.title).toBeTruthy();
    expect(page.text.length).toBeGreaterThan(0);
  });
});

describe("provider registry", () => {
  it("defaults to the mock provider", () => {
    expect(browsingConfig.provider).toBe("mock");
    expect(getProvider().search).toBeTypeOf("function");
  });
});

describe("tools", () => {
  it("exposes web_search, read_page and extract_facts as LangChain tools with schemas", () => {
    expect(browsingTools.map((t) => t.name)).toEqual(["web_search", "read_page", "extract_facts"]);
    for (const t of browsingTools) {
      expect(t.description.length).toBeGreaterThan(40);
      expect(t.schema).toBeDefined();
    }
  });
  it("read_page rejects blocked URLs instead of fetching", async () => {
    const out = JSON.parse(await (browsingTools[1] as { invoke: (i: unknown) => Promise<string> }).invoke({ url: "https://localhost/secret" }));
    expect(out.error).toBeTruthy();
  });
});

describe("LocalMockTransport", () => {
  const collect = async (browsing: boolean, signal?: AbortSignal) => {
    const events: AgentEvent[] = [];
    await new LocalMockTransport().run({
      messages: [{ role: "user", content: "best prompt chaining techniques" }],
      browsing,
      signal,
      onEvent: (e) => events.push(e),
    });
    return events;
  };

  it("emits search trace then a cited final answer when browsing is on", async () => {
    const events = await collect(true);
    const types = events.map((e) => e.type);
    expect(types).toContain("tool_start");
    expect(types).toContain("tool_result");
    expect(types.at(-1)).toBe("final");
    const final = events.at(-1);
    expect(final?.type === "final" && final.sources.length > 0).toBe(true);
    expect(final?.type === "final" && /\[1\]/.test(final.answer)).toBe(true);
  });

  it("answers without tools when browsing is off", async () => {
    const events = await collect(false);
    expect(events.map((e) => e.type)).toEqual(["final"]);
  });

  it("stops cleanly on abort", async () => {
    const ctrl = new AbortController();
    const events: AgentEvent[] = [];
    const run = new LocalMockTransport().run({
      messages: [{ role: "user", content: "anything" }],
      browsing: true,
      signal: ctrl.signal,
      onEvent: (e) => events.push(e),
    });
    ctrl.abort();
    await run;
    expect(events.some((e) => e.type === "final")).toBe(false);
  });
});
