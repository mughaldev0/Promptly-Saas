import { Link, useSearchParams } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import { Pill } from "@/components/tokens/parts";
import { TokenLibrary } from "@/components/tokens/TokenLibrary";
import { BlurReveal } from "@/components/ui/blur-reveal";
import { motion as motionTokens } from "@/lib/design/tokens";

/** Full-page Token Library: same component as the Studio Tokens tab, wider layout. */
export default function TokensPage() {
  const [params] = useSearchParams();
  const studio = params.get("view") === "studio";
  return (
    <div className="flex h-screen flex-col bg-page p-3 text-ink">
      <BlurReveal duration={motionTokens.duration.base} className="mx-auto flex w-full max-w-6xl items-center gap-3 px-1 pb-3">
        <Link to="/studio" aria-label="Back to Studio" className="flex size-8 items-center justify-center rounded-control text-ink-2 transition-colors duration-micro hover:bg-hover hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-st-focus-ring">
          <ArrowLeft className="size-4" aria-hidden />
        </Link>
        <h1 className="text-h3 font-semibold text-ink">Token Library</h1>
        <span className="hidden text-ui-sm text-ink-3 md:inline">Edit, import, compare and apply design token sets. Stored in this browser.</span>
        <a href="/tokens?view=studio" className="ml-auto inline-flex items-center gap-1 rounded-control px-2 py-1 text-ui-sm text-ink-2 transition-colors duration-micro hover:bg-hover hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-st-focus-ring">
          Studio <Pill tone="accent">Soon</Pill>
        </a>
      </BlurReveal>
      <BlurReveal delay={0.05} duration={motionTokens.duration.base} className="mx-auto min-h-0 w-full max-w-6xl flex-1 overflow-hidden rounded-window bg-st-surface shadow-st-card">
        <TokenLibrary wide key={studio ? "studio" : "library"} initialView={studio ? "studio" : "library"} />
      </BlurReveal>
    </div>
  );
}
