import { Search } from "lucide-react";
import type { RefObject } from "react";
export function SidebarSearch({ value, onChange, inputRef }: { value: string; onChange: (value: string) => void; inputRef: RefObject<HTMLInputElement> }) {
  return <div className="relative mb-5"><Search className="pointer-events-none absolute left-3 top-3 size-4 text-ink-3" /><input ref={inputRef} aria-label="Search documentation" value={value} onChange={e => onChange(e.target.value)} placeholder="Search docs…" className="docs-search h-10 w-full rounded-full border border-line bg-inset pl-9 pr-14 text-sm text-ink outline-none" /><kbd className="pointer-events-none absolute right-3 top-3 text-[10px] text-ink-3">Ctrl K</kbd></div>;
}