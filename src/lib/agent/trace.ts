/**
 * Trace store: the single record of what the agent did, per turn.
 * Subscribes to executor events (tool_start/result/error, usage, repairs,
 * cache hits, page visits), browsing-agent events and the Studio activity
 * log. The Thinking tab only reads it — it never calls tools.
 * Turns persist in IndexedDB per conversation and clear with it.
 */
import type { ExecutorEvent } from "./executor";
import type { AgentEvent } from "./events";
import type { Activity } from "@/lib/studio-reducer";
import { estimateTokens } from "@/lib/utils/ai";
import { getStoredResult } from "./engine/result-shaper";

export type StepStatus = "running" | "done" | "error" | "cached";

export interface TraceStep {
  id: string;
  turnId: string;
  /** Tool name, or "activity" for scripted Studio steps. */
  tool: string;
  label: string;
  argsSummary: string;
  args: Record<string, unknown>;
  status: StepStatus;
  retried?: boolean;
  startedAt: number;
  durationMs?: number;
  tokensIn: number;
  tokensOut: number;
  tokensSource: "model" | "estimate";
  repairs?: string[];
  cacheHit?: boolean;
  resultRef?: string;
  error?: string;
}

export interface PageVisit {
  id: string;
  turnId: string;
  url: string;
  title?: string;
  domain: string;
  status?: number;
  bytes?: number;
  at: number;
  /** Which citation number this page became in the answer. */
  citation?: number;
  ok: boolean;
  reason?: string;
}

export interface FileTouch {
  path: string;
  added: number;
  removed: number;
}

export interface TurnTrace {
  id: string;
  conversationId: string;
  userMessage: string;
  startedAt: number;
  endedAt?: number;
  steps: TraceStep[];
  pages: PageVisit[];
  files: FileTouch[];
}

export interface TraceTotals {
  steps: number;
  ms: number;
  pages: number;
  files: number;
  errors: number;
  tokensIn: number;
  tokensOut: number;
}

export function turnTotals(turn: TurnTrace): TraceTotals {
  return {
    steps: turn.steps.length,
    ms: (turn.endedAt ?? Date.now()) - turn.startedAt,
    pages: turn.pages.length,
    files: turn.files.length,
    errors: turn.steps.filter((s) => s.status === "error").length,
    tokensIn: turn.steps.reduce((n, s) => n + s.tokensIn, 0),
    tokensOut: turn.steps.reduce((n, s) => n + s.tokensOut, 0),
  };
}

const domainOf = (url: string) => {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return url;
  }
};

/** One-line summary of a call's arguments for the timeline row. */
export function summarizeArgs(tool: string, args: Record<string, unknown>): string {
  const a = args as { path?: string; from?: string; to?: string; query?: string; url?: string; question?: string; id?: string; summary?: string };
  if (tool === "rename_file") return `${a.from ?? ""} → ${a.to ?? ""}`;
  const v = a.path ?? a.query ?? a.url ?? a.question ?? a.id ?? a.summary;
  if (typeof v === "string") return v.slice(0, 80);
  const keys = Object.keys(args);
  return keys.length ? keys.slice(0, 3).join(", ") : "";
}

let seq = 0;
const nextId = (p: string) => `${p}_${Date.now().toString(36)}_${(seq++).toString(36)}`;

/* ---------- IndexedDB persistence (memory-only when unavailable) ---------- */

const DB_NAME = "promptly-traces";
const STORE = "turns";

function openDb(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === "undefined") return Promise.resolve(null);
  return new Promise((resolve) => {
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE)) {
        const store = db.createObjectStore(STORE, { keyPath: "id" });
        store.createIndex("conversationId", "conversationId", { unique: false });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => resolve(null);
  });
}

async function idbPut(turn: TurnTrace): Promise<void> {
  const db = await openDb();
  if (!db) return;
  await new Promise<void>((resolve) => {
    const tx = db.transaction(STORE, "readwrite");
    tx.objectStore(STORE).put(JSON.parse(JSON.stringify(turn)) as TurnTrace);
    tx.oncomplete = () => resolve();
    tx.onerror = () => resolve();
  });
  db.close();
}

