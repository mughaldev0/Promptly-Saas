import { fsErrors, fsLimits } from "./config";
import { diffStats, type DiffStats } from "./diff";
import { History, inverseOf, type Operation, type OperationGroup } from "./history";
import { languageOf } from "./language";
import { baseName, depthOf, isUnder, normalizePath, normalizeWritablePath, parentDir } from "./path";
import { seedFiles } from "./seed";
import { FsError, type SearchMatch, type SearchOptions, type VirtualFile, type VirtualFileSystem } from "./types";

const byteSize = (content: string) => new TextEncoder().encode(content).length;

const mkFile = (path: string, content: string, existing?: VirtualFile): VirtualFile => ({
  path,
  content,
  language: languageOf(path),
  size: byteSize(content),
  createdAt: existing?.createdAt ?? Date.now(),
  updatedAt: Date.now(),
  version: (existing?.version ?? 0) + 1,
});

export interface TreeNode {
  name: string;
  path: string;
  kind: "file" | "directory";
  size?: number;
  children?: TreeNode[];
}

/**
 * Default in-memory virtual file system. Used in tests and as the fallback
 * when IndexedDB is unavailable. Every mutating call records a reversible
 * operation in its History.
 */
export class MemoryFileSystem implements VirtualFileSystem {
  protected files = new Map<string, VirtualFile>();
  protected dirs = new Set<string>();
  readonly history = new History();

  constructor(seed = true) {
    if (seed) {
      for (const [path, content] of Object.entries(seedFiles)) {
        this.files.set(path, mkFile(path, content));
        this.ensureDirs(path);
      }
    }
  }

  private ensureDirs(path: string): void {
    let dir = parentDir(path);
    while (dir) {
      this.dirs.add(dir);
      dir = parentDir(dir);
    }
  }

  private totalBytes(): number {
    let total = 0;
    for (const f of this.files.values()) total += f.size;
    return total;
  }

  /** Core mutation path: validates, applies, records history. */
  protected apply(op: Operation, record = true): void {
    switch (op.kind) {
      case "write": {
        const existing = this.files.get(op.path) ?? null;
        if (!existing) {
          if (this.files.size >= fsLimits.maxFiles) {
            throw new FsError(fsErrors.TOO_MANY_FILES, `The project is limited to ${fsLimits.maxFiles} files`, "Delete unused files first");
          }
        }
        if (op.after.size > fsLimits.maxFileBytes) {
          throw new FsError(fsErrors.FILE_TOO_LARGE, `"${op.path}" would exceed the ${fsLimits.maxFileBytes / 1024} KB per-file limit`);
        }
        const nextTotal = this.totalBytes() - (existing?.size ?? 0) + op.after.size;
        if (nextTotal > fsLimits.maxTotalBytes) {
          throw new FsError(fsErrors.QUOTA_EXCEEDED, "The project would exceed the 5 MB total limit", "Remove or shrink other files first");
        }
        this.ensureDirs(op.path);
        this.files.set(op.path, op.after);
        break;
      }
      case "delete": {
        this.files.delete(op.path);
        break;
      }
      case "rename": {
        const file = this.files.get(op.from);
        if (!file) throw new FsError(fsErrors.NOT_FOUND, `"${op.from}" does not exist`);
        this.files.delete(op.from);
        this.ensureDirs(op.to);
        this.files.set(op.to, { ...file, path: op.to, language: languageOf(op.to), updatedAt: Date.now(), version: file.version + 1 });
        break;
      }
      case "mkdir": {
        this.dirs.add(op.path);
        this.ensureDirs(op.path + "/x");
        break;
      }
    }
    if (record) this.history.record(op);
  }

  async read(path: string): Promise<VirtualFile> {
    const p = normalizePath(path);
    const file = this.files.get(p);
    if (!file) throw new FsError(fsErrors.NOT_FOUND, `"${p}" does not exist`, "Run list_files to see the project tree");
    return { ...file };
  }

