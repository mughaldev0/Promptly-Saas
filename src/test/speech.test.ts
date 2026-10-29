import { describe, expect, it } from "vitest";
import { chooseVoice, cleanSpeechText, speechSentences } from "@/hooks/use-speech";

describe("browser speech rules", () => {
  it("strips code, markdown, emoji and URLs before reading", () => {
    expect(cleanSpeechText("# Ready **now** 🎉 https://example.com\n```js\nsecret()\n``` [Guide](https://example.com)")).toBe("Ready now Guide");
  });
  it("preserves sentence order", () => {
    expect(speechSentences("First sentence. Second sentence! Third sentence?")).toEqual(["First sentence. ", "Second sentence! ", "Third sentence?"]);
  });
  it("prefers a matching browser language then a natural voice", () => {
    const voices = [{ name: "Google Spanish", lang: "es-ES" }, { name: "Default", lang: "en-US" }, { name: "Natural English", lang: "en-US" }] as SpeechSynthesisVoice[];
    expect(chooseVoice(voices, "en-US")?.name).toBe("Natural English");
  });
});