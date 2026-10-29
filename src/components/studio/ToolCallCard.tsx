import { Palette, FilePlus, FilePen, FileSearch, FolderTree, FileX, ArrowRightLeft, HelpCircle, ListChecks, FolderPlus, Flag, Globe, FileText, Sparkles } from "lucide-react";
import type { ToolCallRecord } from "@/lib/agent/ui-bridge";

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
};

const LABELS: Record<string, string> = {
  write_file: "Write",
  edit_file: "Edit",
  read_file: "Read",
  search_files: "Search",
  list_files: "List",
  delete_file: "Delete",
  rename_file: "Rename",
  create_directory: "New folder",
  ask_user_questions: "Questions",
  update_plan: "Plan",
  check_design: "Design check",
  list_token_sets: "Token sets",
  compare_token_sets: "Compare sets",
  pick_token_set: "Apply set",
  finish: "Finish",
  web_search: "Search the web",
  read_page: "Read page",
  extract_facts: "Extract facts",
};

function targetOf(rec: ToolCallRecord): string {
  const a = rec.args as { path?: string; from?: string; to?: string; query?: string };
  if (rec.name === "rename_file") return `${a.from ?? ""} → ${a.to ?? ""}`;
  return a.path ?? a.query ?? "";
}

/** check_design result: red-tinted card listing violations, green when clean. */
function DesignCheckCard({ rec, onSelect }: { rec: ToolCallRecord; onSelect?: (path: string) => void }) {
  const d = rec.design;
  const clean = d?.ok ?? false;
  const tone = !d ? "text-ink-3" : clean ? "text-green" : "text-red";
  return (
    <div
      className="flex w-full max-w-[380px] flex-col gap-1 rounded-chip bg-inset px-2 py-1 shadow-st-hairline transition-colors duration-base"
      style={{ animation: "fade-up var(--st-dur-base) var(--st-ease-out-expo) both" }}
      role="status"
      aria-live="polite"
    >
      <div className="flex items-center gap-2">
        <Palette className={`size-3.5 shrink-0 ${tone}`} strokeWidth={2} aria-hidden />
        <span className="text-ui-sm font-medium text-ink">Design check</span>
        <span className={`ml-auto font-mono text-micro ${tone}`}>
          {!d ? "checking" : clean ? "tokens ok" : `${d.violations.length} issue${d.violations.length === 1 ? "" : "s"}`}
        </span>
      </div>
      {d && !clean && (
        <ul className="flex flex-col gap-1">
          {d.violations.slice(0, 6).map((v, i) => (
            <li key={`${v.path}-${v.line}-${i}`} style={{ animation: `fade-up var(--st-dur-base) var(--st-ease-out-expo) ${i * 50}ms both` }}>
              <button
                type="button"
                onClick={() => onSelect?.(v.path)}
                className="w-full rounded-chip px-1 text-left text-micro text-ink-2 transition-colors duration-micro hover:bg-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-st-focus-ring"
              >
                <span className="font-mono text-red">{v.rule}</span> {v.path}:{v.line} <span className="font-mono text-ink">{v.found}</span>
                <span className="block text-ink-3">{v.suggestion}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/** One tool call in the chat — Coding-variant visual language from thinking.tsx. */
export function ToolCallCard({ rec, onSelect }: { rec: ToolCallRecord; onSelect?: (path: string) => void }) {
  if (rec.name === "check_design") return <DesignCheckCard rec={rec} onSelect={onSelect} />;
  const Icon = ICONS[rec.name] ?? FileSearch;
  const target = targetOf(rec);
  const done = rec.status !== "running";
  return (
    <button
      type="button"
      onClick={() => {
        const p = (rec.args as { path?: string; to?: string }).to ?? (rec.args as { path?: string }).path;
        if (p && onSelect) onSelect(p);
      }}
      className="flex min-h-7 w-full max-w-[380px] items-center gap-2 rounded-chip px-1.5 py-0.5 text-left transition-colors duration-150 hover:bg-hover"
      style={{ animation: "fade-up var(--st-dur-base) var(--st-ease-out-expo) both" }}
    >
      <Icon className="size-3.5 shrink-0 text-ink-3" strokeWidth={2} />
      <span className="min-w-0 truncate text-ui-sm font-medium text-ink">{LABELS[rec.name] ?? rec.name}</span>
      {target && <span className="shrink-0 truncate font-mono text-micro text-ink-3">{target}</span>}
      {rec.stats && (
        <span className="shrink-0 font-mono text-[11px] tabular-nums">
          <span className="text-green">+{rec.stats.added}</span>{" "}
          <span className="text-red">−{rec.stats.removed}</span>
        </span>
      )}
      {rec.status === "running" ? (
        <span
          className="ml-auto size-3 shrink-0 rounded-full border-[1.5px] border-line-strong border-t-ink-2"
          style={{ animation: "spin 700ms linear infinite" }}
        />
      ) : (
        <svg
          width="14" height="14" viewBox="0 0 24 24" fill="none"
          stroke={rec.status === "error" ? "var(--red)" : "var(--ink-3)"}
          strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" className="ml-auto shrink-0"
        >
          {rec.status === "error" ? <path d="M18 6L6 18M6 6l12 12" /> : <path d="M20 6L9 17l-5-5" />}
        </svg>
      )}
      {done && rec.status === "error" && <span className="sr-only">failed</span>}
    </button>
  );
}
