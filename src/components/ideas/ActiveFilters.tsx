import { AnimatePresence, motion } from "framer-motion";
import { X } from "lucide-react";
import { Button } from "@/components/ui/button";
export type FilterChip = { label: string; remove: () => void };
export function ActiveFilters({ chips, clear }: { chips: FilterChip[]; clear: () => void }) {
  return <div className="flex flex-wrap items-center gap-2"><AnimatePresence>{chips.map(chip => <motion.div layout key={chip.label} initial={{ opacity: 0, scale: 0.9, filter: "blur(4px)" }} animate={{ opacity: 1, scale: 1, filter: "blur(0px)" }} exit={{ opacity: 0, scale: 0.9 }}><Button variant="ghost" onClick={chip.remove} className="h-8 gap-2 rounded-full bg-ink px-3 text-xs text-st-surface hover:bg-ink" aria-label={`Remove ${chip.label} filter`}>{chip.label}<X className="size-3" /></Button></motion.div>)}</AnimatePresence>{chips.length >= 2 && <Button variant="ghost" onClick={clear} className="h-8 text-xs text-ink-3">Clear all</Button>}</div>;
}