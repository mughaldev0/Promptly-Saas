import { beforeEach, describe, expect, it } from "vitest";
import { getVoiceRepliesMode, setVoiceRepliesMode, shouldAttachVoice, voiceDurationFor, VOICE_REPLIES_KEY } from "@/lib/studio-reducer";

describe("voice replies setting", () => {
  beforeEach(() => localStorage.removeItem(VOICE_REPLIES_KEY));

  it("defaults to 'Only when I use voice'", () => {
    expect(getVoiceRepliesMode()).toBe("voice");
  });

  it("persists the chosen mode", () => {
    setVoiceRepliesMode("always");
    expect(localStorage.getItem(VOICE_REPLIES_KEY)).toBe("always");
    expect(getVoiceRepliesMode()).toBe("always");
    setVoiceRepliesMode("off");
    expect(getVoiceRepliesMode()).toBe("off");
  });

  it("never attaches a voice bubble by default (text-only replies)", () => {
    expect(shouldAttachVoice(getVoiceRepliesMode(), false)).toBe(false);
  });

  it("attaches a voice bubble when the user's last message was voice", () => {
    expect(shouldAttachVoice("voice", true)).toBe(true);
    expect(shouldAttachVoice("voice", false)).toBe(false);
  });

  it("attaches for every reply in 'always' mode and never in 'off' mode", () => {
    expect(shouldAttachVoice("always", false)).toBe(true);
    expect(shouldAttachVoice("off", true)).toBe(false);
  });
});

describe("voiceDurationFor", () => {
  it("estimates about 14 characters per second", () => {
    expect(voiceDurationFor("x".repeat(140))).toBe(10);
  });

  it("clamps to a 3s minimum and 60s maximum", () => {
    expect(voiceDurationFor("hi")).toBe(3);
    expect(voiceDurationFor("x".repeat(5000))).toBe(60);
  });
});
