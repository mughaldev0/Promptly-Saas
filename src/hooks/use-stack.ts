import { useEffect, useState } from "react";
import {
  addStackEntries,
  toolById,
  toggleComparison,
  type StackEntry,
} from "@/lib/tools";
function read<T>(key: string, fallback: T): T {
  try {
    return JSON.parse(localStorage.getItem(key) ?? "null") ?? fallback;
  } catch {
    return fallback;
  }
}
function write(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* unavailable storage */
  }
}
export function useStack() {
  const [entries, setEntries] = useState<StackEntry[]>(() => {
    const raw = read<unknown>("promptly-stack", []);
    return Array.isArray(raw)
      ? raw.filter(
          (e): e is StackEntry =>
            typeof e?.id === "string" &&
            !!toolById(e.id) &&
            typeof e.role === "string",
        )
      : [];
  });
  const [compare, setCompare] = useState<string[]>(() => {
    const v = read<unknown>("promptly-compare", []);
    return Array.isArray(v)
      ? [
          ...new Set(
            v.filter(
              (id): id is string => typeof id === "string" && !!toolById(id),
            ),
          ),
        ].slice(0, 3)
      : [];
  });
  const [saved, setSaved] = useState<string[]>(() => {
    const v = read<unknown>("promptly-tools-saved", []);
    return Array.isArray(v)
      ? v.filter((id): id is string => typeof id === "string" && !!toolById(id))
      : [];
  });
  useEffect(() => write("promptly-stack", entries), [entries]);
  useEffect(() => write("promptly-compare", compare), [compare]);
  useEffect(() => write("promptly-tools-saved", saved), [saved]);
  return {
    entries,
    setEntries,
    compare,
    saved,
    add: (ids: string[]) => setEntries((e) => addStackEntries(e, ids)),
    toggle: (id: string) =>
      setEntries((e) =>
        e.some((x) => x.id === id)
          ? e.filter((x) => x.id !== id)
          : addStackEntries(e, [id]),
      ),
    toggleCompare: (id: string) => setCompare((c) => toggleComparison(c, id)),
    toggleSaved: (id: string) =>
      setSaved((s) =>
        s.includes(id) ? s.filter((x) => x !== id) : [...s, id],
      ),
    clear: () => {
      setEntries([]);
      setCompare([]);
    },
  };
}
export type StackState = ReturnType<typeof useStack>;
