import { useEffect, useRef, useState } from "react";
import { motion } from "framer-motion";
import { ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { BlurReveal } from "@/components/ui/blur-reveal";
import { docsNav } from "@/lib/docs";
import { SidebarSearch } from "./SidebarSearch";
import { SidebarTree } from "./SidebarTree";
export function DocsSidebar({ slug, onNavigate }: { slug: string; onNavigate: () => void }) {
  const [query, setQuery] = useState("");
  const [expanded, setExpanded] = useState<Record<string, boolean>>(() => { try { return JSON.parse(localStorage.getItem("promptly-docs-sections") ?? "null") ?? Object.fromEntries(docsNav.map(s => [s.title, !s.collapsed])); } catch { return Object.fromEntries(docsNav.map(s => [s.title, !s.collapsed])); } });
  const input = useRef<HTMLInputElement>(null), root = useRef<HTMLDivElement>(null);
  useEffect(() => { const key = (e: KeyboardEvent) => { if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k" && root.current?.offsetParent !== null) { e.preventDefault(); input.current?.focus(); } }; window.addEventListener("keydown", key); return () => window.removeEventListener("keydown", key); }, []);
  useEffect(() => { try { localStorage.setItem("promptly-docs-sections", JSON.stringify(expanded)); } catch { /* Storage is optional. */ } }, [expanded]);
  useEffect(() => { const section = docsNav.find(s => s.items.some(i => i.slug === slug || i.children?.some(c => c.slug === slug))); if (section) setExpanded(old => ({ ...old, [section.title]: true, ...(section.items.some(i => i.children?.some(c => c.slug === slug)) ? { Integrations: true } : {}) })); const timer = setTimeout(() => root.current?.querySelector(`[data-doc-slug="${slug}"]`)?.scrollIntoView({ behavior: "smooth", block: "nearest" }), 350); return () => clearTimeout(timer); }, [slug]);
  const toggle = (key: string) => setExpanded(old => ({ ...old, [key]: !old[key] }));
  const found = docsNav.some(s => s.items.some(i => i.title.toLowerCase().includes(query.toLowerCase()) || i.children?.some(c => c.title.toLowerCase().includes(query.toLowerCase()))));
  return <div ref={root} className="docs-sidebar h-full overflow-y-auto rounded-control border border-line bg-st-surface p-3"><SidebarSearch value={query} onChange={setQuery} inputRef={input} />{docsNav.map(section => {
    const open = query ? true : expanded[section.title];
    return <div key={section.title} className="mb-5"><Button variant="ghost" className="mb-1 flex h-10 w-full justify-between px-2 text-[11.5px] font-semibold uppercase text-ink-2" onClick={() => toggle(section.title)} aria-expanded={Boolean(open)}>{section.title}<motion.span animate={{ rotate: open ? 90 : 0 }} transition={{ type: "spring", stiffness: 460, damping: 36 }}><ChevronRight className="size-3.5" /></motion.span></Button><div className={`grid transition-[grid-template-rows] duration-300 ${open ? "grid-rows-[1fr]" : "grid-rows-[0fr]"}`}><div className="overflow-hidden">{open && <SidebarTree items={section.items} slug={slug} query={query} expanded={expanded} toggle={toggle} onNavigate={onNavigate} />}</div></div></div>;
  })}{!found && <BlurReveal className="px-3 py-6 text-sm text-ink-3">No matching pages.</BlurReveal>}</div>;
}