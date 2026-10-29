import { forwardRef, type ButtonHTMLAttributes, type ReactNode } from "react";
import { cn } from "@/lib/utils";
import { BlurReveal } from "@/components/ui/blur-reveal";
import { motion as motionTokens } from "@/lib/design/tokens";

type Variant = "primary" | "outline" | "ghost" | "icon";

const VARIANTS: Record<Variant, string> = {
  primary: "bg-st-accent text-st-on-accent hover:opacity-90 px-3",
  outline: "bg-st-surface text-ink shadow-st-btn hover:bg-hover px-3",
  ghost: "text-ink-2 hover:bg-hover hover:text-ink px-2",
  icon: "size-8 justify-center text-ink-2 hover:bg-hover hover:text-ink",
};

/** Token-only button recipe from design/DESIGN.md. Icon variant requires aria-label. */
export const Btn = forwardRef<HTMLButtonElement, ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant; size?: "sm" | "md"; loading?: boolean }>(
  function Btn({ variant = "outline", size = "md", loading, className, children, disabled, ...rest }, ref) {
    return (
      <button
        ref={ref}
        type="button"
        disabled={disabled || loading}
        aria-busy={loading || undefined}
        className={cn(
          "inline-flex shrink-0 items-center gap-2 rounded-control font-medium transition-colors duration-micro ease-out-expo active:scale-95",
          "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-st-focus-ring disabled:pointer-events-none disabled:opacity-50",
          size === "sm" ? "h-7 text-micro" : "h-8 text-ui",
          VARIANTS[variant],
          className,
        )}
        {...rest}
      >
        {children}
      </button>
    );
  },
);

export function Pill({ children, tone = "neutral", className }: { children: ReactNode; tone?: "neutral" | "ok" | "bad" | "accent"; className?: string }) {
  const tones = { neutral: "text-ink-2", ok: "text-green", bad: "text-red", accent: "text-accent-ink" };
  return <span className={cn("inline-flex items-center gap-1 rounded-chip bg-inset px-2 font-mono text-micro", tones[tone], className)}>{children}</span>;
}

/** Color dot. `color` is a token value from data, never a literal in source. */
export function Swatch({ color, size = "md", label }: { color: string; size?: "sm" | "md" | "lg"; label?: string }) {
  const sizes = { sm: "size-2", md: "size-3", lg: "size-6" };
  return <span role={label ? "img" : undefined} aria-label={label} aria-hidden={label ? undefined : true} className={cn("inline-block shrink-0 rounded-chip shadow-st-hairline", sizes[size])} style={{ backgroundColor: color }} />;
}

export function Section({ title, children, delay = 0, action }: { title: string; children: ReactNode; delay?: number; action?: ReactNode }) {
  return (
    <BlurReveal as="section" delay={delay} duration={motionTokens.duration.base} className="flex flex-col gap-3">
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-ui-sm font-medium text-ink">{title}</h3>
        {action}
      </div>
      {children}
    </BlurReveal>
  );
}

export function Field({ label, children, hint }: { label: string; children: ReactNode; hint?: string }) {
  return (
    <label className="flex flex-col gap-1">
      <span className="text-micro text-ink-3">{label}</span>
      {children}
      {hint && <span className="text-micro text-ink-3">{hint}</span>}
    </label>
  );
}

export const inputClass =
  "h-8 w-full rounded-control bg-field px-2 text-ui text-ink placeholder:text-ink-3 transition-shadow duration-micro hover:shadow-st-hairline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-st-focus-ring";
