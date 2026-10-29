import { useState } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { Check, Copy, Moon, Play, Sun } from "lucide-react";
import { tokenDoc, motion as motionTokens } from "@/lib/design/tokens";
import { colorVar, modeValue, shadowVar } from "@/lib/design/token-core.js";
import { defaultDoc } from "@/lib/design/library/builtins";
import { scopedVars } from "@/lib/design/library/apply";
import { Btn, Pill, Section } from "@/components/tokens/parts";
import { PreviewKit, useIsDark } from "@/components/tokens/PreviewStrip";

const doc = defaultDoc();

function CopyToken({ css, ts }: { css: string; ts: string }) {
  const [done, setDone] = useState<"css" | "ts" | null>(null);
  const copy = (kind: "css" | "ts") => void navigator.clipboard.writeText(kind === "css" ? css : ts).then(() => { setDone(kind); window.setTimeout(() => setDone(null), 1500); });
  return (
    <span className="flex gap-1">
      {(["css", "ts"] as const).map((k) => (
        <Btn key={k} size="sm" variant="ghost" className="h-6 px-1" aria-label={`Copy ${k === "css" ? css : ts}`} onClick={() => copy(k)}>
          {done === k ? <Check className="size-3 text-green" aria-hidden /> : <Copy className="size-3" aria-hidden />}{k.toUpperCase()}
        </Btn>
      ))}
    </span>
  );
}

function Row({ name, children, css, ts }: { name: string; children: React.ReactNode; css: string; ts: string }) {
  return (
    <li className="flex flex-wrap items-center gap-3 rounded-control bg-st-surface px-3 py-2 shadow-st-hairline">
      <span className="w-28 font-mono text-micro text-ink">{name}</span>
      <div className="flex min-w-0 flex-1 items-center gap-3">{children}</div>
      <CopyToken css={css} ts={ts} />
    </li>
  );
}

