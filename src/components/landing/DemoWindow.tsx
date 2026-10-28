import { memo, type ReactNode } from "react";
import { Sparkles, Lightbulb, Layers, History, Settings, Search, Bell, Plus, Download } from "lucide-react";
import { Button } from "@/components/ui/button";
import { BlurReveal } from "@/components/ui/blur-reveal";

const Sidebar = memo(function Sidebar() {
  const items = [[Sparkles, "Studio"], [Lightbulb, "Ideas"], [Layers, "AI Stacks"], [History, "History"], [Settings, "Settings"]] as const;
  return <div className="demo-sidebar hidden w-[190px] shrink-0 flex-col border-r border-line bg-inset p-4 md:flex">
    <div className="mb-9 flex items-center gap-2 text-lg font-semibold text-ink"><Sparkles className="size-5" />Promptly</div>
    <div className="space-y-2">{items.map(([Icon, label], i) => <BlurReveal key={label} delay={0.06 * i} className={`flex items-center gap-2.5 rounded-control px-3 py-2.5 text-xs ${i === 0 ? "bg-st-surface text-ink shadow-st-card" : "text-ink-2"}`}><Icon className="size-4" />{label}</BlurReveal>)}</div>
    <div className="mt-auto pt-5 text-xs text-ink-3">Personal workspace<div className="mt-3 flex items-center gap-2 text-ink-2"><span className="flex size-6 items-center justify-center rounded-full bg-hover-2 text-[10px]">JD</span>Jordan Davis</div></div>
  </div>;
});
const Header = memo(function Header() { return <>
  <div className="flex h-11 items-center justify-between border-b border-line px-4 md:px-6"><span className="flex items-center gap-2 text-xs text-ink-3"><Search className="size-3.5" />Search your workspace<span className="ml-6 hidden text-[10px] md:inline">⌘ K</span></span><div className="flex items-center gap-3"><Bell className="size-3.5 text-ink-3" /><span className="flex size-6 items-center justify-center rounded-full bg-hover-2 text-[10px] text-ink">JD</span></div></div>
  <div className="flex h-16 items-center justify-between px-4 md:px-6"><div className="text-left"><h3 className="text-lg font-semibold text-ink">Studio</h3><p className="hidden text-[11px] text-ink-3 sm:block">Your next idea, thoughtfully connected.</p></div><div className="flex gap-2"><Button tabIndex={-1} variant="outline" size="sm" className="h-7 gap-1 border-line bg-st-surface px-2 text-[10px] text-ink"><Plus className="size-3" />New chain</Button><Button tabIndex={-1} size="sm" className="h-7 gap-1 bg-ink px-2 text-[10px] text-st-surface hover:bg-ink"><Download className="size-3" />Export</Button></div></div>
  </>; });
export function DemoWindow({ children, nodes }: { children: ReactNode; nodes: number }) {
  return <div className="flex min-h-0 flex-1"><div className="relative hidden md:flex"><Sidebar /><div className="absolute bottom-20 left-4 right-4 rounded-control border border-line bg-st-surface p-3 text-left"><div className="flex justify-between text-[10px] text-ink-2"><span>Chains used</span><span>{nodes} / 20</span></div><div className="mt-2 h-1 overflow-hidden rounded-full bg-hover-2"><div className="h-full origin-left bg-ink transition-transform duration-700" style={{ transform: `scaleX(${nodes / 20})` }} /></div></div></div><div className="flex min-w-0 flex-1 flex-col bg-canvas"><Header />{children}</div></div>;
}