async function idbLoad(conversationId: string): Promise<TurnTrace[]> {
  const db = await openDb();
  if (!db) return [];
  const out = await new Promise<TurnTrace[]>((resolve) => {
    const tx = db.transaction(STORE, "readonly");
    const req = tx.objectStore(STORE).index("conversationId").getAll(conversationId);
    req.onsuccess = () => resolve((req.result as TurnTrace[]).sort((a, b) => a.startedAt - b.startedAt));
    req.onerror = () => resolve([]);
  });
  db.close();
  return out;
}

async function idbClear(conversationId: string): Promise<void> {
  const db = await openDb();
  if (!db) return;
  await new Promise<void>((resolve) => {
    const tx = db.transaction(STORE, "readwrite");
    const req = tx.objectStore(STORE).index("conversationId").openCursor(conversationId);
    req.onsuccess = () => {
      const cursor = req.result;
      if (cursor) {
        cursor.delete();
        cursor.continue();
      }
    };
    tx.oncomplete = () => resolve();
    tx.onerror = () => resolve();
  });
  db.close();
}

/* --------------------------------- store --------------------------------- */

type Listener = () => void;

export class TraceStore {
  private turns: TurnTrace[] = [];
  private openTurn: TurnTrace | null = null;
  private listeners = new Set<Listener>();
  private version = 0;
  private loaded = false;
  focusTurnId: string | null = null;
  readonly conversationId: string;

  constructor(conversationId = "studio") {
    this.conversationId = conversationId;
  }

  subscribe = (fn: Listener): (() => void) => {
    this.listeners.add(fn);
    void this.ensureLoaded();
    return () => this.listeners.delete(fn);
  };

  getVersion = () => this.version;

  getTurns(): TurnTrace[] {
    const all = this.openTurn ? [...this.turns, this.openTurn] : this.turns;
    return all;
  }

  private emit() {
    this.version++;
    this.listeners.forEach((fn) => fn());
  }

  private async ensureLoaded() {
    if (this.loaded) return;
    this.loaded = true;
    const saved = await idbLoad(this.conversationId);
    if (saved.length) {
      this.turns = saved.map((t) => ({ ...t, steps: t.steps.map((s) => (s.status === "running" ? { ...s, status: "done" as const } : s)) }));
      this.emit();
    }
  }

  /** Starts a new turn for a user message. Idempotent per message burst. */
  beginTurn(userMessage: string): TurnTrace {
    if (this.openTurn) this.endTurn();
    this.openTurn = { id: nextId("turn"), conversationId: this.conversationId, userMessage, startedAt: Date.now(), steps: [], pages: [], files: [] };
    this.emit();
    return this.openTurn;
  }

  endTurn(): void {
    if (!this.openTurn) return;
    this.openTurn.endedAt = Date.now();
    for (const s of this.openTurn.steps) if (s.status === "running") s.status = "done";
    this.turns.push(this.openTurn);
    void idbPut(this.openTurn);
    this.openTurn = null;
    this.emit();
  }

  private turn(): TurnTrace {
    if (!this.openTurn) this.beginTurn("");
    return this.openTurn!;
  }

  private findStep(toolCallId: string): TraceStep | undefined {
    return this.turn().steps.find((s) => s.id === toolCallId) ?? this.turns.at(-1)?.steps.find((s) => s.id === toolCallId);
  }

  setFocusTurn(turnId: string | null): void {
    this.focusTurnId = turnId;
    this.emit();
  }

  /** Full result text for a step, from the engine's result store. */
  fullResult(step: TraceStep): string | undefined {
    return step.resultRef ? getStoredResult(step.resultRef)?.result : undefined;
  }

  async clear(): Promise<void> {
    this.turns = [];
    this.openTurn = null;
    this.focusTurnId = null;
    await idbClear(this.conversationId);
    this.emit();
  }

