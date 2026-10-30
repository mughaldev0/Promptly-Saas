import { motion as motionTokens } from "@/lib/design/tokens";
import { useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import {
  ChevronRight, FilePlus, FilePen, FileSearch, FolderTree, FileX, ArrowRightLeft, FolderPlus,
  ListChecks, Palette, Flag, Globe, FileText, Sparkles, HelpCircle, Download, Activity, Search,
} from "lucide-react";
import { PillTabs, CopyButton } from "./primitives";
import { EASE_OUT } from "@/components/ui/blur-reveal";
import { traceStore, traceToMarkdown, turnTotals, type TraceStep, type TurnTrace, type PageVisit } from "@/lib/agent/trace";
import { ACTIVE_MODEL, estimateCostUsd, formatTokens } from "@/lib/agent/usage";
import { buildContext, buildSystemText, makeBudgetPlan } from "@/lib/context";
import type { ConversationHistory } from "@/lib/context";
import type { PromptNode } from "@/lib/chain";

const ICONS: Record<string, typeof FilePlus> = {
  write_file: FilePlus,
  edit_file: FilePen,
  read_file: FileSearch,
  search_files: FileSearch,
  list_files: FolderTree,
  delete_file: FileX,
  rename_file: ArrowRightLeft,
  create_directory: FolderPlus,
  ask_user_questions: HelpCircle,
  update_plan: ListChecks,
  check_design: Palette,
  list_token_sets: Palette,
  compare_token_sets: Palette,
  pick_token_set: Palette,
  finish: Flag,
  web_search: Globe,
  read_page: FileText,
  extract_facts: Sparkles,
  activity: Activity,
};

const LAYER_CLASSES = ["bg-st-accent", "bg-green", "bg-orange", "bg-red", "bg-ink-3", "bg-line-strong"];

type Filter = "all" | "pages" | "files" | "errors";

function fmtMs(ms: number): string {
  return ms >= 1000 ? `${(ms / 1000).toFixed(1)}s` : `${Math.round(ms)}ms`;
}

/** Stacked-favicons mini view of pages visited; expands into the full list. */
function PagesStrip({ pages }: { pages: PageVisit[] }) {
  const [open, setOpen] = useState(false);
  if (!pages.length) return null;
  return (
    <div className="border-b border-line px-3 py-2">
      <button type="button" onClick={() => setOpen((o) => !o)} className="flex w-full items-center gap-2 rounded-chip px-1 py-0.5 text-left transition-colors hover:bg-hover">
        <span className="flex -space-x-1.5">
          {pages.slice(0, 5).map((p) => (
            <span key={p.id} className={`flex size-5 items-center justify-center rounded-full bg-inset font-mono text-[9px] shadow-st-hairline ${p.ok ? "text-ink-2" : "text-red"}`}>
              {p.domain.slice(0, 1).toUpperCase()}
            </span>
          ))}
        </span>
        <span className="text-ui-sm font-medium text-ink">{pages.length} page{pages.length === 1 ? "" : "s"} visited</span>
        <ChevronRight className="ml-auto size-3.5 text-ink-3 transition-transform duration-200" style={{ transform: open ? "rotate(90deg)" : undefined }} />
      </button>
      <div className="grid transition-[grid-template-rows] duration-300" style={{ gridTemplateRows: open ? "1fr" : "0fr", transitionTimingFunction: "var(--st-ease-out-expo)" }}>
        <div className="overflow-hidden">
          <ul className="flex flex-col gap-0.5 pt-1.5">
            {pages.map((p) => (
              <li key={p.id}>
                <a
                  href={p.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center gap-2 rounded-chip px-1 py-0.5 text-ui-sm text-ink-2 transition-colors hover:bg-hover hover:text-ink"
                >
                  <span className={`shrink-0 font-mono text-micro ${p.ok ? "text-ink-3" : "text-red"}`}>{p.ok ? `[${p.citation ?? "–"}]` : "✕"}</span>
                  <span className="min-w-0 truncate font-medium">{p.title ?? p.domain}</span>
                  <span className="shrink-0 font-mono text-micro text-ink-3">{p.status ?? ""}{p.bytes !== undefined ? ` · ${p.bytes}b` : ""}</span>
                  {!p.ok && <span className="shrink-0 text-micro text-red">{p.reason ?? "failed"}</span>}
                  <span className="min-w-0 flex-1 truncate text-right font-mono text-micro text-ink-3">{p.url}</span>
                </a>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}

function StepRow({ step, index, runningTotal }: { step: TraceStep; index: number; runningTotal: number }) {
  const [open, setOpen] = useState(false);
  const reduce = useReducedMotion();
  const Icon = ICONS[step.tool] ?? Activity;
  const tone = step.status === "error" ? "text-red" : step.retried ? "text-orange" : "text-ink-3";
  return (
    <motion.div
      initial={reduce ? { opacity: 0 } : { opacity: 0, y: 8, filter: "blur(6px)" }}
      animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
      transition={{ duration: motionTokens.duration.base, ease: EASE_OUT, delay: reduce ? 0 : Math.min(index, 8) * 0.06 }}
    >
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        className="flex w-full items-center gap-2 rounded-chip px-1.5 py-1 text-left transition-colors duration-100 hover:bg-hover"
      >
        <Icon className={`size-3.5 shrink-0 ${tone}`} strokeWidth={2} />
        <span className="shrink-0 text-ui-sm font-medium text-ink">{step.label}</span>
        {step.argsSummary && <span className="min-w-0 flex-1 truncate font-mono text-micro text-ink-3">{step.argsSummary}</span>}
        {step.cacheHit && <span className="shrink-0 rounded-chip bg-inset px-1 font-mono text-micro text-ink-3">cache</span>}
        {step.retried && <span className="shrink-0 rounded-chip bg-inset px-1 font-mono text-micro text-orange">retried</span>}
        {step.repairs && <span className="shrink-0 rounded-chip bg-inset px-1 font-mono text-micro text-orange">repaired</span>}
        <span className="shrink-0 font-mono text-micro tabular-nums text-ink-3">
          {step.tokensIn}/{step.tokensOut} <span className="text-ink-3">est.</span> · Σ{formatTokens(runningTotal)}
        </span>
        {step.status === "running" ? (
          <span
            className="size-3 shrink-0 rounded-full border-[1.5px] border-line-strong border-t-ink-2"
            style={{ animation: reduce ? "none" : "spin 700ms linear infinite, shimmer-text 1.4s linear infinite" }}
          />
        ) : (
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke={step.status === "error" ? "var(--red)" : "var(--ink-3)"} strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" className="shrink-0">
            {step.status === "error" ? <path d="M18 6L6 18M6 6l12 12" /> : <path d="M20 6L9 17l-5-5" />}
          </svg>
        )}
        <span className="w-12 shrink-0 text-right font-mono text-micro tabular-nums text-ink-3">{step.durationMs !== undefined ? fmtMs(step.durationMs) : "…"}</span>
      </button>
      <div className="grid transition-[grid-template-rows] duration-300" style={{ gridTemplateRows: open ? "1fr" : "0fr", transitionTimingFunction: "var(--st-ease-out-expo)" }}>
        <div className="overflow-hidden">
          <div className="mx-1.5 mb-1 flex flex-col gap-1.5 rounded-chip bg-inset p-2 font-mono text-micro text-ink-2">
            {step.error && <p className="text-red">{step.error}</p>}
            {step.repairs && <p className="text-orange">repairs: {step.repairs.join("; ")}</p>}
            {step.cacheHit && <p className="text-ink-3">served from cache</p>}
            <div>
              <p className="mb-0.5 text-ink-3">arguments</p>
              <pre className="max-h-40 overflow-auto whitespace-pre-wrap">{JSON.stringify(step.args, null, 2)}</pre>
            </div>
            {step.resultRef && (
              <div>
                <p className="mb-0.5 text-ink-3">full result ({step.resultRef})</p>
                <pre className="max-h-40 overflow-auto whitespace-pre-wrap">{traceStore.fullResult(step) ?? "Result no longer in store."}</pre>
              </div>
            )}
          </div>
        </div>
      </div>
    </motion.div>
  );
}

function TurnGroup({ turn, defaultOpen, focus }: { turn: TurnTrace; defaultOpen: boolean; focus: boolean }) {
  const [open, setOpen] = useState(defaultOpen || focus);
  const t = turnTotals(turn);
  const runningTotals = useMemo(() => {
    let sum = 0;
    return turn.steps.map((s) => (sum += s.tokensIn + s.tokensOut));
  }, [turn.steps]);
  return (
    <section data-turn={turn.id} className="flex flex-col gap-0.5">
      <button type="button" onClick={() => setOpen((o) => !o)} aria-expanded={open} className="flex items-center gap-2 rounded-chip px-1.5 py-1 text-left transition-colors hover:bg-hover">
        <ChevronRight className="size-3.5 shrink-0 text-ink-3 transition-transform duration-200" style={{ transform: open ? "rotate(90deg)" : undefined }} />
        <span className="min-w-0 flex-1 truncate text-ui-sm font-medium text-ink">{turn.userMessage || "(turn)"}</span>
        <span className="shrink-0 font-mono text-micro tabular-nums text-ink-3">
          {t.steps} steps · {fmtMs(t.ms)} · {formatTokens(t.tokensIn + t.tokensOut)} tok est.
        </span>
      </button>
      <div className="grid transition-[grid-template-rows] duration-300" style={{ gridTemplateRows: open ? "1fr" : "0fr", transitionTimingFunction: "var(--st-ease-out-expo)" }}>
        <div className="overflow-hidden">
          <div className="flex flex-col gap-0.5 pl-3 pt-0.5">
            {turn.steps.map((s, i) => (
              <StepRow key={s.id} step={s} index={i} runningTotal={runningTotals[i]} />
            ))}
            {turn.steps.length === 0 && <p className="px-1.5 py-1 text-ui-sm text-ink-3">No tool calls this turn.</p>}
          </div>
        </div>
      </div>
    </section>
  );
}

export function ThinkingView({ turns, focusTurnId, history, nodes }: { turns: TurnTrace[]; focusTurnId: string | null; history: ConversationHistory | null; nodes: PromptNode[] }) {
  const reduce = useReducedMotion();
  const [filter, setFilter] = useState<Filter>("all");
  const [query, setQuery] = useState("");
  const scrollRef = useRef<HTMLDivElement>(null);
  const stick = useRef(true);
  const [budget, setBudget] = useState<{ byLayer: Record<string, number>; total: number; available: number } | null>(null);

  // Context budget bar by layer (same data as the dev inspector).
  useEffect(() => {
    if (!history) return;
    let alive = true;
    void buildContext({
      history: history.getPath(),
      systemText: buildSystemText({ browsing: false }).text,
      project: { idea: history.recall("idea")[0]?.value },
      chain: nodes,
      memoryFacts: history.allFacts(),
      previousSummary: history.summary && history.summarySignature ? { text: history.summary, signature: history.summarySignature } : null,
    }).then((r) => {
      if (alive) setBudget({ byLayer: r.tokens.byLayer, total: r.tokens.total, available: makeBudgetPlan().available });
    });
    return () => {
      alive = false;
    };
  }, [history, nodes, turns.length]);

  // Auto-scroll to the newest step unless the user scrolled up.
  useEffect(() => {
    const el = scrollRef.current;
    if (el && stick.current) el.scrollTo({ top: el.scrollHeight, behavior: reduce ? "instant" : "smooth" });
  }, [turns, reduce]);

  // Scroll to a focused turn (from the chat summary line) and expand it.
  useEffect(() => {
    if (!focusTurnId) return;
    const el = scrollRef.current?.querySelector(`[data-turn="${focusTurnId}"]`);
    el?.scrollIntoView({ block: "start", behavior: reduce ? "instant" : "smooth" });
    traceStore.setFocusTurn(null);
  }, [focusTurnId, reduce]);

  const totals = useMemo(() => {
    const all = turns.map(turnTotals);
    return {
      steps: all.reduce((n, t) => n + t.steps, 0),
      ms: all.reduce((n, t) => n + t.ms, 0),
      pages: all.reduce((n, t) => n + t.pages, 0),
      files: all.reduce((n, t) => n + t.files, 0),
      errors: all.reduce((n, t) => n + t.errors, 0),
      tokensIn: all.reduce((n, t) => n + t.tokensIn, 0),
      tokensOut: all.reduce((n, t) => n + t.tokensOut, 0),
    };
  }, [turns]);

  const allPages = useMemo(() => turns.flatMap((t) => t.pages), [turns]);

  const visibleTurns = useMemo(() => {
    const q = query.trim().toLowerCase();
    return turns
      .map((turn) => {
        let steps = turn.steps;
        if (filter === "errors") steps = steps.filter((s) => s.status === "error");
        if (filter === "pages") steps = steps.filter((s) => ["web_search", "read_page", "extract_facts"].includes(s.tool));
        if (filter === "files") steps = steps.filter((s) => ["write_file", "edit_file", "rename_file", "delete_file", "create_directory", "read_file", "list_files", "search_files"].includes(s.tool));
        if (q) steps = steps.filter((s) => `${s.tool} ${s.label} ${s.argsSummary}`.toLowerCase().includes(q));
        return { turn, steps };
      })
      .filter(({ turn, steps }) => steps.length > 0 || (!q && filter === "all"))
      .map(({ turn, steps }) => ({ ...turn, steps }));
  }, [turns, filter, query]);

  const downloadTrace = () => {
    const blob = new Blob([JSON.stringify({ exportedAt: new Date().toISOString(), model: ACTIVE_MODEL, estimated: true, turns }, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `promptly-trace-${Date.now()}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  if (!turns.length) {
    return (
      <div className="flex h-full flex-col items-center justify-center gap-1 px-6 text-center" style={{ animation: reduce ? "none" : "fade-up var(--st-dur-base) var(--st-ease-out-expo) both" }}>
        <p className="text-ui font-medium text-ink">Nothing traced yet</p>
        <p className="text-ui-sm text-ink-3">Every tool call, page visit and token count will appear here once the agent works.</p>
      </div>
    );
  }

  return (
    <div className="flex h-full flex-col">
      {/* Summary strip */}
      <div className="border-b border-line px-3 py-2">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 font-mono text-micro tabular-nums text-ink-2">
          <span>{totals.steps} steps</span>
          <span>{fmtMs(totals.ms)}</span>
          <span>{totals.pages} pages</span>
          <span>{totals.files} files</span>
          {totals.errors > 0 && <span className="text-red">{totals.errors} errors</span>}
          <span>
            {formatTokens(totals.tokensIn)} in / {formatTokens(totals.tokensOut)} out / {formatTokens(totals.tokensIn + totals.tokensOut)} total <span className="text-ink-3">est.</span>
          </span>
          <span className="text-ink-3">~${estimateCostUsd(ACTIVE_MODEL, totals.tokensIn, totals.tokensOut).toFixed(4)} estimate</span>
        </div>
        {budget && (
          <div className="mt-1.5">
            <div className="flex h-1.5 gap-px overflow-hidden rounded-full bg-field">
              {Object.entries(budget.byLayer).map(([layer, tokens], i) =>
                tokens > 0 ? (
                  <span key={layer} className={`h-full ${LAYER_CLASSES[i % LAYER_CLASSES.length]}`} style={{ width: `${Math.min(100, (tokens / budget.available) * 100)}%` }} title={`${layer}: ~${tokens} tokens`} />
                ) : null,
              )}
            </div>
            <p className="mt-0.5 font-mono text-micro tabular-nums text-ink-3">
              context ~{formatTokens(budget.total)} / {formatTokens(budget.available)} est. · {Object.entries(budget.byLayer).filter(([, t]) => t > 0).map(([l, t]) => `${l} ${formatTokens(t)}`).join(" · ")}
            </p>
          </div>
        )}
      </div>

      <PagesStrip pages={allPages} />

      {/* Filters + actions */}
      <div className="flex flex-wrap items-center gap-2 border-b border-line px-3 py-2">
        <PillTabs
          id="thinking-filter"
          size="sm"
          value={filter}
          onChange={(v) => setFilter(v as Filter)}
          items={[
            { value: "all", label: "All" },
            { value: "pages", label: "Pages" },
            { value: "files", label: "Files" },
            { value: "errors", label: "Errors" },
          ]}
        />
        <label className="flex min-w-0 flex-1 items-center gap-1.5 rounded-full bg-inset px-2 py-1 shadow-st-hairline">
          <Search className="size-3 shrink-0 text-ink-3" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Filter steps…"
            className="w-full min-w-0 bg-transparent text-ui-sm text-ink outline-none placeholder:text-ink-3"
          />
        </label>
        <CopyButton text={traceToMarkdown(turns)} label="Copy markdown" />
        <button
          type="button"
          onClick={downloadTrace}
          aria-label="Download trace as JSON"
          className="inline-flex h-6 items-center gap-1 rounded-chip px-1.5 text-micro font-medium text-ink-3 transition-colors duration-100 hover:bg-hover hover:text-ink active:scale-[0.97]"
        >
          <Download className="size-3.5" /> .json
        </button>
      </div>

      {/* Timeline, newest at the bottom */}
      <div
        ref={scrollRef}
        className="min-h-0 flex-1 overflow-y-auto p-3"
        onScroll={(e) => {
          const el = e.currentTarget;
          stick.current = el.scrollHeight - el.scrollTop - el.clientHeight < 80;
        }}
      >
        <div className="flex flex-col gap-2">
          {visibleTurns.map((turn, i) => (
            <TurnGroup key={turn.id} turn={turn} defaultOpen={i === visibleTurns.length - 1} focus={turn.id === focusTurnId} />
          ))}
          {visibleTurns.length === 0 && <p className="px-1.5 py-2 text-ui-sm text-ink-3">No steps match this filter.</p>}
        </div>
      </div>
      <AnimatePresence>{null}</AnimatePresence>
    </div>
  );
}
