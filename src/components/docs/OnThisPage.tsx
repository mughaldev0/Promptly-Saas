import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { headingId, type Doc } from "@/lib/docs";
export function OnThisPage({ doc }: { doc: Doc }) {
  const headings = doc.blocks.filter(b => b.type === "h2").map(b => "text" in b ? b.text : "");
  const [active, setActive] = useState(headings[0]);
  useEffect(() => { setActive(headings[0]); const observer = new IntersectionObserver(entries => { const entry = entries.find(e => e.isIntersecting); if (entry) setActive(entry.target.textContent?.replace(/#$/, "") ?? ""); }, { root: document.querySelector(".docs-reader"), rootMargin: "0px 0px -60% 0px" }); const timer = setTimeout(() => headings.forEach(text => { const el = document.getElementById(headingId(text)); if (el) observer.observe(el); }), 700); return () => { clearTimeout(timer); observer.disconnect(); }; }, [doc.slug]);
  return <aside className="hidden w-40 shrink-0 pt-8 xl:block"><p className="mb-4 text-xs font-semibold text-ink-2">On this page</p>{headings.map(text => <a key={text} href={`#${headingId(text)}`} className="relative mb-3 block border-l border-line pl-3 text-xs leading-5 text-ink-3 hover:text-ink">{active === text && <motion.span layoutId="docs-heading-rail" className="absolute -left-px inset-y-0 w-0.5 bg-orange" />}{text}</a>)}</aside>;
}