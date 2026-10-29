/** Virtual file system types. The agent never touches the real disk. */

export interface VirtualFile {
  /** POSIX path relative to the project root, e.g. "src/App.tsx". */
  path: string;
  content: string;
  /** Syntax label derived from the extension, e.g. "tsx". */
  language: string;
  /** Size in bytes (UTF-8). */
  size: number;
  createdAt: number;
  updatedAt: number;
  /** Bumped on every content change. */
  version: number;
}

export interface SearchMatch {
  path: string;
  /** 1-based line number. */
  line: number;
  preview: string;
}

export interface SearchOptions {
  regex?: boolean;
  glob?: string;
  maxResults?: number;
}

export interface Snapshot {
  id: string;
  label: string;
  at: number;
}

/** A sandboxed, async virtual project. All paths are POSIX, relative to root. */
export interface VirtualFileSystem {
  read(path: string): Promise<VirtualFile>;
  write(path: string, content: string): Promise<VirtualFile>;
  delete(path: string, opts?: { recursive?: boolean }): Promise<void>;
  rename(from: string, to: string): Promise<void>;
  /** Files (not folders) under `path`, up to `depth` levels deep. */
  list(path?: string, depth?: number): Promise<VirtualFile[]>;
  exists(path: string): Promise<boolean>;
  mkdir(path: string): Promise<void>;
  search(query: string, opts?: SearchOptions): Promise<SearchMatch[]>;
  snapshot(label?: string): Promise<string>;
  restore(id: string): Promise<void>;
}

/** Typed error — tools convert these into { ok:false } results, never crash. */
export class FsError extends Error {
  constructor(
    public code: string,
    message: string,
    public hint?: string,
  ) {
    super(message);
    this.name = "FsError";
  }
}
