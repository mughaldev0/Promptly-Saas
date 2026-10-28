import type { ReactNode } from "react";
import { BlurReveal } from "@/components/ui/blur-reveal";
import { cn } from "@/lib/utils";
export function PageShell({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cn("page-shell mx-auto w-full max-w-[1200px] px-4 sm:px-6", className)}>{children}</div>;
}
export function PageHeading({ title, subtitle, eyebrow, centered = false }: { title: string; subtitle?: string; eyebrow: string; centered?: boolean }) {
  return <div className={centered ? "text-center" : ""}><BlurReveal className="mb-3 text-xs font-semibold uppercase text-muted-foreground">{eyebrow}</BlurReveal><BlurReveal delay={0.06}><h1 className="text-3xl font-bold md:text-4xl">{title}</h1></BlurReveal>{subtitle && <BlurReveal delay={0.12} className="mt-4 text-lg text-muted-foreground">{subtitle}</BlurReveal>}</div>;
}