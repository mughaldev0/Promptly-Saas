import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { act, render, screen, fireEvent, waitFor } from "@testing-library/react";
import { prepareText, splitChunks, stripForSpeech, TtsError, MAX_SPOKEN_CHARS } from "@/lib/tts/prepare";
import { generateReplyAudio, clearPartial } from "@/lib/tts/export";
import { setProviderChainForTests } from "@/lib/tts/registry";
import { DemoToneProvider, HttpTtsProvider, type SpeechProvider, type SynthOptions } from "@/lib/tts/providers";
import { useReplyExport, exportVisible } from "@/hooks/use-reply-export";
import { ReplyExportBubble } from "@/components/studio/ReplyExportBubble";

const tone = (n = 2400) => ({ samples: Float32Array.from({ length: n }, (_, i) => Math.sin(i / 5) * 0.3), sampleRate: 24000 });

function fakeProvider(name: string, opts: { langs?: string[]; available?: boolean; gate?: boolean } = {}) {
  const calls: string[] = [];
  const gates: (() => void)[] = [];
  const p: SpeechProvider & { calls: string[]; release: () => void } = {
    name, kind: "speech", calls,
    available: () => opts.available ?? true,
    supports: (l) => !opts.langs || opts.langs.includes(l),
    async synthesize(text: string, o: SynthOptions) {
      calls.push(text);
      if (opts.gate) await new Promise<void>((r, j) => { gates.push(r); o.signal?.addEventListener("abort", () => j(new TtsError("aborted", "Cancelled"))); });
      return tone();
    },
    release: () => gates.splice(0).forEach((g) => g()),
  };
  return p;
}

beforeEach(() => {
  clearPartial();
  localStorage.clear();
  let n = 0;
  Object.assign(URL, { createObjectURL: vi.fn(() => `blob:${++n}`), revokeObjectURL: vi.fn() });
});
afterEach(() => setProviderChainForTests(null));

