import { useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { Check, ChevronsUpDown, Search, Star } from "lucide-react";
import type { TokenSet } from "@/lib/design/library/types";
import { colorOf } from "@/lib/design/library/validate";
import { motion as motionTokens } from "@/lib/design/tokens";
import { Pill, Swatch } from "./parts";
import { useIsDark } from "./PreviewStrip";

export const PALETTE_KEYS = ["canvas", "surface", "ink", "accent", "green"];

export function PaletteDots({ set, size = "md" }: { set: TokenSet; size?: "sm" | "md" }) {
  const mode = useIsDark() ? "dark" : "light";
  return (
    <span className="flex items-center gap-1" aria-label={`${set.name} palette`}>
      {PALETTE_KEYS.map((k) => <Swatch key={k} size={size} color={colorOf(set.tokens, k, mode)} />)}
    </span>
  );
}

export const SOURCE_LABEL: Record<TokenSet["source"], string> = {
  builtin: "builtin", manual: "manual", "import-dtcg": "dtcg", "import-css": "css", "import-tailwind": "tailwind", "import-figma": "figma", agent: "agent",
};

/** Searchable combobox for picking the set to view or edit. */
export function SetSwitcher({ sets, value, activeId, onChange, onFavorite }: {
  sets: TokenSet[]; value: string; activeId: string; onChange: (id: string) => void; onFavorite: (s: TokenSet) => void;
}) {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const [hi, setHi] = useState(0);
  const ref = useRef<HTMLDivElement>(null);
  const reduce = useReducedMotion();
  const current = sets.find((s) => s.id === value);
  const filtered = useMemo(() => {
    const t = q.toLowerCase();
    return sets.filter((s) => !t || `${s.name} ${s.description} ${s.tags.join(" ")}`.toLowerCase().includes(t))
      .sort((a, b) => Number(!!b.favorite) - Number(!!a.favorite));
  }, [sets, q]);
  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => { if (!ref.current?.contains(e.target as Node)) setOpen(false); };
    window.addEventListener("mousedown", close);
    return () => window.removeEventListener("mousedown", close);
  }, [open]);
  const pick = (id: string) => { onChange(id); setOpen(false); setQ(""); };
  return (
    <div ref={ref} className="relative min-w-0 flex-1">
      <button type="button" aria-haspopup="listbox" aria-expanded={open} onClick={() => setOpen((o) => !o)}
        className="flex h-8 w-full min-w-0 items-center gap-2 rounded-control bg-st-surface px-2 text-left text-ui text-ink shadow-st-btn transition-colors duration-micro hover:bg-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-st-focus-ring">
        {current && <PaletteDots set={current} size="sm" />}
        <span className="min-w-0 flex-1 truncate font-medium">{current?.name ?? "Choose a set"}</span>
        {value === activeId && <Pill tone="accent">Active</Pill>}
        <ChevronsUpDown className="size-4 shrink-0 text-ink-3" aria-hidden />
      </button>
      <AnimatePresence>
        {open && (
          <motion.div
            className="absolute inset-x-0 top-10 z-popover flex max-h-80 flex-col overflow-hidden rounded-card bg-st-surface shadow-st-popover"
            initial={reduce ? { opacity: 0 } : { opacity: 0, y: -4, filter: "blur(4px)" }}
            animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
            exit={{ opacity: 0, transition: { duration: motionTokens.duration.exit } }}
            transition={{ duration: motionTokens.duration.base, ease: motionTokens.ease.outExpo }}
          >
            <div className="flex items-center gap-2 border-b border-line px-2">
              <Search className="size-4 text-ink-3" aria-hidden />
              <input autoFocus value={q} aria-label="Search token sets" placeholder="Search sets"
                onChange={(e) => { setQ(e.target.value); setHi(0); }}
                onKeyDown={(e) => {
                  if (e.key === "ArrowDown") { e.preventDefault(); setHi((h) => Math.min(filtered.length - 1, h + 1)); }
                  if (e.key === "ArrowUp") { e.preventDefault(); setHi((h) => Math.max(0, h - 1)); }
                  if (e.key === "Enter" && filtered[hi]) pick(filtered[hi].id);
                  if (e.key === "Escape") setOpen(false);
                }}
                className="h-8 flex-1 bg-transparent text-ui text-ink placeholder:text-ink-3 focus-visible:outline-none" />
            </div>
            <ul role="listbox" aria-label="Token sets" className="overflow-y-auto p-1">
              {filtered.map((s, i) => (
                <li key={s.id} role="option" aria-selected={s.id === value} className="flex items-center gap-1">
                  <button type="button" onClick={() => pick(s.id)} onMouseEnter={() => setHi(i)}
                    className={`flex min-w-0 flex-1 items-center gap-2 rounded-chip px-2 py-1 text-left text-ui transition-colors duration-micro focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-st-focus-ring ${i === hi ? "bg-hover" : ""}`}>
                    <PaletteDots set={s} size="sm" />
                    <span className="min-w-0 flex-1 truncate text-ink">{s.name}</span>
                    <Pill>{SOURCE_LABEL[s.source]}</Pill>
                    {s.id === value && <Check className="size-4 text-accent-ink" aria-hidden />}
                  </button>
                  <button type="button" aria-label={s.favorite ? `Unfavorite ${s.name}` : `Favorite ${s.name}`} onClick={() => onFavorite(s)}
                    className="flex size-7 items-center justify-center rounded-chip text-ink-3 hover:bg-hover hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-st-focus-ring">
                    <Star className={`size-4 ${s.favorite ? "fill-current text-orange" : ""}`} aria-hidden />
                  </button>
                </li>
              ))}
              {!filtered.length && <li className="px-2 py-2 text-ui-sm text-ink-3">No sets match.</li>}
            </ul>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
