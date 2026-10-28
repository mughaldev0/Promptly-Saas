import { useCallback, useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { AnimatePresence, MotionConfig, motion } from "framer-motion";
import { SlidersHorizontal, ArrowDownUp, ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { PageShell } from "@/components/layout/page-shell";
import { AnimatedLetters } from "@/components/ui/animated-letters";
import { BlurReveal, BlurRevealText } from "@/components/ui/blur-reveal";
import { useIdeaFilters } from "@/hooks/use-idea-filters";
import { CATEGORIES, DEFAULT_FILTERS, ideas } from "@/lib/ideas";
import { IdeaSearch } from "@/components/ideas/IdeaSearch";
import { FilterPanel } from "@/components/ideas/FilterPanel";
import { BlobSelect } from "@/components/ideas/BlobSelect";
import { ActiveFilters, type FilterChip } from "@/components/ideas/ActiveFilters";
import { IdeaGrid } from "@/components/ideas/IdeaGrid";
import "@/components/ideas/ideas.css";
export default function Ideas() {
  const { filters, query, setQuery, update, results, saved, toggleSaved, clear, pending } = useIdeaFilters();
  const [open, setOpen] = useState(false), [sortOpen, setSortOpen] = useState(false);
  const sortRoot = useRef<HTMLDivElement>(null);
  useEffect(() => { if (!sortOpen) return; const key = (e: KeyboardEvent) => { if (e.key === "Escape") setSortOpen(false); }; const outside = (e: PointerEvent) => { if (!sortRoot.current?.contains(e.target as Node)) setSortOpen(false); }; document.addEventListener("keydown", key); document.addEventListener("pointerdown", outside); return () => { document.removeEventListener("keydown", key); document.removeEventListener("pointerdown", outside); }; }, [sortOpen]);
  const close = useCallback(() => setOpen(false), []);
  const chips: FilterChip[] = [];
  if (filters.cat !== "All") chips.push({ label: filters.cat, remove: () => update({ cat: "All" }) });
  if (filters.len !== "Any") chips.push({ label: `${filters.len} steps`, remove: () => update({ len: "Any" }) });
  if (filters.level !== "Any") chips.push({ label: filters.level, remove: () => update({ level: "Any" }) });
  filters.builders.forEach(builder => chips.push({ label: builder, remove: () => update({ builders: filters.builders.filter(b => b !== builder) }) }));
  if (filters.savedOnly) chips.push({ label: "Saved only", remove: () => update({ savedOnly: false }) });
  return <MotionConfig reducedMotion="user"><PageShell className="ideas-page"><BlurReveal className="mb-3 text-xs font-semibold uppercase text-ink-3">Idea library</BlurReveal><div className="flex items-center justify-between gap-4"><AnimatedLetters text="Prompt ideas" /><div className="flex shrink-0 gap-1 text-sm tabular-nums text-ink-3"><span className="relative inline-flex h-5 min-w-5 justify-center overflow-hidden"><AnimatePresence mode="popLayout"><motion.span key={results.length} initial={{ y: 20, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: -20, opacity: 0 }}>{results.length}</motion.span></AnimatePresence></span>ideas</div></div><p className="mt-4 max-w-2xl text-lg leading-7 text-ink-3"><BlurRevealText text="Pick a starting point and open it in the Studio to customise." delay={0.15} stagger={0.025} /></p>
    <div className="relative mt-10 flex flex-wrap items-center gap-3"><div className="w-full sm:w-auto sm:flex-1"><IdeaSearch value={query} onChange={setQuery} pending={pending} /></div><div className="relative ml-auto flex gap-2 sm:ml-0"><Button variant="outline" className="h-12 gap-2 rounded-full border-line bg-st-surface text-ink-2" aria-expanded={open} onClick={() => { setOpen(v => !v); setSortOpen(false); }}><SlidersHorizontal className="size-4" />Filters{chips.length > 0 && <span className="flex size-5 items-center justify-center rounded-full bg-ink text-[10px] text-st-surface">{chips.length}</span>}</Button><Button variant="outline" className="h-12 gap-2 rounded-full border-line bg-st-surface text-ink-2" aria-expanded={sortOpen} onClick={() => { setSortOpen(v => !v); setOpen(false); }}><ArrowDownUp className="size-4" /><span>{filters.sort}</span></Button><AnimatePresence>{open && <><div className="fixed inset-0 z-30 bg-background/70 backdrop-blur-sm sm:hidden" onClick={close} /><FilterPanel filters={filters} update={update} reset={() => update({ ...DEFAULT_FILTERS, q: filters.q })} count={results.length} close={close} /></>}{sortOpen && <motion.div ref={sortRoot} className="absolute right-0 top-14 z-30 w-60 rounded-control border border-line bg-st-surface p-3 shadow-elevated" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}><BlobSelect group="Sort" options={["Featured", "Newest", "Most used", "A-Z"]} value={filters.sort} fallback="Featured" onChange={sort => { update({ sort }); setSortOpen(false); }} /></motion.div>}</AnimatePresence></div></div>
    <div className="mt-4"><ActiveFilters chips={chips} clear={() => update({ ...DEFAULT_FILTERS, q: filters.q })} /></div><p className="mb-6 mt-4 text-xs text-ink-3">Showing {results.length} of {ideas.length} ideas{filters.q ? ` for ‘${filters.q}’` : ""}{filters.cat !== "All" ? ` in ${filters.cat}` : ""}</p><div className="mb-6 overflow-x-auto sm:hidden"><div className="w-max"><BlobSelect group="Mobile category" options={CATEGORIES} value={filters.cat} fallback="All" onChange={cat => update({ cat })} /></div></div><IdeaGrid list={results} saved={saved} toggleSaved={toggleSaved} query={filters.q} clear={clear} /><BlurReveal className="mt-16 flex flex-col items-start justify-between gap-5 border-t border-line pt-10 sm:flex-row sm:items-center"><div><h2 className="text-xl font-semibold text-ink">Can’t find your idea?</h2><p className="mt-2 text-sm text-ink-3">Start with something of your own.</p></div><Button asChild className="gap-2 bg-ink text-st-surface hover:bg-ink"><Link to="/studio">Start from scratch<ArrowRight className="size-4" /></Link></Button></BlurReveal>
  </PageShell></MotionConfig>;
}
