import { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { ChevronRight, Sun, Moon, ExternalLink } from "lucide-react";
import { Button } from "@/components/ui/button";
import { BlurReveal } from "@/components/ui/blur-reveal";
import { docMarkdown, type Doc } from "@/lib/docs";
import { CopyIcon } from "./DocBlocks";
export function DocsTopBar({ doc }: { doc: Doc }) {
  const [dark, setDark] = useState(document.documentElement.classList.contains("dark"));
  return <div className="mb-8 flex flex-wrap items-center justify-between gap-3"><BlurReveal className="flex min-w-0 flex-wrap items-center gap-1 text-xs text-ink-3"><span>Docs</span><ChevronRight className="size-3" /><span>{doc.section}</span><ChevronRight className="size-3" /><span className="text-ink-2">{doc.title}</span></BlurReveal><div className="flex items-center"><Button variant="ghost" size="sm" disabled title="No GitHub repository has been provided" className="hidden gap-1 text-xs text-ink-3 sm:flex"><ExternalLink className="size-3" />Edit on GitHub</Button><Button aria-label={dark ? "Use light theme" : "Use dark theme"} title="Toggle theme" variant="ghost" size="icon" className="docs-icon size-10 text-ink-3" onClick={() => { const next = !dark; setDark(next); document.documentElement.classList.toggle("dark", next); try { localStorage.setItem("promptly-docs-theme", next ? "dark" : "light"); } catch { /* Optional storage. */ } }}><AnimatePresence mode="wait" initial={false}><motion.span key={dark ? "moon" : "sun"} initial={{ scale: 0.6, rotate: -45, opacity: 0 }} animate={{ scale: 1, rotate: 0, opacity: 1 }} exit={{ scale: 0.6, rotate: 45, opacity: 0 }}>{dark ? <Moon className="size-4" /> : <Sun className="size-4" />}</motion.span></AnimatePresence></Button><CopyIcon text={docMarkdown(doc)} label="Copy page as Markdown" /></div></div>;
}