import { Link } from "react-router-dom";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { docs, type Doc } from "@/lib/docs";
export function DocPagination({ index }: { index: number }) {
  const reduce = useReducedMotion();
  const card = (doc: Doc | undefined, previous: boolean) => doc ? <Button asChild variant="outline" className="docs-pagination h-auto min-h-28 justify-start whitespace-normal border-line bg-st-surface p-5 text-left"><Link to={`/docs/${doc.slug}`} onMouseEnter={() => void docs[index + 1]}><span className="block w-full"><span className="mb-2 flex items-center justify-between text-xs font-normal text-ink-3">{previous ? "Previous" : "Next"}{previous ? <ArrowLeft className="size-4" /> : <ArrowRight className="size-4" />}</span><span className="docs-pagination-title inline-block text-base font-medium text-ink-2">{doc.title}</span><span className="mt-1 block text-xs font-normal text-ink-3">{doc.section}<kbd className="float-right hidden lg:inline">{previous ? "←" : "→"}</kbd></span></span></Link></Button> : <div className="hidden sm:block" />;
  return <div className="mt-10"><div className="grid gap-3 sm:grid-cols-2">{card(docs[index - 1], true)}{card(docs[index + 1], false)}</div><div className="mt-4 flex justify-center gap-1 text-xs tabular-nums text-ink-3"><span className="relative inline-flex h-4 min-w-4 justify-center overflow-hidden"><AnimatePresence mode="popLayout"><motion.span key={index} initial={{ y: reduce ? 0 : 16, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: reduce ? 0 : -16, opacity: 0 }}>{index + 1}</motion.span></AnimatePresence></span><span>/ {docs.length}</span></div></div>;
}