import { describe, expect, it, vi, beforeEach, afterEach } from "vitest";
import { act, renderHook, render, fireEvent, screen } from "@testing-library/react";
import { studioReducer, initialState } from "@/lib/studio-reducer";
import { useMessageAudio, audioStatus } from "@/hooks/use-message-audio";
import { demoExportTts, DEMO_SAMPLE_RATE, estimateDuration, stripMarkdown, speakWithBrowser, claimPlayback, downloadBlob } from "@/lib/tts";
import { ReplyAudioBubble } from "@/components/studio/ReplyAudioBubble";

class FakeUtterance { text: string; onend?: () => void; onboundary?: () => void; onerror?: () => void; lang = ""; rate = 1; voice = null; constructor(t: string) { this.text = t; } }
const synth = { speak: vi.fn(), cancel: vi.fn(), pause: vi.fn(), resume: vi.fn(), getVoices: () => [] };

beforeEach(() => {
  vi.stubGlobal("SpeechSynthesisUtterance", FakeUtterance);
  Object.defineProperty(window, "speechSynthesis", { value: synth, configurable: true });
  Object.values(synth).forEach((f) => typeof f === "function" && "mockClear" in f && (f as any).mockClear());
});
afterEach(() => vi.unstubAllGlobals());

describe("reply audio", () => {
  it("a finished chain produces zero voice bubbles by default", () => {
    let s = studioReducer(initialState, { type: "START", idea: "x" });
    s = studioReducer(s, { type: "ADD_MESSAGE", message: { id: "m1", kind: "assistant", text: "Your chain is ready.", actions: true } });
    s = studioReducer(s, { type: "PHASE", phase: "done" });
    expect(s.messages.filter((m) => m.kind === "user-voice" || "voice" in m)).toHaveLength(0);
    const { result } = renderHook(() => useMessageAudio(0));
    expect(audioStatus(result.current.audio.m1)).toBe("none");
  });

  it("Listen creates one bubble; clicking again removes it and cancels speech", () => {
    const { result } = renderHook(() => useMessageAudio(0));
    act(() => result.current.toggleListen("m1"));
    expect(Object.values(result.current.audio).filter((a) => a.listen)).toHaveLength(1);
    const { unmount } = render(<ReplyAudioBubble id="m1" text="Hello there. How are you?" mode="listen" autoPlay onClose={() => {}} />);
    expect(synth.speak).toHaveBeenCalled();
    act(() => result.current.toggleListen("m1"));
    unmount();
    expect(result.current.audio.m1.listen).toBe(false);
    expect(synth.cancel).toHaveBeenCalled();
  });

  it("starting a second playback stops the first", () => {
    const a = { ...speakWithBrowser("one"), stop: vi.fn() };
    const b = { ...speakWithBrowser("two"), stop: vi.fn() };
    const stopped = vi.fn();
    claimPlayback("a", a, stopped);
    claimPlayback("b", b);
    expect(a.stop).toHaveBeenCalledTimes(1);
    expect(stopped).toHaveBeenCalled();
    expect(b.stop).not.toHaveBeenCalled();
  });

  it("demo-export returns a valid WAV for the text estimate", async () => {
    const text = "x".repeat(140);
    const blob = await demoExportTts.synthesize(text);
    const buf = await new Promise<ArrayBuffer>((r) => { const f = new FileReader(); f.onload = () => r(f.result as ArrayBuffer); f.readAsArrayBuffer(blob); });
    const v = new DataView(buf);
    const tag = (o: number) => String.fromCharCode(...[0, 1, 2, 3].map((i) => v.getUint8(o + i)));
    expect(tag(0)).toBe("RIFF");
    expect(tag(8)).toBe("WAVE");
    expect(v.getUint32(24, true)).toBe(DEMO_SAMPLE_RATE);
    expect(v.getUint32(40, true)).toBe(estimateDuration(text) * DEMO_SAMPLE_RATE * 2);
    expect(blob.type).toBe("audio/wav");
  });

  it("download saves the right filename and revokes the object URL", async () => {
    vi.useFakeTimers();
    const create = vi.fn(() => "blob:x"); const revoke = vi.fn();
    Object.assign(URL, { createObjectURL: create, revokeObjectURL: revoke });
    let name = "";
    const click = vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(function (this: HTMLAnchorElement) { name = this.download; });
    const blob = new Blob(["a"], { type: "audio/wav" });
    render(<ReplyAudioBubble id="m1" text="hi" mode="export" status="ready" blob={{ blob, url: "blob:cached" }} onClose={() => {}} />);
    fireEvent.click(screen.getByLabelText("Download audio as file"));
    expect(name).toMatch(/^promptly-reply-\d+\.wav$/);
    vi.runAllTimers();
    expect(revoke).toHaveBeenCalledWith("blob:x");
    click.mockRestore(); vi.useRealTimers();
    void downloadBlob;
  });

  it("strips code fences and link syntax before speaking", () => {
    const out = stripMarkdown("See [docs](https://x.dev).\n```js\nconst a=1\n```\n**Done**");
    expect(out).toBe("See docs. Done");
  });
});
