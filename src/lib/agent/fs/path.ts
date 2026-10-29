import { fsErrors, fsLimits } from "./config";
import { FsError } from "./types";

/**
 * Normalizes a user/agent-supplied path to a POSIX path relative to the
 * project root. Rejects absolute paths, ".." segments, null bytes,
 * backslashes, over-long paths and over-long segments.
 */
export function normalizePath(raw: string): string {
  if (typeof raw !== "string" || !raw.trim()) {
    throw new FsError(fsErrors.INVALID_PATH, "Path is empty", "Pass a path like src/App.tsx");
  }
  const trimmed = raw.trim();
  if (trimmed.split("").some((c) => c.charCodeAt(0) === 0)) {
    throw new FsError(fsErrors.INVALID_PATH, "Path contains a null byte");
  }
  if (trimmed.split("").some((c) => c.charCodeAt(0) === 0)) {
    throw new FsError(fsErrors.INVALID_PATH, "Backslashes are not allowed", "Use forward slashes: src/App.tsx");
  }
  if (trimmed.startsWith("/") || /^[a-zA-Z]:[\\/]/.test(trimmed)) {
    throw new FsError(fsErrors.INVALID_PATH, `Absolute path "${trimmed}" is not allowed`, "Use a path relative to the project root");
  }
  if (trimmed.length > fsLimits.maxPathLength) {
    throw new FsError(fsErrors.INVALID_PATH, `Path is longer than ${fsLimits.maxPathLength} characters`);
  }
  const segments = trimmed.split("/").filter((s) => s !== "" && s !== ".");
  for (const segment of segments) {
    if (segment === "..") {
      throw new FsError(fsErrors.INVALID_PATH, `".." segments are not allowed in "${trimmed}"`, "Stay inside the project root");
    }
    if (segment.length > fsLimits.maxSegmentLength) {
      throw new FsError(fsErrors.INVALID_PATH, `Path segment "${segment.slice(0, 24)}…" is longer than ${fsLimits.maxSegmentLength} characters`);
    }
  }
  if (segments.length === 0) {
    throw new FsError(fsErrors.INVALID_PATH, "Path resolves to the project root", "Pass a file or folder path");
  }
  return segments.join("/");
}

/** Paths the agent may never write, rename into or delete. */
export function isBlockedPath(path: string): boolean {
  return (
    path === "node_modules" ||
    path.startsWith("node_modules/") ||
    path === ".git" ||
    path.startsWith(".git/") ||
    path === ".env" ||
    path.startsWith(".env.") ||
    path.startsWith(".env/")
  );
}

/** normalizePath + blocked-path check, for any mutating operation. */
export function normalizeWritablePath(raw: string): string {
  const path = normalizePath(raw);
  if (isBlockedPath(path)) {
    throw new FsError(
      fsErrors.BLOCKED_PATH,
      `Writing to "${path}" is not allowed`,
      "node_modules/, .git/ and .env* are protected; choose another path",
    );
  }
  return path;
}

export function parentDir(path: string): string | null {
  const i = path.lastIndexOf("/");
  return i === -1 ? null : path.slice(0, i);
}

export function baseName(path: string): string {
  const i = path.lastIndexOf("/");
  return i === -1 ? path : path.slice(i + 1);
}

/** True if `child` equals `dir` or lives underneath it. */
export function isUnder(child: string, dir: string): boolean {
  return child === dir || child.startsWith(dir + "/");
}

/** Depth of a path in segments ("src/App.tsx" -> 2). */
export function depthOf(path: string): number {
  return path.split("/").length;
}
