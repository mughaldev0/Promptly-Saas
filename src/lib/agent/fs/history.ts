import type { VirtualFile } from "./types";

/** One reversible mutation. `before` is null when the file did not exist. */
export type Operation =
  | { kind: "write"; path: string; before: VirtualFile | null; after: VirtualFile }
  | { kind: "delete"; path: string; before: VirtualFile }
  | { kind: "rename"; from: string; to: string; file: VirtualFile }
  | { kind: "mkdir"; path: string };

/** A group of operations applied atomically — one agent turn is one group. */
export interface OperationGroup {
  id: string;
  label: string;
  at: number;
  ops: Operation[];
}

export interface SnapshotRecord {
  id: string;
  label: string;
  at: number;
  files: Map<string, VirtualFile>;
  dirs: Set<string>;
}

/**
 * Undo/redo stacks plus named snapshots. The owning file system applies the
 * inverse of each operation itself — this class only records and replays.
 */
export class History {
  private past: OperationGroup[] = [];
  private future: OperationGroup[] = [];
  private snapshots = new Map<string, SnapshotRecord>();
  private current: OperationGroup | null = null;
  private seq = 0;

  /** Begin a group (one agent turn). Mutations until endGroup() are one undo step. */
  beginGroup(label: string): string {
    this.endGroup();
    this.current = { id: `g${++this.seq}`, label, at: Date.now(), ops: [] };
    return this.current.id;
  }

  endGroup(): void {
    if (this.current) {
      if (this.current.ops.length > 0) {
        this.past.push(this.current);
        this.future = []; // a new mutation clears the redo stack
      }
      this.current = null;
    }
  }

  record(op: Operation): void {
    if (!this.current) this.beginGroup("change");
    this.current!.ops.push(op);
  }

  /** Pop the newest group for undo. Caller applies inverses in reverse order. */
  popUndo(): OperationGroup | null {
    this.endGroup();
    const group = this.past.pop() ?? null;
    if (group) this.future.push(group);
    return group;
  }

  /** Pop the newest undone group for redo. Caller reapplies ops in order. */
  popRedo(): OperationGroup | null {
    const group = this.future.pop() ?? null;
    if (group) this.past.push(group);
    return group;
  }

  get canUndo(): boolean {
    return this.past.length > 0 || Boolean(this.current?.ops.length);
  }

  get canRedo(): boolean {
    return this.future.length > 0;
  }

  saveSnapshot(label: string, files: Map<string, VirtualFile>, dirs: Set<string>): string {
    const id = `s${++this.seq}`;
    this.snapshots.set(id, {
      id,
      label,
      at: Date.now(),
      files: new Map([...files].map(([k, v]) => [k, { ...v }])),
      dirs: new Set(dirs),
    });
    return id;
  }

  getSnapshot(id: string): SnapshotRecord | null {
    return this.snapshots.get(id) ?? null;
  }

  listSnapshots(): { id: string; label: string; at: number }[] {
    return [...this.snapshots.values()].map(({ id, label, at }) => ({ id, label, at }));
  }

  clear(): void {
    this.past = [];
    this.future = [];
    this.current = null;
  }
}

/** Inverse of an operation, used by undo(). */
export function inverseOf(op: Operation): Operation {
  switch (op.kind) {
    case "write":
      return op.before
        ? { kind: "write", path: op.path, before: op.after, after: op.before }
        : { kind: "delete", path: op.path, before: op.after };
    case "delete":
      return { kind: "write", path: op.path, before: null, after: op.before };
    case "rename":
      return { kind: "rename", from: op.to, to: op.from, file: op.file };
    case "mkdir":
      return op; // directories are implicit; removing is handled by file ops
  }
}
