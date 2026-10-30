import type { ExecutorEvent } from "./executor";
import { traceStore } from "./trace";
import type { DiffStats } from "./fs/diff";

/** UI-facing record of one tool call, rendered as a ToolCallCard. */
export interface ToolCallRecord {
  toolCallId: string;
  name: string;
  args: Record<string, unknown>;
  status: "running" | "done" | "error";
  stats?: DiffStats;
  message?: string;
  /** check_design outcome, used to tint the card red (issues) or green (clean). */
  design?: { ok: boolean; violations: { path: string; line: number; rule: string; found: string; suggestion: string }[] };
}

type Listener = () => void;

/** File-system change notification for the Files view. */
export interface FsChange {
  kind: "added" | "edited" | "deleted" | "renamed";
  path: string;
  to?: string;
  changedLines?: number[];
}

class UiBridge {
  private records = new Map<string, ToolCallRecord>();
  private order: string[] = [];
  private listeners = new Set<Listener>();
  private fsListeners = new Set<(c: FsChange) => void>();
  private version = 0;

  subscribe = (fn: Listener): (() => void) => {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  };

  subscribeFs = (fn: (c: FsChange) => void): (() => void) => {
    this.fsListeners.add(fn);
    return () => this.fsListeners.delete(fn);
  };

  getVersion = () => this.version;

  getRecords(): ToolCallRecord[] {
    return this.order.map((id) => this.records.get(id)!);
  }

  private emit() {
    this.version++;
    this.listeners.forEach((fn) => fn());
  }

  notifyFs(change: FsChange) {
    this.fsListeners.forEach((fn) => fn(change));
    this.emit();
  }

  handleEvent = (event: ExecutorEvent): void => {
    // The Thinking tab subscribes to the same stream; it never calls tools.
    traceStore.handleExecutorEvent(event);
    switch (event.type) {
      case "tool_start": {
        this.records.set(event.toolCallId, {
          toolCallId: event.toolCallId,
          name: event.name,
          args: event.args,
          status: "running",
        });
        this.order.push(event.toolCallId);
        this.emit();
        break;
      }
      case "tool_result":
      case "tool_error": {
        const rec = this.records.get(event.toolCallId);
        if (!rec) return;
        rec.status = event.type === "tool_result" ? "done" : "error";
        rec.message = event.type === "tool_error" ? event.message : undefined;
        try {
          const parsed = JSON.parse(event.type === "tool_error" ? event.message : event.result) as {
            added?: number;
            removed?: number;
            linesAdded?: number;
          };
          if (rec.name === "check_design" && event.type === "tool_result") {
            const d = parsed as { ok?: boolean; violations?: NonNullable<ToolCallRecord["design"]>["violations"] };
            rec.design = { ok: !!d.ok, violations: d.violations ?? [] };
          }
          const added = parsed.added ?? parsed.linesAdded;
          const removed = parsed.removed ?? 0;
          if (added !== undefined) rec.stats = { added, removed, hunks: [] };
        } catch {
          /* non-JSON result */
        }
        this.emit();
        break;
      }
      default:
        break;
    }
  };

  reset(): void {
    this.records.clear();
    this.order = [];
    this.emit();
  }
}

export const uiBridge = new UiBridge();
