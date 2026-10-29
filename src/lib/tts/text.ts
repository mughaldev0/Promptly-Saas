/** Remove markdown so only readable words are spoken. */
export function stripMarkdown(text: string): string {
  return text
    .replace(/```[\s\S]*?```/g, " ")
    .replace(/`([^`]*)`/g, "$1")
    .replace(/!?\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/https?:\/\/\S+/g, " ")
    .replace(/^\s{0,3}(#{1,6}|>|[-*+]|\d+\.)\s+/gm, "")
    .replace(/[#*_~>|]/g, "")
    .replace(/[\p{Extended_Pictographic}\uFE0F\u200D]/gu, "")
    .replace(/\s+/g, " ")
    .trim();
}

/** Estimated spoken seconds: ~14 chars/sec, clamped to 3–120s. */
export function estimateDuration(text: string): number {
  return Math.min(120, Math.max(3, Math.round(text.length / 14)));
}

/** Split into sentence chunks (≤ maxLen chars) to dodge Chrome's ~15s utterance cutoff. */
export function chunkText(text: string, maxLen = 180): string[] {
  const sentences = text.match(/[^.!?]+[.!?]+(?:\s+|$)|[^.!?]+$/g) ?? [text];
  const out: string[] = [];
  for (const raw of sentences) {
    let s = raw.trim();
    while (s.length > maxLen) {
      const cut = s.lastIndexOf(" ", maxLen);
      const at = cut > 40 ? cut : maxLen;
      out.push(s.slice(0, at).trim());
      s = s.slice(at).trim();
    }
    if (s) out.push(s);
  }
  return out;
}

/** Snap a character index to the start of the nearest word. */
export function snapToWord(text: string, index: number): number {
  if (index <= 0) return 0;
  if (index >= text.length) return text.length;
  let i = index;
  while (i > 0 && text[i - 1] !== " ") i--;
  return i;
}
