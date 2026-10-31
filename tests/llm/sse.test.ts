import { describe, expect, it } from "vitest";
import { parseSse } from "@/lib/llm/sse";

function streamOf(chunks: string[]): ReadableStream<Uint8Array> {
  const encoder = new TextEncoder();
  return new ReadableStream({
    start(controller) {
      for (const c of chunks) controller.enqueue(encoder.encode(c));
      controller.close();
    },
  });
}

async function collect(chunks: string[], signal?: AbortSignal) {
  const out = [];
  for await (const ev of parseSse(streamOf(chunks), signal)) out.push(ev);
  return out;
}

describe("parseSse", () => {
  it("parses a simple event", async () => {
    expect(await collect(["data: hello\n\n"])).toEqual([{ data: "hello" }]);
  });

  it("handles chunk boundaries inside lines", async () => {
    expect(await collect(["data: hel", "lo wo", "rld\n\n"])).toEqual([{ data: "hello world" }]);
  });

  it("handles CRLF line endings", async () => {
    expect(await collect(["data: a\r\n\r\ndata: b\r\n\r\n"])).toEqual([{ data: "a" }, { data: "b" }]);
  });

  it("ignores comment lines", async () => {
    expect(await collect([": keep-alive\n\ndata: x\n\n"])).toEqual([{ data: "x" }]);
  });

  it("joins multi-line data with newline", async () => {
    expect(await collect(["data: one\ndata: two\n\n"])).toEqual([{ data: "one\ntwo" }]);
  });

  it("captures event names", async () => {
    expect(await collect(["event: message_start\ndata: {}\n\n"])).toEqual([{ event: "message_start", data: "{}" }]);
  });

  it("dispatches a final unterminated event", async () => {
    expect(await collect(["data: tail"])).toEqual([{ data: "tail" }]);
  });

  it("aborts when the signal fires", async () => {
    const ctrl = new AbortController();
    const stream = new ReadableStream<Uint8Array>({ start() {} });
    const promise = (async () => {
      for await (const _ of parseSse(stream, ctrl.signal)) void _;
    })();
    ctrl.abort();
    await expect(promise).rejects.toMatchObject({ name: "AbortError" });
  });
});
