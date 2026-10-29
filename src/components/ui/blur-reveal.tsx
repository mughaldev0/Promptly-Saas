import { motion as motionTokens } from "@/lib/design/tokens";
import { motion, useReducedMotion, type HTMLMotionProps } from "framer-motion";
import type { ReactNode } from "react";

export const EASE_OUT = motionTokens.ease.outExpo;

type Tag = "div" | "span" | "p" | "h1" | "h2" | "h3" | "li" | "section";

/** Element enters with opacity 0→1, y 8→0, blur 8px→0. Reduced motion keeps opacity only. */
export function BlurReveal({
  as = "div",
  delay = 0,
  duration = 0.36,
  className,
  children,
  ...rest
}: { as?: Tag; delay?: number; duration?: number; className?: string; children?: ReactNode } & Omit<
  HTMLMotionProps<"div">,
  "children"
>) {
  const reduce = useReducedMotion();
  const Comp = motion[as] as typeof motion.div;
  return (
    <Comp
      initial={reduce ? { opacity: 0 } : { opacity: 0, y: 8, filter: "blur(8px)" }}
      animate={reduce ? { opacity: 1 } : { opacity: 1, y: 0, filter: "blur(0px)" }}
      transition={{ duration, delay, ease: EASE_OUT }}
      className={className}
      {...rest}
    >
      {children}
    </Comp>
  );
}

/** Word-by-word blur reveal. */
export function BlurRevealText({
  text,
  as = "span",
  className,
  delay = 0,
  stagger = 0.05,
}: {
  text: string;
  as?: Tag;
  className?: string;
  delay?: number;
  stagger?: number;
}) {
  const reduce = useReducedMotion();
  const Comp = motion[as] as typeof motion.span;
  const words = text.split(" ");
  return (
    <Comp className={className} aria-label={text}>
      {words.map((w, i) => (
        <motion.span
          key={`${w}-${i}`}
          aria-hidden
          className="inline-block whitespace-pre"
          initial={reduce ? { opacity: 0 } : { opacity: 0, y: 8, filter: "blur(8px)" }}
          animate={reduce ? { opacity: 1 } : { opacity: 1, y: 0, filter: "blur(0px)" }}
          transition={{ duration: 0.4, delay: delay + i * stagger, ease: EASE_OUT }}
        >
          {w}
          {i < words.length - 1 ? " " : ""}
        </motion.span>
      ))}
    </Comp>
  );
}
