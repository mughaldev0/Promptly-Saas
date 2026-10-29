import { diffLines } from "diff";

export interface DiffHunk {
  /** 1-based line in the old file where the hunk starts. */
  oldStart: number;
  /** 1-based line in the new file where the hunk starts. */
  newStart: number;
  added: number;
  removed: number;
}

export interface DiffStats {
  added: number;
  removed: number;
  hunks: DiffHunk[];
}

/** Line-based diff stats between two file contents. */
export function diffStats(oldContent: string, newContent: string): DiffStats {
  const parts = diffLines(oldContent, newContent);
  const stats: DiffStats = { added: 0, removed: 0, hunks: [] };
  let oldLine = 1;
  let newLine = 1;
  for (const part of parts) {
    const count = part.count ?? 0;
    if (part.added) {
      stats.added += count;
      stats.hunks.push({ oldStart: oldLine, newStart: newLine, added: count, removed: 0 });
      newLine += count;
    } else if (part.removed) {
      stats.removed += count;
      const last = stats.hunks.at(-1);
      if (last && last.removed === 0 && last.newStart + last.added === newLine) {
        // Merge an add directly following a remove into one hunk.
        last.removed = count;
        last.oldStart = Math.min(last.oldStart, oldLine);
      } else {
        stats.hunks.push({ oldStart: oldLine, newStart: newLine, added: 0, removed: count });
      }
      oldLine += count;
    } else {
      oldLine += count;
      newLine += count;
    }
  }
  return stats;
}
