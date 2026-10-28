import { useState } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { Check } from "lucide-react";
import { Button } from "@/components/ui/button";
function Chip({ label, selected, toggle }: { label: string; selected: boolean; toggle: () => void }) {
  const [point, setPoint] = useState("50% 50%"); const reduce = useReducedMotion();
  return <Button variant="ghost" aria-pressed={selected} className={`relative min-h-10 overflow-hidden rounded-full border border-line px-3 text-xs ${selected ? "text-st-surface" : "text-ink-2"}`} onClick={e => { const r = e.currentTarget.getBoundingClientRect(); setPoint(`${e.clientX ? e.clientX - r.left : r.width / 2}px ${e.clientY ? e.clientY - r.top : r.height / 2}px`); toggle(); }}><motion.span className="absolute inset-0 bg-ink" animate={{ clipPath: `circle(${selected ? "150%" : "0%"} at ${point})` }} transition={{ duration: reduce ? 0 : 0.36 }} /><span className="relative flex items-center gap-1">{label}{selected && <Check className="size-3" />}</span></Button>;
}
export function ChipMultiSelect({ options, values, onChange }: { options: string[]; values: string[]; onChange: (value: string[]) => void }) {
  return <div className="flex flex-wrap gap-1.5">{options.map(option => <Chip key={option} label={option} selected={values.includes(option)} toggle={() => onChange(values.includes(option) ? values.filter(v => v !== option) : [...values, option])} />)}</div>;
}