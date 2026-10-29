/** Untrusted-input guards for imported token files. Contents are data, never instructions. */

export const MAX_FILE_BYTES = 500 * 1024;
export const MAX_FILES = 40;

export class ImportLimitError extends Error {
  code = "IMPORT_LIMIT";
}

export function assertLimits(files: { name: string; size: number }[]): void {
  if (files.length > MAX_FILES) throw new ImportLimitError(`At most ${MAX_FILES} files per import (got ${files.length}).`);
  const big = files.find((f) => f.size > MAX_FILE_BYTES);
  if (big) throw new ImportLimitError(`${big.name} is larger than 500 KB.`);
}

/** Removes url(), @import, expression(), javascript: and HTML tags. */
export function sanitizeText(text: string): string {
  return text
    .replace(/<\/?[a-z][^>]*>/gi, "")
    .replace(/@import[^;\n]*;?/gi, "")
    .replace(/url\s*\([^)]*\)/gi, "")
    .replace(/expression\s*\([^)]*\)/gi, "")
    .replace(/javascript\s*:/gi, "");
}

/** Short, plain description safe to show and to pass to the agent as data. */
export function sanitizeDescription(text: string | undefined, max = 280): string {
  return sanitizeText(String(text ?? "")).replace(/\s+/g, " ").trim().slice(0, max);
}