  /** Studio activity-log entries become timeline steps of the scripted flow. */
  handleActivity(a: Activity): void {
    const turn = this.turn();
    const existing = turn.steps.find((s) => s.id === a.id);
    if (existing) {
      existing.status = a.status === "running" ? "running" : "done";
      if (a.status === "done") existing.durationMs = Date.now() - existing.startedAt;
    } else {
      turn.steps.push({
        id: a.id,
        turnId: turn.id,
        tool: "activity",
        label: a.label,
        argsSummary: a.detail ?? "",
        args: a.detail ? { detail: a.detail } : {},
        status: a.status,
        startedAt: a.at,
        tokensIn: estimateTokens(a.label),
        tokensOut: estimateTokens(a.detail ?? ""),
        tokensSource: "estimate",
      });
    }
    this.emit();
  }

  /** Executor events (tool calls from the engine). */
  handleExecutorEvent = (ev: ExecutorEvent): void => {
    const turn = this.turn();
    switch (ev.type) {
      case "tool_start": {
        const priorFailed = turn.steps.some((s) => s.tool === ev.name && s.status === "error");
        turn.steps.push({
          id: ev.toolCallId,
          turnId: turn.id,
          tool: ev.name,
          label: ev.name.replace(/_/g, " "),
          argsSummary: summarizeArgs(ev.name, ev.args),
          args: ev.args,
          status: "running",
          retried: priorFailed,
          startedAt: Date.now(),
          tokensIn: estimateTokens(JSON.stringify(ev.args)),
          tokensOut: 0,
          tokensSource: "estimate",
        });
        break;
      }
      case "tool_result": {
        const step = this.findStep(ev.toolCallId);
        if (!step) break;
        step.status = "done";
        step.durationMs = Date.now() - step.startedAt;
        try {
          const parsed = JSON.parse(ev.result) as { truncated?: boolean; resultRef?: string; path?: string; added?: number; removed?: number; linesAdded?: number; deleted?: string; from?: string; to?: string };
          if (parsed.resultRef) step.resultRef = parsed.resultRef;
          const added = parsed.added ?? parsed.linesAdded ?? 0;
          const removed = parsed.removed ?? 0;
          const path = parsed.path ?? parsed.to ?? parsed.deleted;
          if (path && (added || removed || ["write_file", "edit_file", "rename_file", "delete_file"].includes(step.tool))) {
            turn.files.push({ path, added, removed });
          }
        } catch {
          /* non-JSON result */
        }
        break;
      }
      case "tool_error": {
        const step = this.findStep(ev.toolCallId);
        if (!step) break;
        step.status = "error";
        step.durationMs = Date.now() - step.startedAt;
        try {
          step.error = (JSON.parse(ev.message) as { message?: string }).message ?? ev.message;
        } catch {
          step.error = ev.message;
        }
        break;
      }
      case "tool_repaired": {
        const step = this.findStep(ev.toolCallId);
        if (step) step.repairs = ev.repairs;
        break;
      }
      case "cache_hit": {
        const step = this.findStep(ev.toolCallId);
        if (step) {
          step.cacheHit = true;
          step.status = "cached";
        }
        break;
      }
      case "usage": {
        const step = this.findStep(ev.toolCallId);
        if (step) {
          step.tokensIn = ev.inputTokens;
          step.tokensOut = ev.outputTokens;
          step.tokensSource = ev.source;
        }
        break;
      }
      case "page_visit": {
        turn.pages.push({
          id: nextId("page"),
          turnId: turn.id,
          url: ev.url,
          title: ev.title,
          domain: domainOf(ev.url),
          status: ev.status,
          bytes: ev.bytes,
          at: Date.now(),
          citation: turn.pages.filter((p) => p.ok).length + 1,
          ok: ev.ok,
        });
        break;
      }
      default:
        return; // awaiting_user and others don't change the timeline
    }
    this.emit();
  };

