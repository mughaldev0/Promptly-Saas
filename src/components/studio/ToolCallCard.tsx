import { FilePlus, FilePen, FileSearch, FolderTree, FileX, ArrowRightLeft, HelpCircle, ListChecks, FolderPlus, Flag, Globe, FileText, Sparkles } from "lucide-react";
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

/** One tool call in the chat — Coding-variant visual language from thinking.tsx. */
export function ToolCallCard({ rec, onSelect }: { rec: ToolCallRecord; onSelect?: (path: string) => void }) {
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
