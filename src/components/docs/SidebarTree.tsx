import { useState } from "react";
import { Link } from "react-router-dom";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { ChevronRight, Folder, FolderOpen, Download } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { NavItem } from "@/lib/docs";

function Highlight({ text, query }: { text: string; query: string }) {
  const at = text.toLowerCase().indexOf(query.toLowerCase());
  return !query || at < 0 ? <>{text}</> : <>{text.slice(0, at)}<mark className="bg-hover-2 text-accent-ink">{text.slice(at, at + query.length)}</mark>{text.slice(at + query.length)}</>;
}
export function SidebarTree({ items, slug, query, expanded, toggle, onNavigate }: { items: NavItem[]; slug: string; query: string; expanded: Record<string, boolean>; toggle: (key: string) => void; onNavigate: () => void }) {
  const [hover, setHover] = useState<string | null>(null);
  const reduce = useReducedMotion();
  return <div className="docs-tree ml-2 border-l border-line pl-3" onMouseLeave={() => setHover(null)}><AnimatePresence initial={false}>{items.map((item, i) => {
    const children = item.children?.filter(child => child.title.toLowerCase().includes(query.toLowerCase()));
    if (query && !item.title.toLowerCase().includes(query.toLowerCase()) && !children?.length) return null;
    const active = item.slug === slug;
    const key = item.slug ?? item.title;
    const open = query ? true : expanded[item.title] ?? item.children?.some(child => child.slug === slug) ?? false;
    const Icon = item.children ? open ? FolderOpen : Folder : item.icon === "download" ? Download : null;
    const row = <><span className="docs-tree-tick absolute -left-3 top-1/2 w-3 border-t border-line" />{active && <motion.span layoutId="docs-active-rail" transition={{ type: "spring", stiffness: 500, damping: 38, duration: reduce ? 0 : undefined }} className="absolute -left-[13px] inset-y-1 w-0.5 rounded-full bg-orange" />}{hover === key && <motion.span layoutId="docs-hover-pill" className="absolute inset-0 rounded-control bg-hover" transition={{ type: "spring", stiffness: 460, damping: 36 }} />}{Icon && <Icon className="docs-nav-icon relative size-4 shrink-0" strokeWidth={1.75} />}<span className="relative min-w-0 flex-1"><Highlight text={item.title} query={query} /></span>{item.badge && <span className="relative rounded-full bg-accent-ink/10 px-1.5 py-0.5 text-[9px] font-semibold text-accent-ink">{item.badge}</span>}{item.children && <motion.span className="relative" animate={{ rotate: open ? 90 : 0 }} transition={{ type: "spring", stiffness: 460, damping: 36 }}><ChevronRight className="size-3" /></motion.span>}</>;
    return <motion.div layout key={key} initial={reduce ? { opacity: 0 } : { opacity: 0, filter: "blur(6px)" }} animate={{ opacity: 1, filter: "blur(0px)" }} exit={{ opacity: 0 }} transition={{ delay: reduce ? 0 : i * 0.035 }}>
      {item.children ? <Button variant="ghost" className="docs-nav-row relative flex h-auto min-h-10 w-full justify-start gap-2 whitespace-normal px-3 py-2 text-left text-[15px] font-normal text-ink-2" onMouseEnter={() => setHover(key)} onClick={() => toggle(item.title)} aria-expanded={open}>{row}</Button> : <Button asChild variant="ghost" className={`docs-nav-row relative flex h-auto min-h-10 w-full justify-start gap-2 whitespace-normal px-3 py-2 text-left text-[15px] ${active ? "font-semibold text-ink" : "font-normal text-ink-2"}`}><Link data-doc-slug={item.slug} aria-current={active ? "page" : undefined} to={`/docs/${item.slug}`} onMouseEnter={() => setHover(key)} onClick={onNavigate}>{row}</Link></Button>}
      {item.children && <div className={`grid transition-[grid-template-rows] duration-300 ${open ? "grid-rows-[1fr]" : "grid-rows-[0fr]"}`}><div className="overflow-hidden">{open && <SidebarTree items={query && !item.title.toLowerCase().includes(query.toLowerCase()) ? children ?? [] : item.children} slug={slug} query={query} expanded={expanded} toggle={toggle} onNavigate={onNavigate} />}</div></div>}
    </motion.div>;
  })}</AnimatePresence></div>;
}