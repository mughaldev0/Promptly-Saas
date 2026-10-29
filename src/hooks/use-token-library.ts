import { useCallback, useEffect, useRef, useState } from "react";
import { getTokenLibrary, type Draft } from "@/lib/design/library/store";
import type { TokenSet, TokenDoc } from "@/lib/design/library/types";
import { DEFAULT_SET_ID } from "@/lib/design/library/builtins";

/** Live list of sets plus the active id; re-renders on any store change (and other tabs). */
export function useTokenLibrary() {
  const store = getTokenLibrary();
  const [sets, setSets] = useState<TokenSet[]>([]);
  const [activeId, setActiveId] = useState<string>(DEFAULT_SET_ID);
  const [loaded, setLoaded] = useState(false);
  const refresh = useCallback(async () => {
    setSets(await store.list());
    setActiveId(await store.getActive());
    setLoaded(true);
  }, [store]);
  useEffect(() => {
    void refresh();
    return store.subscribe(() => void refresh());
  }, [store, refresh]);
  return { store, sets, activeId, loaded, refresh };
}

type Meta = Draft["meta"];
interface Snapshot { tokens: TokenDoc; meta: Meta }

/**
 * Draft editing with undo/redo and IndexedDB autosave. Edits never touch the
 * live app; the caller decides when to save or apply.
 */
export function useTokenDraft(set: TokenSet | undefined) {
  const store = getTokenLibrary();
  const [present, setPresent] = useState<Snapshot | null>(null);
  const past = useRef<Snapshot[]>([]);
  const future = useRef<Snapshot[]>([]);
  const [, force] = useState(0);
  const baseline = useRef<string>("");

  useEffect(() => {
    if (!set) { setPresent(null); return; }
    past.current = []; future.current = [];
    const base: Snapshot = { tokens: set.tokens, meta: { name: set.name, description: set.description, tags: set.tags, mood: set.mood } };
    baseline.current = JSON.stringify(base);
    let cancelled = false;
    void store.getDraft(set.id).then((d) => {
      if (cancelled) return;
      setPresent(d && d.savedAt >= set.updatedAt ? { tokens: d.tokens, meta: d.meta } : base);
    });
    return () => { cancelled = true; };
  }, [set?.id, set?.updatedAt]); // eslint-disable-line react-hooks/exhaustive-deps

  // Autosave (debounced) so a refresh never loses work.
  useEffect(() => {
    if (!set || !present) return;
    const dirty = JSON.stringify(present) !== baseline.current;
    const t = window.setTimeout(() => {
      if (dirty) void store.saveDraft({ setId: set.id, tokens: present.tokens, meta: present.meta, savedAt: Date.now() });
      else void store.clearDraft(set.id);
    }, 400);
    return () => window.clearTimeout(t);
  }, [present, set, store]);

  const commit = useCallback((next: (s: Snapshot) => Snapshot) => {
    setPresent((cur) => {
      if (!cur) return cur;
      past.current.push(cur);
      if (past.current.length > 100) past.current.shift();
      future.current = [];
      return next(JSON.parse(JSON.stringify(cur)) as Snapshot);
    });
  }, []);

  const undo = useCallback(() => {
    setPresent((cur) => { const prev = past.current.pop(); if (!prev || !cur) return cur; future.current.push(cur); return prev; });
    force((n) => n + 1);
  }, []);
  const redo = useCallback(() => {
    setPresent((cur) => { const next = future.current.pop(); if (!next || !cur) return cur; past.current.push(cur); return next; });
    force((n) => n + 1);
  }, []);
  const discard = useCallback(async () => {
    if (!set) return;
    await store.clearDraft(set.id);
    past.current = []; future.current = [];
    setPresent(JSON.parse(baseline.current) as Snapshot);
  }, [set, store]);
  const markSaved = useCallback(() => { if (present) baseline.current = JSON.stringify(present); force((n) => n + 1); }, [present]);

  const dirty = !!present && JSON.stringify(present) !== baseline.current;
  return {
    draft: present,
    dirty,
    canUndo: past.current.length > 0,
    canRedo: future.current.length > 0,
    edit: commit,
    undo,
    redo,
    discard,
    markSaved,
  };
}
