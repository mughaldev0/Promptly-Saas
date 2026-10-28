import { useEffect, useState } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { BlurReveal, BlurRevealText } from "@/components/ui/blur-reveal";
import { cn } from "@/lib/utils";

export type SocialProofPillProps = {
  avatars: { src: string; alt: string; fallback: string }[];
  prefix?: string;
  highlight: string;
  suffix?: string;
  className?: string;
};

function CountHighlight({ value, reduce }: { value: string; reduce: boolean }) {
  const match = value.match(/^(\d+(?:\.\d+)?)(.*)$/);
  const target = match ? Number(match[1]) : 0;
  const suffix = match?.[2] ?? "";
  const [count, setCount] = useState(0);
  useEffect(() => {
    if (reduce || !target) return;
    let frame = 0;
    const start = performance.now() + 1_430;
    const tick = (now: number) => {
      const progress = Math.max(0, Math.min(1, (now - start) / 900));
      setCount(Math.round(target * (1 - Math.pow(1 - progress, 3))));
      if (progress < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [target, reduce]);
  return (
    <span className="social-proof-highlight relative inline-grid font-semibold tabular-nums">
      <span className="invisible col-start-1 row-start-1">{value}</span>
      <span className="col-start-1 row-start-1 text-center">{reduce || !match ? value : `${count}${suffix}`}</span>
    </span>
  );
}

function Portrait({ avatar }: { avatar: SocialProofPillProps["avatars"][number] }) {
  const [failed, setFailed] = useState(false);
  return failed ? (
    <span className="social-proof-fallback flex h-full w-full items-center justify-center text-xs font-semibold">{avatar.fallback}</span>
  ) : (
    <img src={avatar.src} alt={avatar.alt} width={36} height={36} loading="lazy" decoding="async"
      className="h-full w-full object-cover" onError={() => setFailed(true)} />
  );
}

export function SocialProofPill({ avatars, prefix = "Trusted by", highlight, suffix = "developers and vibe coders.", className }: SocialProofPillProps) {
  const reduce = Boolean(useReducedMotion());
  const [visible, setVisible] = useState(true);
  useEffect(() => {
    const update = () => setVisible(!document.hidden);
    update();
    document.addEventListener("visibilitychange", update);
    return () => document.removeEventListener("visibilitychange", update);
  }, []);
  return (
    <BlurReveal delay={reduce ? 0 : 0.6} duration={reduce ? 0.2 : 0.5}
      role="group" aria-label={`${prefix} ${highlight} ${suffix}`}
      className={cn("social-proof-pill inline-flex max-w-full items-center gap-3.5 rounded-full border py-1.5 pl-2.5 pr-5 sm:py-2", !visible && "social-proof-paused", className)}>
      <div aria-hidden="true" className="social-proof-avatars flex shrink-0">
        {avatars.slice(0, 5).map((avatar, index) => (
          <div key={avatar.src} className="social-proof-avatar relative h-8 w-8 shrink-0 sm:h-9 sm:w-9">
            <motion.div className="h-full w-full" initial={reduce ? { opacity: 0 } : { scale: 0.6, opacity: 0, filter: "blur(6px)", x: -8 }}
              animate={reduce ? { opacity: 1 } : { scale: 1, opacity: 1, filter: "blur(0px)", x: 0 }}
              transition={reduce ? { duration: 0.2 } : { type: "spring", stiffness: 460, damping: 36, delay: 1.1 + index * 0.07 }}>
              <div className="social-proof-portrait h-full w-full overflow-hidden rounded-full border-2"><Portrait avatar={avatar} /></div>
            </motion.div>
          </div>
        ))}
      </div>
      <span aria-hidden="true" className="social-proof-text text-center text-sm leading-5 sm:whitespace-nowrap sm:text-[15px]">
        <BlurRevealText text={prefix} delay={reduce ? 0 : 1.43} stagger={0.05} />{" "}
        <BlurReveal as="span" className="inline-block" delay={reduce ? 0 : 1.53} duration={reduce ? 0.2 : 0.4}>
          <CountHighlight value={highlight} reduce={reduce} />
        </BlurReveal>{" "}
        <BlurRevealText text={suffix} delay={reduce ? 0 : 1.58} stagger={0.05} />
      </span>
    </BlurReveal>
  );
}