  async write(path: string, content: string): Promise<VirtualFile> {
    const p = normalizeWritablePath(path);
    const before = this.files.get(p) ?? null;
    const after = mkFile(p, content, before ?? undefined);
    this.apply({ kind: "write", path: p, before, after });
    return { ...after };
  }

  async delete(path: string, opts?: { recursive?: boolean }): Promise<void> {
    const p = normalizeWritablePath(path);
    const file = this.files.get(p);
    if (file) {
      this.apply({ kind: "delete", path: p, before: file });
      return;
    }
    if (!this.dirs.has(p)) {
      throw new FsError(fsErrors.NOT_FOUND, `"${p}" does not exist`);
    }
    const children = [...this.files.keys()].filter((k) => isUnder(k, p) && k !== p);
    if (children.length > 0 && !opts?.recursive) {
      throw new FsError(fsErrors.NOT_EMPTY, `"${p}" is a folder with ${children.length} file(s)`, "Pass recursive: true to delete a folder and its contents");
    }
    for (const child of children) {
      this.apply({ kind: "delete", path: child, before: this.files.get(child)! });
    }
    this.dirs.delete(p);
    for (const d of [...this.dirs]) if (isUnder(d, p) && d !== p) this.dirs.delete(d);
  }

  async rename(from: string, to: string): Promise<void> {
    const src = normalizePath(from);
    const dest = normalizeWritablePath(to);
    if (src === dest) throw new FsError(fsErrors.INVALID_PATH, "Source and destination are the same");
    if (this.files.has(dest) || this.dirs.has(dest)) {
      throw new FsError(fsErrors.FILE_EXISTS, `"${dest}" already exists`, "Choose a different name or delete the existing file first");
    }
    if (isUnder(dest, src)) {
      throw new FsError(fsErrors.INVALID_PATH, `Cannot move "${src}" into itself`);
    }
    const file = this.files.get(src);
    if (file) {
      this.apply({ kind: "rename", from: src, to: dest, file });
      return;
    }
    if (!this.dirs.has(src)) throw new FsError(fsErrors.NOT_FOUND, `"${src}" does not exist`);
    // Folder move: rename every file underneath.
    const moves = [...this.files.values()].filter((f) => isUnder(f.path, src));
    for (const f of moves) {
      this.apply({ kind: "rename", from: f.path, to: dest + f.path.slice(src.length), file: f });
    }
    for (const d of [...this.dirs]) {
      if (isUnder(d, src)) {
        this.dirs.delete(d);
        this.dirs.add(dest + d.slice(src.length));
      }
    }
  }

  async list(path?: string, depth = Infinity): Promise<VirtualFile[]> {
    const base = path ? normalizePath(path) : "";
    const baseDepth = base ? depthOf(base) : 0;
    return [...this.files.values()]
      .filter((f) => {
        if (base && !isUnder(f.path, base)) return false;
        if (base && f.path === base) return true;
        return depthOf(f.path) - baseDepth <= depth;
      })
      .map((f) => ({ ...f }))
      .sort((a, b) => a.path.localeCompare(b.path));
  }

  /** Directory entries for building a tree view. */
  listDirs(): string[] {
    return [...this.dirs].sort();
  }

  /** Nested tree of folders and files with sizes. */
  async tree(path?: string, depth = Infinity): Promise<TreeNode[]> {
    const files = await this.list(path, depth);
    const dirs = this.listDirs().filter((d) => !path || isUnder(d, path));
    const base = path ? normalizePath(path) : "";
    const roots: TreeNode[] = [];
    const byPath = new Map<string, TreeNode>();
    const attach = (node: TreeNode) => {
      byPath.set(node.path, node);
      const parent = parentDir(node.path);
      const parentNode = parent && parent !== base ? byPath.get(parent) : undefined;
      if (parentNode) (parentNode.children ??= []).push(node);
      else roots.push(node);
    };
    for (const d of dirs) {
      if (base && d === base) continue;
      attach({ name: baseName(d), path: d, kind: "directory", children: [] });
    }
    for (const f of files) {
      attach({ name: baseName(f.path), path: f.path, kind: "file", size: f.size });
    }
    const sortRec = (nodes: TreeNode[]) => {
      nodes.sort((a, b) => (a.kind === b.kind ? a.name.localeCompare(b.name) : a.kind === "directory" ? -1 : 1));
      nodes.forEach((n) => n.children && sortRec(n.children));
    };
    sortRec(roots);
    return roots;
  }

