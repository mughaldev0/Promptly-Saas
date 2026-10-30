import { useCallback, useEffect, useMemo, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { Copy, Download, FileUp, Lock, LockOpen, Plus, Redo2, Shuffle, Sparkles, Undo2 } from "lucide-react";
import { useTokenLibrary, useTokenDraft } from "@/hooks/use-token-library";
import { applyTokenSet } from "@/lib/design/library/apply";
import { isBuiltin, DEFAULT_SET_ID, defaultDoc } from "@/lib/design/library/builtins";
import { validateSet } from "@/lib/design/library/validate";
import { diffSets, formatValue } from "@/lib/design/library/diff";
import { toCssVars, toDtcg, toNativeJson, toPrompt, toTailwind4, toZip } from "@/lib/design/library/io";
import type { TokenSet, TokenDoc } from "@/lib/design/library/types";
import { motion as motionTokens } from "@/lib/design/tokens";
import { Btn, Pill, Section } from "./parts";
import { SetSwitcher } from "./SetSwitcher";
import { LibraryGrid } from "./LibraryGrid";
import { TokenEditor } from "./TokenEditor";
import { PreviewStrip } from "./PreviewStrip";
import { ImportFlow } from "./ImportFlow";
import { QuickCreate } from "./QuickCreate";
import { StudioSoon } from "./StudioSoon";
import { remixTokenSet, type RemixLock } from "@/lib/design/library/generate";

export type TokenView = "library" | "editor" | "studio" | "import" | "create";

function download(name: string, data: string | Uint8Array, type: string) {
  const blob = new Blob([data as BlobPart], { type });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = name;
  a.click();
  window.setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

/** The Token Library: switcher, library, draft editor, import flow and export. */
export function TokenLibrary({ wide = false, initialView = "library" }: { wide?: boolean; initialView?: TokenView }) {
  const { store, sets, activeId } = useTokenLibrary();
  const [view, setView] = useState<TokenView>(initialView);
  const [locks, setLocks] = useState<RemixLock[]>([]);
  const [selectedId, setSelectedId] = useState<string>(DEFAULT_SET_ID);
  const [notice, setNotice] = useState<{ text: string; undo?: () => void } | null>(null);
  const [pendingApply, setPendingApply] = useState<TokenSet | null>(null);
  const [exportOpen, setExportOpen] = useState(false);
  const [showDiff, setShowDiff] = useState(false);
  const reduce = useReducedMotion();

  useEffect(() => { setSelectedId((cur) => (cur === DEFAULT_SET_ID ? activeId : cur)); }, [activeId]);
  const selected = sets.find((s) => s.id === selectedId) ?? sets[0];
  const draft = useTokenDraft(view === "editor" ? selected : undefined);
  const readOnly = !!selected && isBuiltin(selected.id);

  const say = useCallback((text: string, undo?: () => void) => {
    setNotice({ text, undo });
    window.setTimeout(() => setNotice((n) => (n?.text === text ? null : n)), 6000);
  }, []);

  const apply = async (s: TokenSet, force = false) => {
    const res = await applyTokenSet(s.id, { force });
    if (res.blocked) { setPendingApply(s); return; }
    setPendingApply(null);
    const aa = res.validation.contrast.filter((c) => !c.pass).length;
    say(`Applied ${s.name}.${aa ? ` ${aa} contrast pair(s) fail AA.` : ""}`);
  };
  const duplicate = async (s: TokenSet) => {
    const copy = await store.duplicate(s.id);
    setSelectedId(copy.id);
    say(`Duplicated as ${copy.name}.`);
    return copy;
  };
  const remove = async (s: TokenSet) => {
    const deleted = await store.delete(s.id);
    if (selectedId === s.id) setSelectedId(activeId === s.id ? DEFAULT_SET_ID : activeId);
    say(`Deleted ${s.name}.`, deleted ? () => void store.restore(deleted).then(() => say(`Restored ${s.name}.`)) : undefined);
  };
  const favorite = (s: TokenSet) => void store.update(s.id, { favorite: !s.favorite, order: Date.now() });
  const reorder = (ids: string[]) => ids.forEach((id, i) => void store.update(id, { order: i }));

  const save = async () => {
    if (!selected || !draft.draft) return;
    if (readOnly) {
      const copy = await store.create({ ...draft.draft.meta, name: `${draft.draft.meta.name.replace(/ \(default\)$/, "")} copy`, source: "manual", tokens: draft.draft.tokens });
      await store.clearDraft(selected.id);
      setSelectedId(copy.id);
      say(`Builtin sets are read-only. Saved your edits as ${copy.name}.`);
      return;
    }
    await store.update(selected.id, { ...draft.draft.meta, tokens: draft.draft.tokens });
    await store.clearDraft(selected.id);
    draft.markSaved();
    say(`Saved ${draft.draft.meta.name}.`);
    if (selected.id === activeId) await applyTokenSet(selected.id, { force: true });
  };

  const remix = async (s: TokenSet) => {
    const copy = await store.create({
      name: `${s.name.replace(/ \(default\)$/, "")} remix`, description: `Remix of ${s.name}.`, tags: [...new Set([...s.tags, "remix"])],
      mood: s.mood, source: "manual", tokens: remixTokenSet(s.tokens, locks),
    });
    setSelectedId(copy.id);
    say(`Remixed into ${copy.name}.`, () => void store.delete(copy.id).then(() => setSelectedId(s.id)));
  };
  const toggleLock = (l: RemixLock) => setLocks((cur) => (cur.includes(l) ? cur.filter((x) => x !== l) : [...cur, l]));

  const newSet = async () => {
    const s = await store.create({ name: "Untitled set", description: "A new set based on the default tokens.", tags: ["draft"], source: "manual", tokens: defaultDoc() });
    setSelectedId(s.id);
    setView("editor");
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (view !== "editor" || !(e.ctrlKey || e.metaKey) || e.key.toLowerCase() !== "z") return;
    const tag = (e.target as HTMLElement).tagName;
    if (tag === "INPUT" || tag === "TEXTAREA") return;
    e.preventDefault();
    if (e.shiftKey) draft.redo(); else draft.undo();
  };

  const diff = useMemo(() => (selected && draft.draft ? diffSets(selected.tokens, draft.draft.tokens) : null), [selected, draft.draft]);
  const pendingValidation = pendingApply ? validateSet(pendingApply.tokens) : null;

  const exportItems: [string, () => void][] = selected ? [
    ["DTCG JSON", () => download(`${slug(selected.name)}.tokens.json`, toDtcg(selected), "application/json")],
    ["tokens.json (native)", () => download(`${slug(selected.name)}.json`, toNativeJson(selected), "application/json")],
    ["CSS variables", () => download(`${slug(selected.name)}.css`, toCssVars(selected), "text/css")],
    ["Tailwind 4 @theme", () => download(`${slug(selected.name)}.theme.css`, toTailwind4(selected), "text/css")],
    ["ZIP of all sets", () => void store.export().then((all) => download("token-sets.zip", toZip(all), "application/zip"))],
    ["Copy as prompt", () => void navigator.clipboard.writeText(toPrompt(selected)).then(() => say("Copied the set as a prompt."))],
  ] : [];

  const enter = reduce ? { opacity: 0 } : { opacity: 0, y: 8, filter: "blur(8px)" };

  return (
    <div className="flex h-full min-h-0 flex-col" onKeyDown={onKeyDown}>
      <div className="flex flex-col gap-2 border-b border-line p-3">
        <div className="flex items-center gap-2">
          <SetSwitcher sets={sets} value={selected?.id ?? ""} activeId={activeId} onChange={setSelectedId} onFavorite={favorite} />
          {selected && selected.id !== activeId && <Btn variant="primary" onClick={() => void apply(selected)}>Apply</Btn>}
        </div>
        <div className="flex flex-wrap items-center gap-1">
          <Btn size="sm" variant="ghost" onClick={() => void newSet()}><Plus className="size-4" aria-hidden />New</Btn>
          <Btn size="sm" variant="ghost" onClick={() => setView("create")}><Sparkles className="size-4" aria-hidden />Quick create</Btn>
          <Btn size="sm" variant="ghost" onClick={() => setView("import")}><FileUp className="size-4" aria-hidden />Import</Btn>
          <Btn size="sm" variant="ghost" disabled={!selected} onClick={() => selected && void duplicate(selected)}><Copy className="size-4" aria-hidden />Duplicate</Btn>
          <span className="inline-flex items-center">
            <Btn size="sm" variant="ghost" disabled={!selected} title="Randomize accent and radius within AA-safe ranges" onClick={() => selected && void remix(selected)}><Shuffle className="size-4" aria-hidden />Remix</Btn>
            {(["color", "radius"] as const).map((l) => (
              <Btn key={l} size="sm" variant="icon" className="size-7" aria-pressed={locks.includes(l)} title={`${locks.includes(l) ? "Unlock" : "Lock"} ${l} when remixing`}
                aria-label={`${locks.includes(l) ? "Unlock" : "Lock"} ${l} when remixing`} onClick={() => toggleLock(l)}>
                {locks.includes(l) ? <Lock className="size-3" aria-hidden /> : <LockOpen className="size-3" aria-hidden />}
              </Btn>
            ))}
          </span>
          <div className="relative">
            <Btn size="sm" variant="ghost" aria-expanded={exportOpen} onClick={() => setExportOpen((o) => !o)}><Download className="size-4" aria-hidden />Export</Btn>
            <AnimatePresence>
              {exportOpen && (
                <motion.ul className="absolute left-0 top-8 z-popover flex w-48 flex-col rounded-card bg-st-surface p-1 shadow-st-popover"
                  initial={enter} animate={{ opacity: 1, y: 0, filter: "blur(0px)" }} exit={{ opacity: 0, transition: { duration: motionTokens.duration.exit } }}
                  transition={{ duration: motionTokens.duration.base, ease: motionTokens.ease.outExpo }}>
                  {exportItems.map(([label, fn]) => (
                    <li key={label}><Btn size="sm" variant="ghost" className="w-full" onClick={() => { fn(); setExportOpen(false); }}>{label}</Btn></li>
                  ))}
                </motion.ul>
              )}
            </AnimatePresence>
          </div>
          <div className="ml-auto flex gap-1" role="tablist" aria-label="Token views">
            {(["library", "editor", "studio"] as const).map((v) => (
              <button key={v} role="tab" type="button" aria-selected={view === v} onClick={() => setView(v)}
                className={`relative rounded-control px-2 py-1 text-micro font-medium capitalize transition-colors duration-micro focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-st-focus-ring ${view === v ? "text-ink" : "text-ink-2 hover:text-ink"}`}>
                {view === v && <motion.span layoutId={`token-view-${wide ? "page" : "pane"}`} className="absolute inset-0 rounded-control bg-hover" transition={motionTokens.spring.snappy} />}
                <span className="relative inline-flex items-center gap-1">{v}{v === "studio" && <Pill tone="accent">Soon</Pill>}</span>
              </button>
            ))}
          </div>
        </div>
        <div aria-live="polite" className="min-h-0">
          <AnimatePresence>
            {notice && (
              <motion.p key={notice.text} className="flex items-center gap-2 text-micro text-ink-2"
                initial={enter} animate={{ opacity: 1, y: 0, filter: "blur(0px)" }} exit={{ opacity: 0, transition: { duration: motionTokens.duration.exit } }}
                transition={{ duration: motionTokens.duration.base, ease: motionTokens.ease.outExpo }}>
                {notice.text}
                {notice.undo && <Btn size="sm" variant="ghost" onClick={() => { notice.undo?.(); setNotice(null); }}>Undo</Btn>}
              </motion.p>
            )}
          </AnimatePresence>
          {pendingApply && pendingValidation && (
            <div role="alert" className="flex flex-col gap-1 rounded-control bg-inset p-2">
              <span className="text-micro text-red">{pendingApply.name} has {pendingValidation.errors.length} error(s): {pendingValidation.errors[0]}</span>
              <div className="flex gap-1">
                <Btn size="sm" onClick={() => void apply(pendingApply, true)}>Apply anyway</Btn>
                <Btn size="sm" variant="ghost" onClick={() => setPendingApply(null)}>Cancel</Btn>
              </div>
            </div>
          )}
        </div>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto p-3">
        <AnimatePresence mode="wait" initial={false}>
          <motion.div key={view} initial={enter} animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
            exit={{ opacity: 0, transition: { duration: motionTokens.duration.exit } }}
            transition={{ duration: motionTokens.duration.base, ease: motionTokens.ease.outExpo }}>
            {view === "library" && (
              <LibraryGrid sets={sets} activeId={activeId} wide={wide}
                actions={{ onApply: (s) => void apply(s), onEdit: (s) => { setSelectedId(s.id); setView("editor"); }, onDuplicate: (s) => void duplicate(s), onFavorite: favorite, onDelete: (s) => void remove(s), onReorder: reorder }} />
            )}
            {view === "create" && (
              <QuickCreate onSaved={(s) => { setSelectedId(s.id); setView("library"); say(`Saved ${s.name}.`); }} onApply={(s) => { setSelectedId(s.id); void apply(s); }} />
            )}
            {view === "studio" && <StudioSoon />}
            {view === "import" && (
              <ImportFlow canMerge={!!selected && !readOnly} onCancel={() => setView("library")}
                onSave={async (items) => {
                  const created = await store.import(items.map((i) => ({ ...i, tags: ["imported"] })));
                  if (created[0]) setSelectedId(created[0].id);
                  setView("library");
                  say(`Saved ${created.length} imported set${created.length === 1 ? "" : "s"}.`);
                }}
                onMerge={async (tokens: TokenDoc) => {
                  if (!selected || readOnly) return;
                  await store.update(selected.id, { tokens });
                  setView("editor");
                  say(`Merged the import into ${selected.name}.`);
                }} />
            )}
            {view === "editor" && selected && draft.draft && (
              <div className="flex flex-col gap-4">
                <Section title={draft.draft.meta.name} action={
                  <div className="flex items-center gap-1">
                    {draft.dirty && <span className="size-2 rounded-chip bg-orange" role="img" aria-label="Unsaved changes" />}
                    {readOnly && <Pill>read-only, saves as a copy</Pill>}
                    <Btn size="sm" variant="icon" className="size-7" aria-label="Undo" disabled={!draft.canUndo} onClick={draft.undo}><Undo2 className="size-4" aria-hidden /></Btn>
                    <Btn size="sm" variant="icon" className="size-7" aria-label="Redo" disabled={!draft.canRedo} onClick={draft.redo}><Redo2 className="size-4" aria-hidden /></Btn>
                    <Btn size="sm" variant="ghost" disabled={!draft.dirty} onClick={() => setShowDiff((d) => !d)}>Diff{diff?.total ? ` ${diff.total}` : ""}</Btn>
                    <Btn size="sm" variant="ghost" disabled={!draft.dirty} onClick={() => void draft.discard()}>Discard</Btn>
                    <Btn size="sm" variant="primary" disabled={!draft.dirty} onClick={() => void save()}>Save</Btn>
                  </div>
                }>
                  <AnimatePresence initial={false}>
                    {showDiff && diff && diff.total > 0 && (
                      <motion.ul aria-label="Changed tokens" className="flex flex-col gap-1 rounded-control bg-inset p-2"
                        initial={enter} animate={{ opacity: 1, y: 0, filter: "blur(0px)" }} exit={{ opacity: 0, transition: { duration: motionTokens.duration.exit } }}
                        transition={{ duration: motionTokens.duration.base, ease: motionTokens.ease.outExpo }}>
                        {Object.entries(diff).filter(([k]) => k !== "total").flatMap(([, list]) => list as { key: string; old: unknown; new: unknown }[]).map((c) => (
                          <li key={c.key} className="font-mono text-micro text-ink-2">
                            <span className="text-ink">{c.key}</span> <span className="text-red line-through">{formatValue(c.old)}</span> <span className="text-green">{formatValue(c.new)}</span>
                          </li>
                        ))}
                      </motion.ul>
                    )}
                  </AnimatePresence>
                  <TokenEditor doc={draft.draft.tokens} meta={draft.draft.meta} edit={draft.edit} wide={wide} readOnly={false} />
                </Section>
                <PreviewStrip doc={draft.draft.tokens} />
              </div>
            )}
          </motion.div>
        </AnimatePresence>
      </div>
    </div>
  );
}
