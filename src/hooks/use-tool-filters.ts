import { useEffect, useMemo, useState } from "react";
import { filterTools, readToolFilters, type ToolFilters } from "@/lib/tools";
export function useToolFilters() {
  const [filters, setFilters] = useState(() =>
    readToolFilters(window.location.search),
  );
  const [query, setQuery] = useState(filters.q);
  useEffect(() => {
    const t = setTimeout(() => setQuery(filters.q), 180);
    return () => clearTimeout(t);
  }, [filters.q]);
  useEffect(() => {
    const p = new URLSearchParams();
    Object.entries(filters).forEach(([k, v]) => {
      if (k === "best") {
        if ((v as string[]).length) p.set(k, (v as string[]).join(","));
      } else if (k === "open") {
        if (v) p.set(k, "1");
      } else if (v && v !== "All" && v !== "Any" && v !== "Featured")
        p.set(k, String(v));
    });
    history.replaceState(
      null,
      "",
      window.location.pathname + (p.size ? "?" + p : ""),
    );
  }, [filters]);
  useEffect(() => {
    const pop = () => setFilters(readToolFilters(window.location.search));
    window.addEventListener("popstate", pop);
    return () => window.removeEventListener("popstate", pop);
  }, []);
  const list = useMemo(
    () => filterTools({ ...filters, q: query }),
    [filters, query],
  );
  const update = (change: Partial<ToolFilters>) =>
    setFilters((f) => ({ ...f, ...change }));
  return { filters, update, list, pending: query !== filters.q };
}
