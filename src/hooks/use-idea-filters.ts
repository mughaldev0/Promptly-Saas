import { useEffect, useMemo, useState } from "react";
import { DEFAULT_FILTERS, filterIdeas, readFilters, type IdeaFilters } from "@/lib/ideas";
export function useIdeaFilters() {
  const [filters, setFilters] = useState(() => readFilters(location.search));
  const [query, setQuery] = useState(filters.q);
  const [saved, setSaved] = useState<string[]>(() => { try { const value = JSON.parse(localStorage.getItem("promptly-saved-ideas") ?? "[]"); return Array.isArray(value) ? value.filter(v => typeof v === "string") : []; } catch { return []; } });
  useEffect(() => { const t = setTimeout(() => setFilters(old => ({ ...old, q: query })), 120); return () => clearTimeout(t); }, [query]);
  useEffect(() => { const p = new URLSearchParams(); if (filters.q) p.set("q", filters.q); if (filters.cat !== "All") p.set("cat", filters.cat); if (filters.len !== "Any") p.set("len", filters.len); if (filters.builders.length) p.set("builder", filters.builders.join(",")); if (filters.level !== "Any") p.set("level", filters.level); if (filters.savedOnly) p.set("saved", "1"); if (filters.sort !== "Featured") p.set("sort", filters.sort); history.replaceState(history.state, "", `${location.pathname}${p.size ? `?${p}` : ""}`); }, [filters]);
  useEffect(() => { const back = () => { const next = readFilters(location.search); setFilters(next); setQuery(next.q); }; window.addEventListener("popstate", back); return () => window.removeEventListener("popstate", back); }, []);
  const update = (value: Partial<IdeaFilters>) => setFilters(old => ({ ...old, ...value }));
  const toggleSaved = (id: string) => setSaved(old => { const next = old.includes(id) ? old.filter(v => v !== id) : [...old, id]; try { localStorage.setItem("promptly-saved-ideas", JSON.stringify(next)); } catch { /* Optional persistence. */ } return next; });
  const clear = () => { setQuery(""); setFilters({ ...DEFAULT_FILTERS }); };
  const results = useMemo(() => filterIdeas(filters, saved), [filters, saved]);
  return { filters, query, setQuery, update, saved, toggleSaved, clear, results, pending: query !== filters.q };
}