  async exists(path: string): Promise<boolean> {
    try {
      const p = normalizePath(path);
      return this.files.has(p) || this.dirs.has(p);
    } catch {
      return false;
    }
  }

  async mkdir(path: string): Promise<void> {
    const p = normalizeWritablePath(path);
    if (this.files.has(p)) throw new FsError(fsErrors.FILE_EXISTS, `A file named "${p}" already exists`);
    this.apply({ kind: "mkdir", path: p });
  }

  async search(query: string, opts?: SearchOptions): Promise<SearchMatch[]> {
    if (!query) return [];
    const max = Math.min(opts?.maxResults ?? 50, 100);
    let matcher: (line: string) => boolean;
    if (opts?.regex) {
      let re: RegExp;
      try {
        re = new RegExp(query, "i");
      } catch {
        throw new FsError(fsErrors.INVALID_PATH, `Invalid regular expression "${query}"`, "Check the pattern or set regex: false");
      }
      matcher = (line) => re.test(line);
    } else {
      const needle = query.toLowerCase();
      matcher = (line) => line.toLowerCase().includes(needle);
    }
    const globRe = opts?.glob ? globToRegExp(opts.glob) : null;
    const matches: SearchMatch[] = [];
    for (const file of [...this.files.values()].sort((a, b) => a.path.localeCompare(b.path))) {
      if (globRe && !globRe.test(file.path)) continue;
      const lines = file.content.split("\n");
      for (let i = 0; i < lines.length; i++) {
        if (matcher(lines[i])) {
          matches.push({ path: file.path, line: i + 1, preview: lines[i].trim().slice(0, 160) });
          if (matches.length >= max) return matches;
        }
      }
    }
    return matches;
  }

  async snapshot(label = "snapshot"): Promise<string> {
    return this.history.saveSnapshot(label, this.files, this.dirs);
  }

  async restore(id: string): Promise<void> {
    const snap = this.history.getSnapshot(id);
    if (!snap) throw new FsError(fsErrors.NOT_FOUND, `Snapshot "${id}" does not exist`);
    this.files = new Map([...snap.files].map(([k, v]) => [k, { ...v }]));
    this.dirs = new Set(snap.dirs);
    this.history.clear();
  }

  /** Undo the newest operation group. Returns the group label, or null. */
  async undo(): Promise<string | null> {
    const group = this.history.popUndo();
    if (!group) return null;
    this.replay(group, true);
    return group.label;
  }

  /** Redo the most recently undone group. Returns the group label, or null. */
  async redo(): Promise<string | null> {
    const group = this.history.popRedo();
    if (!group) return null;
    this.replay(group, false);
    return group.label;
  }

  private replay(group: OperationGroup, undo: boolean): void {
    const ops = undo ? [...group.ops].reverse().map(inverseOf) : group.ops;
    for (const op of ops) this.apply(op, false);
  }

  beginTurn(label: string): string {
    return this.history.beginGroup(label);
  }

  endTurn(): void {
    this.history.endGroup();
  }

  /** Convenience for tools: diff between current content and a candidate. */
  async diffAgainst(path: string, nextContent: string): Promise<DiffStats> {
    const current = this.files.get(normalizePath(path));
    return diffStats(current?.content ?? "", nextContent);
  }
}

/** Converts a simple glob ("src/**​/*.tsx", "*.css") to a RegExp. */
export function globToRegExp(glob: string): RegExp {
  const escaped = glob
    .replace(/[.+^${}()|[\]\\]/g, "\\$&")
    .replace(/\*\*/g, " ")
    .replace(/\*/g, "[^/]*")
    .replace(/ /g, ".*")
    .replace(/\?/g, "[^/]");
  return new RegExp(`^${escaped}$`);
}
