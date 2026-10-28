import { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { ThumbsUp, ThumbsDown } from "lucide-react";
import { Button } from "@/components/ui/button";
import { AnimatedLetters } from "@/components/ui/animated-letters";
import { BlurReveal, BlurRevealText } from "@/components/ui/blur-reveal";
import type { Doc } from "@/lib/docs";
import { DocBlocks } from "./DocBlocks";
import { DocPagination } from "./DocPagination";
import { DocsTopBar } from "./DocsTopBar";
export function DocPage({ doc, index }: { doc: Doc; index: number }) {
  const [feedback, setFeedback] = useState<string | null>(null);
  return <article className="min-w-0 w-full max-w-[720px] pb-16"><DocsTopBar doc={doc} /><AnimatedLetters text={doc.title} /><p className="mb-10 mt-4 text-lg leading-7 text-ink-3"><BlurRevealText text={doc.description} delay={0.15} stagger={0.025} /></p><DocBlocks blocks={doc.blocks} /><div className="mt-10 flex flex-wrap items-center gap-2 border-t border-line pt-6"><span className="mr-3 text-sm text-ink-2">Was this helpful?</span>{["yes", "no"].map(value => <Button key={value} aria-label={value === "yes" ? "Helpful" : "Not helpful"} aria-pressed={feedback === value} variant="ghost" size="icon" className={`docs-icon size-10 ${feedback === value ? "bg-hover-2 text-accent-ink" : "text-ink-3"}`} onClick={() => setFeedback(value)}><motion.span animate={{ scale: feedback === value ? [1, 1.2, 1] : 1 }}>{value === "yes" ? <ThumbsUp className="size-4" /> : <ThumbsDown className="size-4" />}</motion.span></Button>)}<AnimatePresence>{feedback && <BlurReveal className="w-full pt-2 text-xs text-ink-3">Thanks for your feedback.</BlurReveal>}</AnimatePresence></div><DocPagination index={index} /></article>;
}