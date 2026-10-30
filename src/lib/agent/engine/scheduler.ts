/**
 * Scheduler: runs a turn's tool calls efficiently and safely.
 * - Dedupes identical calls (same name + args hash) within a turn.
 * - Runs read-only calls in parallel (limit 4), mutating calls sequentially.
 * - Caches idempotent read results per manifest TTL.
 * - Enforces budgets: max steps, max calls per tool, max total tokens.
 * - Detects loops (same call failing twice, A-B-A-B patterns) and stops.
 */
import { stableHash, pLimit, estimateTokens } from "@/lib/utils/ai";
import type { ToolManifest } from "./manifest";

export interface ScheduledCall {
  toolCallId: string;
  name: string;
  args: Record<string, unknown>;
}

export interface ScheduledResult {
  toolCallId: string;
  name: string;
  ok: boolean;
  result: string;
  /** True when the result came from the TTL cache or dedupe replay. */
  cached?: boolean;
  /** Loop/budget short-circuit, when the call never ran. */
  shortCircuited?: "dedupe" | "budget" | "loop";
}

export interface SchedulerBudgets {
  maxSteps: number;
  maxCallsPerTool: number;
  maxTotalTokens: number;
}

export const DEFAULT_BUDGETS: SchedulerBudgets = {
  maxSteps: 12,
  maxCallsPerTool: 5,
  maxTotalTokens: 24_000,
};

export type RunOne = (call: ScheduledCall, manifest: ToolManifest) => Promise<{ ok: boolean; result: string }>;

interface CacheEntry {
  ok: boolean;
  result: string;
  at: number;
}

export interface SchedulerEvents {
  onCacheHit?: (call: ScheduledCall) => void;
  onLoopDetected?: (pattern: string) => void;
  onBudgetReached?: (kind: "steps" | "per_tool" | "tokens", detail: string) => void;
}

export class ToolScheduler {
  private cache = new Map<string, CacheEntry>();
  private turnSeen = new Map<string, ScheduledResult>();
  private callsPerTool = new Map<string, number>();
  private history: { name: string; hash: string; ok: boolean }[] = [];
  private tokensUsed = 0;
  private steps = 0;
  private loopTripped = false;

  constructor(
    private manifests: Map<string, ToolManifest>,
    private budgets: SchedulerBudgets = DEFAULT_BUDGETS,
    private events: SchedulerEvents = {},
  ) {}

  private inFlight = new Map<string, Promise<ScheduledResult>>();

  private loopFailure(call: ScheduledCall): ScheduledResult {
    return {
      toolCallId: call.toolCallId,
      name: call.name,
      ok: false,
      result: JSON.stringify({
        ok: false,
        code: "LOOP_DETECTED",
        message: "Stopped: a repeating call pattern was detected.",
        hint: "Explain the situation to the user or ask a question instead of retrying.",
      }),
      shortCircuited: "loop",
    };
  }

  private budgetFailure(call: ScheduledCall, message: string, hint: string): ScheduledResult {
    return {
      toolCallId: call.toolCallId,
      name: call.name,
      ok: false,
      result: JSON.stringify({ ok: false, code: "BUDGET_REACHED", message, hint }),
      shortCircuited: "budget",
    };
  }

  private checkBudgets(call: ScheduledCall): ScheduledResult | undefined {
    if (this.loopTripped) return this.loopFailure(call);
    if (this.steps >= this.budgets.maxSteps) {
      this.events.onBudgetReached?.("steps", `${this.budgets.maxSteps} steps`);
      return this.budgetFailure(call, `Budget reached: ${this.budgets.maxSteps} tool steps this turn`, "Summarize progress and call finish");
    }
    const perTool = this.callsPerTool.get(call.name) ?? 0;
    if (perTool >= this.budgets.maxCallsPerTool) {
      this.events.onBudgetReached?.("per_tool", `${call.name} x${perTool}`);
      return this.budgetFailure(call, `Budget reached: ${call.name} was already called ${perTool} times this turn`, "Use the results you already have");
    }
    if (this.tokensUsed >= this.budgets.maxTotalTokens) {
      this.events.onBudgetReached?.("tokens", `${this.tokensUsed} tokens`);
      return this.budgetFailure(call, `Budget reached: ~${this.budgets.maxTotalTokens} tokens of tool output this turn`, "Work with what you have and call finish");
    }
    // Reserve the step now so parallel reads cannot overshoot the budget.
    this.steps++;
    this.callsPerTool.set(call.name, perTool + 1);
    return undefined;
  }