  /** Browsing-agent events (web_search / read_page / extract_facts / final). */
  handleAgentEvent = (ev: AgentEvent): void => {
    const turn = this.turn();
    switch (ev.type) {
      case "tool_start": {
        turn.steps.push({
          id: nextId("browse"),
          turnId: turn.id,
          tool: ev.tool,
          label: ev.tool.replace(/_/g, " "),
          argsSummary: summarizeArgs(ev.tool, ev.input),
          args: ev.input,
          status: "running",
          startedAt: Date.now(),
          tokensIn: estimateTokens(JSON.stringify(ev.input)),
          tokensOut: 0,
          tokensSource: "estimate",
        });
        break;
      }
      case "tool_result": {
        const step = [...turn.steps].reverse().find((s) => s.tool === ev.tool && s.status === "running");
        if (step) {
          step.status = "done";
          step.durationMs = Date.now() - step.startedAt;
        }
        if (ev.results) {
          for (const [i, r] of ev.results.entries()) {
            turn.pages.push({
              id: nextId("page"),
              turnId: turn.id,
              url: r.url,
              title: r.title,
              domain: domainOf(r.url),
              status: 200,
              bytes: r.snippet.length,
              at: Date.now(),
              citation: i + 1,
              ok: true,
            });
          }
          if (step) step.tokensOut = estimateTokens(JSON.stringify(ev.results));
        }
        if (ev.title && step) {
          step.tokensOut = estimateTokens(ev.title);
          const page = turn.pages.find((p) => p.title === ev.title);
          if (page) page.title = ev.title;
        }
        break;
      }
      case "tool_error": {
        const step = [...turn.steps].reverse().find((s) => s.tool === ev.tool && s.status === "running");
        if (step) {
          step.status = "error";
          step.error = ev.message;
          step.durationMs = Date.now() - step.startedAt;
        }
        // A failed read_page is a blocked page visit, shown with the reason.
        const failing = turn.steps.find((s) => s.tool === "read_page" && s.status === "error");
        const url = (failing?.args as { url?: string } | undefined)?.url;
        if (failing && url) {
          turn.pages.push({ id: nextId("page"), turnId: turn.id, url, domain: domainOf(url), at: Date.now(), ok: false, reason: ev.message });
        }
        break;
      }
      default:
        return;
    }
    this.emit();
  };
}

export const traceStore = new TraceStore("studio");

/* --------------------------------- exports -------------------------------- */

/** Renders the trace as markdown for "Copy trace as markdown". */
export function traceToMarkdown(turns: TurnTrace[]): string {
  const out: string[] = ["# Agent trace", ""];
  for (const turn of turns) {
    const t = turnTotals(turn);
    out.push(`## ${turn.userMessage || "(turn)"}`);
    out.push(`_${t.steps} steps · ${(t.ms / 1000).toFixed(1)}s · ${t.pages} pages · ${t.files} files · ~${t.tokensIn + t.tokensOut} tokens (est.)_`, "");
    for (const s of turn.steps) {
      const dur = s.durationMs !== undefined ? ` ${s.durationMs}ms` : "";
      const extra = [s.cacheHit ? "cache hit" : "", s.retried ? "retried" : "", s.repairs?.length ? `repairs: ${s.repairs.join("; ")}` : ""].filter(Boolean).join(" · ");
      out.push(`- **${s.tool}** ${s.argsSummary ? `\`${s.argsSummary}\`` : ""} — ${s.status}${dur}${extra ? ` (${extra})` : ""}${s.error ? ` — ${s.error}` : ""}`);
    }
    if (turn.pages.length) {
      out.push("", "Pages:");
      for (const p of turn.pages) out.push(`- [${p.citation ?? "✕"}] ${p.title ?? p.domain} — ${p.url}${p.ok ? "" : ` (failed: ${p.reason ?? "unknown"})`}`);
    }
    if (turn.files.length) {
      out.push("", "Files:");
      for (const f of turn.files) out.push(`- ${f.path} (+${f.added} −${f.removed})`);
    }
    out.push("");
  }
  return out.join("\n");
}