/** Dev-only live style guide: proof that every token and recipe renders from design/tokens.json. */
export default function DesignSystem() {
  const dark = useIsDark();
  const reduce = useReducedMotion();
  const [replay, setReplay] = useState(0);
  const toggle = () => document.documentElement.classList.toggle("dark");
  const sizes = Object.entries(tokenDoc.type.size);
  return (
    <div className="min-h-screen bg-page text-ink">
      <div className="mx-auto flex max-w-5xl flex-col gap-12 px-4 py-12">
        <Section title="Design system" action={
          <Btn variant="outline" onClick={toggle} aria-label={dark ? "Switch to light mode" : "Switch to dark mode"}>
            {dark ? <Sun className="size-4" aria-hidden /> : <Moon className="size-4" aria-hidden />}{dark ? "Light" : "Dark"}
          </Btn>
        }>
          <p className="max-w-prose text-body text-ink-2">Every value on this page comes from design/tokens.json through the generated CSS and TypeScript. This page passes the design check.</p>
        </Section>

        <Section title="Color (light and dark)" delay={0.04}>
          <ul className="flex flex-col gap-2">
            {Object.entries(doc.color).map(([k, t]) => (
              <Row key={k} name={k} css={`var(${colorVar(k)})`} ts={`color["${k}"]`}>
                {(["light", "dark"] as const).map((m) => (
                  <span key={m} className="flex items-center gap-2">
                    <span className="size-6 rounded-chip shadow-st-hairline" style={{ backgroundColor: String(modeValue(doc, t.value, m)) }} aria-hidden />
                    <span className="font-mono text-micro text-ink-3">{m} {String(modeValue(doc, t.value, m))}</span>
                  </span>
                ))}
                <span className="hidden truncate text-micro text-ink-3 md:inline">{t.description}</span>
              </Row>
            ))}
          </ul>
        </Section>

        <Section title="Type scale" delay={0.04}>
          <ul className="flex flex-col gap-2">
            {sizes.map(([k, t]) => (
              <Row key={k} name={k} css={`var(--st-text-${k})`} ts={`tokenDoc.type.size["${k}"]`}>
                <span className={`truncate text-ink text-${k} leading-${k} tracking-${k}`}>Prompt chains, made calm</span>
                <span className="shrink-0 font-mono text-micro text-ink-3">{t.value.size}/{t.value.lineHeight}</span>
              </Row>
            ))}
            {Object.entries(tokenDoc.type.weight).map(([k, t]) => (
              <Row key={k} name={`weight ${k}`} css={`var(--st-weight-${k})`} ts={`tokenDoc.type.weight.${k}`}>
                <span className={`text-body text-ink ${t.value === 400 ? "font-normal" : t.value === 500 ? "font-medium" : "font-semibold"}`}>Weight {t.value}</span>
              </Row>
            ))}
          </ul>
        </Section>

        <Section title="Spacing (4px scale)" delay={0.04}>
          <ul className="flex flex-col gap-2">
            {Object.entries(tokenDoc.space).map(([k, t]) => (
              <Row key={k} name={`space ${k}`} css={`var(--st-space-${k})`} ts={`space["${k}"]`}>
                <span className="h-3 bg-st-accent" style={{ width: t.value }} aria-hidden />
                <span className="font-mono text-micro text-ink-3">{t.value}px</span>
              </Row>
            ))}
          </ul>
        </Section>

        <Section title="Radius and shadow" delay={0.04}>
          <div className="grid gap-3 sm:grid-cols-2">
            {(["light", "dark"] as const).map((m) => (
              <div key={m} style={scopedVars(doc, m)} className="flex flex-col gap-3 rounded-card bg-canvas p-4">
                <span className="text-micro text-ink-3">{m}</span>
                <div className="flex flex-wrap gap-3">
                  {Object.entries(tokenDoc.radius).map(([k, t]) => (
                    <span key={k} className="flex size-16 items-end justify-start bg-st-surface p-1 font-mono text-micro text-ink-2 shadow-st-card" style={{ borderRadius: `var(--st-radius-${k})` }} title={`${t.value}px`}>{k}</span>
                  ))}
                </div>
                <div className="flex flex-wrap gap-3">
                  {Object.keys(tokenDoc.shadow).map((k) => (
                    <span key={k} className="flex h-12 w-24 items-center justify-center rounded-card bg-st-surface font-mono text-micro text-ink-2" style={{ boxShadow: `var(${shadowVar(k)})` }}>{k}</span>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </Section>

        <Section title="Motion" delay={0.04} action={<Btn size="sm" onClick={() => setReplay((r) => r + 1)}><Play className="size-4" aria-hidden />Replay</Btn>}>
          <ul className="flex flex-col gap-2">
            {Object.entries(motionTokens.duration).map(([k, v]) => (
              <Row key={k} name={`duration ${k}`} css={`var(--st-dur-${k})`} ts={`motion.duration.${k}`}>
                <div className="relative h-3 flex-1">
                  <motion.span key={`${k}-${replay}`} className="absolute left-0 top-0 size-3 rounded-chip bg-st-accent" aria-hidden
                    initial={{ x: 0 }} animate={{ x: reduce ? 0 : 200 }} transition={{ duration: v, ease: motionTokens.ease.outExpo }} />
                </div>
              </Row>
            ))}
            {Object.entries(motionTokens.ease).map(([k, v]) => (
              <Row key={k} name={`ease ${k}`} css={motionTokens.easeCss[k as keyof typeof motionTokens.easeCss]} ts={`motion.ease.${k}`}>
                <div className="relative h-3 flex-1">
                  <motion.span key={`${k}-${replay}`} className="absolute left-0 top-0 size-3 rounded-chip bg-green" aria-hidden
                    initial={{ x: 0 }} animate={{ x: reduce ? 0 : 200 }} transition={{ duration: motionTokens.duration.panel, ease: v as unknown as [number, number, number, number] }} />
                </div>
              </Row>
            ))}
            {Object.entries(motionTokens.spring).map(([k, v]) => (
              <Row key={k} name={`spring ${k}`} css={`${v.stiffness} / ${v.damping}`} ts={`motion.spring.${k}`}>
                <div className="relative h-3 flex-1">
                  <motion.span key={`${k}-${replay}`} className="absolute left-0 top-0 size-3 rounded-chip bg-orange" aria-hidden
                    initial={{ x: 0 }} animate={{ x: reduce ? 0 : 200 }} transition={v} />
                </div>
              </Row>
            ))}
          </ul>
        </Section>

        <Section title="Component recipes (all states)" delay={0.04}>
          <div className="grid gap-3 lg:grid-cols-2">
            <div className="flex flex-col gap-2"><Pill>light</Pill><PreviewKit doc={doc} mode="light" /></div>
            <div className="flex flex-col gap-2"><Pill>dark</Pill><PreviewKit doc={doc} mode="dark" /></div>
          </div>
          <p className="text-micro text-ink-3">Shows primary, outline, ghost, icon, loading and disabled buttons, input, chips, error text, card, popover, sliding tabs, accordion and the voice bubble. Focus any control with Tab to see the focus ring.</p>
        </Section>
      </div>
    </div>
  );
}