  private detectLoop(name: string, hash: string, ok: boolean): void {
    this.history.push({ name, hash, ok });
    const h = this.history;
    // Same call failing twice in a row.
    const last2 = h.slice(-2);
    if (last2.length === 2 && last2.every((e) => e.hash === hash && e.name === name && !e.ok)) {
      this.tripLoop(`repeated failure of ${name}`);
      return;
    }
    // A-B-A-B pattern over the last 4 calls.
    const last4 = h.slice(-4);
    if (last4.length === 4) {
      const [a, b, c, d] = last4;
      if (a.hash === c.hash && b.hash === d.hash && a.hash !== b.hash && a.name === c.name && b.name === d.name) {
        this.tripLoop(`${a.name} ↔ ${b.name} alternation`);
      }
    }
  }

  private tripLoop(pattern: string): void {
    if (!this.loopTripped) {
      this.loopTripped = true;
      this.events.onLoopDetected?.(pattern);
    }
  }

  private record(call: ScheduledCall, manifest: ToolManifest | undefined, out: { ok: boolean; result: string }): void {
    const hash = `${call.name}:${stableHash(call.args)}`;
    this.tokensUsed += estimateTokens(out.result);
    this.detectLoop(call.name, hash, out.ok);
    this.turnSeen.set(hash, { toolCallId: call.toolCallId, name: call.name, ok: out.ok, result: out.result });
    if (manifest?.idempotent && manifest.cacheTtlMs && out.ok) {
      this.cache.set(hash, { ok: out.ok, result: out.result, at: Date.now() });
    }
  }

  /**
   * Runs one call with dedupe, TTL cache, budget checks and loop
   * detection. Identical calls already completed — or still in flight in
   * the same parallel batch — replay the original result, and the replay
   * still feeds loop detection so repeated attempts count.
   */
  private async runCall(call: ScheduledCall, runOne: RunOne): Promise<ScheduledResult> {
    const budgeted = this.checkBudgets(call);
    if (budgeted) return budgeted;

    const manifest = this.manifests.get(call.name);
    const hash = `${call.name}:${stableHash(call.args)}`;

    const seen = this.turnSeen.get(hash);
    const pending = this.inFlight.get(hash);
    if (seen || pending) {
      const base = seen ?? (await pending!);
      this.detectLoop(call.name, hash, base.ok);
      if (this.loopTripped) return this.loopFailure(call);
      return { ...base, toolCallId: call.toolCallId, cached: true, shortCircuited: "dedupe" };
    }
    if (manifest?.idempotent && manifest.cacheTtlMs) {
      const hit = this.cache.get(hash);
      if (hit && Date.now() - hit.at < manifest.cacheTtlMs) {
        this.detectLoop(call.name, hash, hit.ok);
        if (this.loopTripped) return this.loopFailure(call);
        this.events.onCacheHit?.(call);
        return { toolCallId: call.toolCallId, name: call.name, ok: hit.ok, result: hit.result, cached: true };
      }
    }

    const exec = (async (): Promise<ScheduledResult> => {
      const out = await runOne(call, manifest!);
      this.record(call, manifest, out);
      return { toolCallId: call.toolCallId, name: call.name, ok: out.ok, result: out.result };
    })();
    this.inFlight.set(hash, exec);
    try {
      return await exec;
    } finally {
      this.inFlight.delete(hash);
    }
  }

  /**
   * Runs one turn of calls: consecutive read-only calls run in parallel
   * (limit 4); mutating calls run one at a time, in order.
   */
  async run(calls: ScheduledCall[], runOne: RunOne): Promise<ScheduledResult[]> {
    const results: ScheduledResult[] = [];
    const flush = async (batch: ScheduledCall[]) => {
      if (!batch.length) return;
      results.push(...(await pLimit(batch.map((call) => () => this.runCall(call, runOne)), 4)));
    };

    let readBatch: ScheduledCall[] = [];
    for (const call of calls) {
      const manifest = this.manifests.get(call.name);
      const isRead = manifest ? manifest.sideEffects === "read" || manifest.sideEffects === "none" : false;
      if (isRead && !this.loopTripped) {
        readBatch.push(call);
      } else {
        await flush(readBatch);
        readBatch = [];
        results.push(await this.runCall(call, runOne));
      }
    }
    await flush(readBatch);
    return results;
  }
}
