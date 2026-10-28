import { motion, useReducedMotion } from "framer-motion";
import { EASE_OUT } from "./blur-reveal";
export function AnimatedLetters({ text }: { text: string }) {
  const reduce = useReducedMotion();
  let index = 0;
  return <h1 aria-label={text} className="docs-title text-4xl font-semibold leading-tight text-ink"><span aria-hidden="true">{text.split(" ").map((word, i) => <span key={i} className="inline-block whitespace-nowrap">{[...word].map((char, j) => <motion.span key={j} className="inline-block" initial={reduce ? { opacity: 0 } : { opacity: 0, y: 14, filter: "blur(10px)" }} animate={{ opacity: 1, y: 0, filter: "blur(0px)" }} transition={{ delay: reduce ? 0 : index++ * 0.02, duration: reduce ? 0.2 : 0.5, ease: EASE_OUT }}>{char}</motion.span>)}{i < text.split(" ").length - 1 && "\u00a0"}</span>)}</span></h1>;
}