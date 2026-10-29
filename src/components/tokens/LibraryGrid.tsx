import { cn } from "@/lib/utils";
import { useMemo, useState } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { Copy, LayoutGrid, List, Pencil, Star, Trash2 } from "lucide-react";
import type { TokenSet } from "@/lib/design/library/types";
import { validateSet } from "@/lib/design/library/validate";
import { scopedVars } from "@/lib/design/library/apply";
import { motion as motionTokens } from "@/lib/design/tokens";
import { Btn, Pill, inputClass } from "./parts";
import { PaletteDots, SOURCE_LABEL } from "./SetSwitcher";
import { useIsDark } from "./PreviewStrip";

export interface LibraryActions {
  onApply: (s: TokenSet) => void;
  onEdit: (s: TokenSet) => void;
  onDuplicate: (s: TokenSet) => void;
  onFavorite: (s: TokenSet) => void;
  onDelete: (s: TokenSet) => void;
  onReorder: (ids: string[]) => void;
}

function SetCard({ set, active, list, a, dragProps }: { set: TokenSet; active: boolean; list: boolean; a: LibraryActions; dragProps?: Record<string, unknown> }) {
  const mode = useIsDark() ? "dark" : "light";
  const v = useMemo(() => validateSet(set.tokens), [set.tokens]);
  const aaFails = v.contrast.filter((c) => !c.pass).length;
  return (
    <div {...dragProps} className={`flex gap-3 rounded-card bg-st-surface p-3 shadow-st-card ${list ? "flex-row items-center" : "flex-col"}`}>
      <div style={scopedVars(set.tokens, mode)} className={`flex shrink-0 items-center justify-between gap-2 rounded-control bg-canvas p-2 ${list ? "w-32" : ""}`}>
        <span className="font-st-sans text-h3 font-semibold text-ink" aria-hidden>Aa</span>
        <span className="size-6 rounded-control bg-st-accent shadow-st-btn" aria-hidden />
      </div>
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <div className="flex items-center gap-2">
          <span className="min-w-0 truncate text-ui font-medium text-ink">{set.name}</span>
          {active && <Pill tone="accent">Active</Pill>}
        </div>
        {!list && <p className="line-clamp-2 text-ui-sm text-ink-2">{set.description}</p>}
        <div className="flex flex-wrap items-center gap-1">
          <PaletteDots set={set} size="sm" />
          <Pill>{SOURCE_LABEL[set.source]}</Pill>
          {v.ok && !aaFails ? <Pill tone="ok">AA pass</Pill> : <Pill tone="bad">{v.errors.length + aaFails} issues</Pill>}
          {set.tags.slice(0, 3).map((t) => <Pill key={t}>{t}</Pill>)}
        </div>
      </div>
      <div className="flex shrink-0 items-center gap-1">
        <Btn size="sm" variant={active ? "ghost" : "primary"} disabled={active} onClick={() => a.onApply(set)}>{active ? "Applied" : "Apply"}</Btn>
        <Btn size="sm" variant="icon" className="size-7" aria-label={`Edit ${set.name}`} onClick={() => a.onEdit(set)}><Pencil className="size-4" aria-hidden /></Btn>
        <Btn size="sm" variant="icon" className="size-7" aria-label={`Duplicate ${set.name}`} onClick={() => a.onDuplicate(set)}><Copy className="size-4" aria-hidden /></Btn>
        <Btn size="sm" variant="icon" className="size-7" aria-label={set.favorite ? `Unfavorite ${set.name}` : `Favorite ${set.name}`} onClick={() => a.onFavorite(set)}>
          <Star className={`size-4 ${set.favorite ? "fill-current text-orange" : ""}`} aria-hidden />
        </Btn>
        {set.source !== "builtin" && (
          <Btn size="sm" variant="icon" className="size-7" aria-label={`Delete ${set.name}`} onClick={() => a.onDelete(set)}><Trash2 className="size-4" aria-hidden /></Btn>
        )}
      </div>
    </div>
  );
}

export function LibraryGrid({ sets, activeId, wide, actions }: { sets: TokenSet[]; activeId: string; wide: boolean; actions: LibraryActions }) {
  const [q, setQ] = useState("");
  const [tag, setTag] = useState("");
  const [sort, setSort] = useState<"recent" | "name">("recent");
  const [list, setList] = useState(false);
  const [dragId, setDragId] = useState<string | null>(null);
  const reduce = useReducedMotion();
  const tags = useMemo(() => [...new Set(sets.flatMap((s) => s.tags))].sort(), [sets]);
  const shown = useMemo(() => {
    const t = q.toLowerCase();
    const filtered = sets.filter((s) => (!tag || s.tags.includes(tag)) && (!t || `${s.name} ${s.description}`.toLowerCase().includes(t)));
    const favs = filtered.filter((s) => s.favorite).sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
    const rest = filtered.filter((s) => !s.favorite).sort((a, b) => (sort === "name" ? a.name.localeCompare(b.name) : b.updatedAt - a.updatedAt));
    return { favs, rest };
  }, [sets, q, tag, sort]);

  const drop = (targetId: string) => {
    if (!dragId || dragId === targetId) return;
    const ids = shown.favs.map((s) => s.id).filter((id) => id !== dragId);
    ids.splice(ids.indexOf(targetId), 0, dragId);
    actions.onReorder(ids);
    setDragId(null);
  };

  const grid = list || !wide ? "flex flex-col gap-2" : "grid grid-cols-2 gap-3";
  const card = (s: TokenSet, i: number, fav: boolean) => (
    <motion.div key={s.id} layout={!reduce} transition={motionTokens.spring.soft}
      initial={reduce ? { opacity: 0 } : { opacity: 0, y: 8, filter: "blur(8px)" }} animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
      style={{ transitionDelay: `${i * 50}ms` }}>
      <SetCard set={s} active={s.id === activeId} list={list} a={actions}
        dragProps={fav ? { draggable: true, onDragStart: () => setDragId(s.id), onDragOver: (e: DragEvent) => e.preventDefault(), onDrop: () => drop(s.id), "aria-roledescription": "draggable favorite" } : undefined} />
    </motion.div>
  );

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-2">
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search name or description" aria-label="Search token sets" className={cn(inputClass, "min-w-0 flex-1")} />
        <select aria-label="Filter by tag" value={tag} onChange={(e) => setTag(e.target.value)} className={cn(inputClass, "w-auto")}>
          <option value="">All tags</option>
          {tags.map((t) => <option key={t} value={t}>{t}</option>)}
        </select>
        <select aria-label="Sort" value={sort} onChange={(e) => setSort(e.target.value as "recent" | "name")} className={cn(inputClass, "w-auto")}>
          <option value="recent">Recent</option>
          <option value="name">Name</option>
        </select>
        <Btn variant="icon" aria-label={list ? "Show as grid" : "Show as list"} onClick={() => setList((l) => !l)}>
          {list ? <LayoutGrid className="size-4" aria-hidden /> : <List className="size-4" aria-hidden />}
        </Btn>
      </div>
      {shown.favs.length > 0 && (
        <div className="flex flex-col gap-2">
          <span className="text-micro text-ink-3">Favorites. Drag to reorder.</span>
          <div className={grid}>{shown.favs.map((s, i) => card(s, i, true))}</div>
        </div>
      )}
      <div className={grid}>{shown.rest.map((s, i) => card(s, i, false))}</div>
      {!shown.favs.length && !shown.rest.length && <p className="text-ui-sm text-ink-3">No sets match these filters.</p>}
    </div>
  );
}