describe("prepare", () => {
  it("strips markdown, code, links, tables and file paths", () => {
    const out = stripForSpeech("## Title\nSee [docs](https://x.dev) in src/lib/tts/export.ts.\n```js\nconst a=1\n```\n| a | b |\n|---|---|\n**Done**");
    expect(out).not.toMatch(/```|\[|\]|https|export\.ts|\*\*|\||---/);
    expect(out).toMatch(/Title/);
    expect(out).toMatch(/Done/);
  });
  it("splits into chunks of at most 300 chars, never mid-word", () => {
    const text = Array.from({ length: 200 }, (_, i) => `word${i}`).join(" ") + ". Short one.";
    const chunks = splitChunks(text);
    expect(chunks.every((c) => c.length <= 300)).toBe(true);
    const words = new Set(text.replace(/\./g, "").split(" "));
    for (const c of chunks) for (const w of c.replace(/\./g, "").split(" ")) expect(words.has(w)).toBe(true);
  });
  it("asks before converting more than 5,000 characters, and rejects empty text", () => {
    const long = "Hello world. ".repeat(600);
    expect(() => prepareText(long)).toThrow(expect.objectContaining({ code: "too-long" }));
    const ok = prepareText(long, { allowTruncate: true });
    expect(ok.text.length).toBeLessThanOrEqual(MAX_SPOKEN_CHARS);
    expect(ok.truncated).toBe(true);
    expect(() => prepareText("```x```")).toThrow(expect.objectContaining({ code: "empty" }));
  });
});

describe("providers", () => {
  it("tries server, then local neural, then errors; the tone generator is never used without the dev flag", async () => {
    const local = fakeProvider("local");
    const server = fakeProvider("server", { available: false });
    setProviderChainForTests([server, local, new DemoToneProvider()]);
    const a = await generateReplyAudio("m1", "Hello there.");
    expect(a.providerName).toBe("local");
    expect(a.demo).toBe(false);

    const live = fakeProvider("server");
    setProviderChainForTests([live, local, new DemoToneProvider()]);
    expect((await generateReplyAudio("m2", "Hello there.")).providerName).toBe("server");

    setProviderChainForTests([new HttpTtsProvider(null), fakeProvider("local", { available: false }), new DemoToneProvider()]);
    await expect(generateReplyAudio("m3", "Hello there.")).rejects.toMatchObject({ code: "no-voice" });

    localStorage.setItem("promptly:dev-demo-audio", "1");
    expect((await generateReplyAudio("m4", "Hello there.")).demo).toBe(true);
  });
  it("unsupported language gives the no-voice error, not a fake file", async () => {
    setProviderChainForTests([new HttpTtsProvider(null), fakeProvider("local", { langs: ["en"] }), new DemoToneProvider()]);
    await expect(generateReplyAudio("m1", "Привет, как дела? Это тест на русском языке.")).rejects.toThrow("No voice available for this language yet");
  });
  it("produces a real file with duration > 0 and real peaks", async () => {
    setProviderChainForTests([fakeProvider("local")]);
    const a = await generateReplyAudio("m1", "One sentence. Two sentence.");
    expect(a.blob.size).toBeGreaterThan(44);
    expect(a.duration).toBeGreaterThan(0.2);
    expect(a.peaks).toHaveLength(38);
    expect(Math.max(...a.peaks)).toBe(1);
  });
});

function Harness({ text = "Hello there. How are you?" }: { text?: string }) {
  const exp = useReplyExport(0);
  const e = exp.entry("m1");
  return (
    <div>
      <button onClick={() => exp.click("m1", text)}>icon</button>
      <span data-testid="status">{e.status}</span>
      {exportVisible(e) && <ReplyExportBubble id="m1" entry={e} onCancel={() => exp.cancel("m1")} onRetry={() => exp.retry("m1")} onDismiss={() => exp.dismiss("m1")} onClose={() => exp.close("m1")} onConfirm={() => exp.confirmTruncate("m1")} />}
    </div>
  );
}
const noDownload = (c: HTMLElement) => {
  expect(screen.queryByRole("button", { name: /download/i })).toBeNull();
  expect(c.querySelector("a[download]")).toBeNull();
  expect(c.innerHTML).not.toMatch(/blob:/);
};

describe("export bubble", () => {
  it("shows no download control while idle or generating; only after a real file exists", async () => {
    const p = fakeProvider("local", { gate: true });
    setProviderChainForTests([p]);
    const { container } = render(<Harness />);
    noDownload(container);
    fireEvent.click(screen.getByText("icon"));
    await waitFor(() => expect(screen.getByTestId("status").textContent).toBe("generating"));
    noDownload(container);
    expect(URL.createObjectURL).not.toHaveBeenCalled();
    expect(screen.getByRole("progressbar", { name: "Audio progress" })).toBeTruthy();
    await act(async () => { p.release(); await new Promise((r) => setTimeout(r, 0)); });
    await waitFor(() => expect(screen.getByTestId("status").textContent).toBe("generating"));
    await waitFor(() => expect(screen.getByRole("progressbar", { name: "Audio progress" }).getAttribute("aria-valuenow")).toBe("50"));
    await act(async () => { p.release(); });
    const btn = await screen.findByRole("button", { name: /Download audio as (MP4|WAV)/ });
    let name = "";
    const click = vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(function (this: HTMLAnchorElement) { name = this.download; });
    fireEvent.click(btn);
    expect(name).toMatch(/^promptly-reply-\d+\.(mp4|wav)$/);
    click.mockRestore();
  });

  it("errors show Retry and Dismiss but no download", async () => {
    setProviderChainForTests([new HttpTtsProvider(null), fakeProvider("local", { langs: ["en"] })]);
    const { container } = render(<Harness text="Привет, как дела? Это тест на русском языке." />);
    fireEvent.click(screen.getByText("icon"));
    await screen.findByText("Couldn't generate audio");
    expect(screen.getByText("Retry")).toBeTruthy();
    expect(screen.getByText("Dismiss")).toBeTruthy();
    noDownload(container);
  });

  it("cancel aborts synthesis and returns to idle", async () => {
    const p = fakeProvider("local", { gate: true });
    setProviderChainForTests([p]);
    render(<Harness />);
    fireEvent.click(screen.getByText("icon"));
    await waitFor(() => expect(p.calls.length).toBe(1));
    fireEvent.click(screen.getByLabelText("Cancel audio"));
    expect(screen.getByTestId("status").textContent).toBe("idle");
    expect(screen.queryByRole("group", { name: "Reply audio" })).toBeNull();
    expect(URL.createObjectURL).not.toHaveBeenCalled();
  });

  it("reuses the cached blob on a second click without synthesizing again, and revokes on unmount", async () => {
    const p = fakeProvider("local");
    setProviderChainForTests([p]);
    const { unmount } = render(<Harness text="Just one sentence." />);
    fireEvent.click(screen.getByText("icon"));
    await screen.findByRole("button", { name: /Download audio/ });
    fireEvent.click(screen.getByLabelText("Close audio"));
    expect(screen.queryByRole("button", { name: /Download audio/ })).toBeNull();
    fireEvent.click(screen.getByText("icon"));
    expect(await screen.findByRole("button", { name: /Download audio/ })).toBeTruthy();
    expect(p.calls).toHaveLength(1);
    unmount();
    expect(URL.revokeObjectURL).toHaveBeenCalledWith("blob:1");
  });

  it("long replies ask first instead of truncating silently", async () => {
    setProviderChainForTests([fakeProvider("local")]);
    render(<Harness text={"Hello world. ".repeat(600)} />);
    fireEvent.click(screen.getByText("icon"));
    fireEvent.click(await screen.findByText("Convert the first 5,000 characters"));
    expect(await screen.findByRole("button", { name: /Download audio/ }, { timeout: 15000 })).toBeTruthy();
  }, 20000);
});
