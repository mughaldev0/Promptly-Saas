export const MAX_SPOKEN_CHARS = 5000;
export const MAX_CHUNK_CHARS = 300;

export class TtsError extends Error {
  constructor(public code: "empty" | "too-long" | "no-voice" | "aborted" | "provider" | "memory" | "encode", message: string) {
    super(message);
    this.name = "TtsError";
  }
}

/** Strip markdown, code, links, tables, file paths and long identifiers so only readable words remain. */
export function stripForSpeech(text: string): string {
  return text
    .replace(/```[\s\S]*?```/g, " ")
    .replace(/`[^`\n]{25,}`/g, " ")
    .replace(/`([^`]*)`/g, "$1")
    .replace(/^\s*\|?\s*:?-{3,}.*$/gm, " ") // table separators
    .replace(/\|/g, " ")
    .replace(/!?\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/https?:\/\/\S+/g, " ")
    .replace(/(?:^|\s)(?:\.{0,2}\/)?[\w.-]+(?:\/[\w.-]+)+\.\w{1,6}\b/g, " ") // file paths
    .replace(/\b[\w$]*[a-z][A-Z][\w$]*\b(?=[^\w]|$)/g, (m) => (m.length > 20 ? " " : m)) // long camelCase identifiers
    .replace(/\b\w{30,}\b/g, " ")
    .replace(/^\s{0,3}(#{1,6}|>|[-*+]|\d+\.)\s+/gm, "")
    .replace(/[#*_~>{}[\]<=^\\]/g, " ")
    .replace(/[\p{Extended_Pictographic}\uFE0F\u200D]/gu, "")
    .replace(/\s+/g, " ")
    .trim();
}

/** Very small script-based language guess; good enough to pick a provider. */
export function detectLanguage(text: string, fallback = "en"): string {
  const sample = text.slice(0, 600);
  const count = (re: RegExp) => (sample.match(re) ?? []).length;
  const tests: [string, RegExp][] = [
    ["ar", /[\u0600-\u06FF]/g], ["hi", /[\u0900-\u097F]/g], ["zh", /[\u4E00-\u9FFF]/g], ["ja", /[\u3040-\u30FF]/g],
    ["ko", /[\uAC00-\uD7AF]/g], ["ru", /[\u0400-\u04FF]/g], ["el", /[\u0370-\u03FF]/g], ["he", /[\u0590-\u05FF]/g],
  ];
  for (const [lang, re] of tests) if (count(re) > sample.length * 0.2) return lang;
  if (/[ñ¿¡]/i.test(sample)) return "es";
  if (/[çœàèùâêîôû]/i.test(sample) && /\b(le|la|les|et|est)\b/i.test(sample)) return "fr";
  if (/[äöüß]/i.test(sample)) return "de";
  return fallback;
}

/** Split into sentence chunks of at most `max` chars, never mid-word. */
export function splitChunks(text: string, max = MAX_CHUNK_CHARS): string[] {
  const sentences = text.match(/[^.!?。！？]+[.!?。！？]+["')\]]*(?:\s+|$)|[^.!?。！？]+$/g) ?? [text];
  const out: string[] = [];
  for (const raw of sentences) {
    let s = raw.trim();
    while (s.length > max) {
      let cut = s.lastIndexOf(" ", max);
      if (cut <= 0) cut = max; // a single "word" longer than max; unavoidable hard cut
      out.push(s.slice(0, cut).trim());
      s = s.slice(cut).trim();
    }
    if (s) out.push(s);
  }
  return out;
}

export interface PreparedText { text: string; language: string; chunks: string[]; truncated: boolean }

/** PREPARE step. Throws `too-long` unless the caller agreed to convert only the first 5,000 characters. */
export function prepareText(raw: string, opts: { allowTruncate?: boolean; language?: string } = {}): PreparedText {
  let text = stripForSpeech(raw);
  if (!text) throw new TtsError("empty", "This reply has no readable text to turn into speech.");
  let truncated = false;
  if (text.length > MAX_SPOKEN_CHARS) {
    if (!opts.allowTruncate) throw new TtsError("too-long", `This reply is ${text.length.toLocaleString()} characters long.`);
    const cut = text.lastIndexOf(" ", MAX_SPOKEN_CHARS);
    text = text.slice(0, cut > 0 ? cut : MAX_SPOKEN_CHARS);
    truncated = true;
  }
  const language = opts.language ?? detectLanguage(text);
  return { text, language, chunks: splitChunks(text), truncated };
}
