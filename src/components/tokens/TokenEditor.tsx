import { cn } from "@/lib/utils";
import { useMemo, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { Link2, Link2Off, Play } from "lucide-react";
import type { Category, TokenDoc, ModeValue } from "@/lib/design/library/types";
import { colorOf, contrastReport, validateSet } from "@/lib/design/library/validate";
import { slopWarnings } from "@/lib/design/library/slop";
import { hexToOklchString, invertForMode, isValidHex, normalizeColor } from "@/lib/design/library/color";
import { motion as motionTokens } from "@/lib/design/tokens";
import { Btn, Field, Pill, Swatch, inputClass } from "./parts";

export const CATEGORIES: { id: Category; label: string; hint: string }[] = [
  { id: "color", label: "Color", hint: "Backgrounds, text, lines and the accent, each in light and dark." },
  { id: "gradient", label: "Gradient", hint: "Gradient tokens whose stops reference color tokens, in light and dark." },
  { id: "type", label: "Type", hint: "Font families, text sizes and weights used for every heading and label." },
  { id: "radius", label: "Radius", hint: "How rounded chips, buttons, cards and panels are." },
  { id: "shadow", label: "Shadow", hint: "Depth for cards, popovers and buttons." },
  { id: "space", label: "Space", hint: "The 4px spacing scale behind padding and gaps." },
  { id: "motion", label: "Motion", hint: "Durations, easing curves and springs for every animation." },
  { id: "z", label: "Z-index", hint: "Stacking order for menus, popovers and dialogs." },
  { id: "meta", label: "Meta", hint: "Name, description and tags that help you and the agent find this set." },
];

export interface Meta { name: string; description: string; tags: string[]; mood?: string[] }
type Edit = (fn: (d: { tokens: TokenDoc; meta: Meta }) => { tokens: TokenDoc; meta: Meta }) => void;

const mv = (doc: TokenDoc, name: string): ModeValue => ({ light: colorOf(doc, name, "light"), dark: colorOf(doc, name, "dark") });

function ColorInput({ value, onChange, label }: { value: string; onChange: (v: string) => void; label: string }) {
  const [text, setText] = useState(value);
  const [ok, setOk] = useState(true);
  const lastValue = useRef(value);
  if (lastValue.current !== value) { lastValue.current = value; if (text !== value) setText(value); }
  const commit = (raw: string) => {
    const hex = normalizeColor(raw);
    setOk(!!hex);
    if (hex) onChange(hex);
  };
  return (
    <div className="flex min-w-0 items-center gap-1">
      <input type="color" aria-label={`${label} picker`} value={value.slice(0, 7)} onChange={(e) => onChange(e.target.value + (value.length === 9 ? value.slice(7) : ""))}
        className="size-7 shrink-0 cursor-pointer rounded-chip bg-transparent" />
      <input aria-label={`${label} hex`} aria-invalid={!ok} value={text} onChange={(e) => setText(e.target.value)} onBlur={(e) => commit(e.target.value)}
        onKeyDown={(e) => e.key === "Enter" && commit((e.target as HTMLInputElement).value)}
        className={cn(inputClass, "h-7 w-24 font-mono text-micro", !ok && "ring-2 ring-st-danger")} />
      <input aria-label={`${label} oklch`} defaultValue={hexToOklchString(value)} key={value} onBlur={(e) => commit(e.target.value)}
        className={cn(inputClass, "hidden h-7 w-40 font-mono text-micro sm:block")} />
    </div>
  );
}

function ColorPanel({ doc, edit }: { doc: TokenDoc; edit: Edit }) {
  const [linked, setLinked] = useState<Record<string, boolean>>({});
  const report = contrastReport(doc);
  const setColor = (name: string, mode: "light" | "dark", v: string) => edit((d) => {
    const cur = mv(d.tokens, name);
    cur[mode] = v;
    if (mode === "light" && linked[name]) cur.dark = invertForMode(v);
    d.tokens.color[name] = { ...d.tokens.color[name], value: cur };
    return d;
  });
  const generate = (from: "light" | "dark") => edit((d) => {
    for (const name of Object.keys(d.tokens.color)) {
      const cur = mv(d.tokens, name);
      if (from === "light") cur.dark = invertForMode(cur.light); else cur.light = invertForMode(cur.dark);
      d.tokens.color[name] = { ...d.tokens.color[name], value: cur };
    }
    return d;
  });
  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap gap-1" aria-live="polite">
        {report.map((r) => {
          const fix = r.pass ? undefined : validateSet(doc).fixes.find((f) => f.id === `contrast-${r.pair}-${r.mode}`);
          return (
            <span key={`${r.pair}-${r.mode}`} className="inline-flex items-center gap-1">
              <Pill tone={r.pass ? "ok" : "bad"}>{r.pair} {r.mode} {r.ratio}:1</Pill>
              {fix && <Btn size="sm" variant="ghost" title={fix.label} onClick={() => edit((d) => ({ ...d, tokens: fix.apply(d.tokens) }))}>Fix</Btn>}
            </span>
          );
        })}
      </div>
      <div className="flex flex-wrap gap-2">
        <Btn size="sm" onClick={() => generate("light")}>Generate dark from light</Btn>
        <Btn size="sm" onClick={() => generate("dark")}>Generate light from dark</Btn>
      </div>
      <ul className="flex flex-col gap-2">
        {Object.keys(doc.color).map((name) => {
          const v = mv(doc, name);
          const alias = typeof doc.color[name].value === "string";
          return (
            <li key={name} className="flex flex-col gap-2 rounded-control bg-inset p-2">
              <div className="flex items-center gap-2">
                <Swatch color={v.light} /><Swatch color={v.dark} />
                <span className="font-mono text-micro text-ink">{name}</span>
                {alias && <Pill>alias {String(doc.color[name].value)}</Pill>}
                <Btn size="sm" variant="icon" className="ml-auto size-7" aria-pressed={!!linked[name]}
                  aria-label={linked[name] ? `Unlink dark ${name} from light` : `Link dark ${name} to light`}
                  onClick={() => setLinked((l) => ({ ...l, [name]: !l[name] }))}>
                  {linked[name] ? <Link2 className="size-4" aria-hidden /> : <Link2Off className="size-4" aria-hidden />}
                </Btn>
              </div>
              <div className="flex flex-wrap gap-2">
                <ColorInput label={`${name} light`} value={v.light} onChange={(x) => setColor(name, "light", x)} />
                <ColorInput label={`${name} dark`} value={v.dark} onChange={(x) => !linked[name] && setColor(name, "dark", x)} />
              </div>
              {(!isValidHex(v.light) || !isValidHex(v.dark)) && <span className="text-micro text-red">Invalid color value</span>}
            </li>
          );
        })}
      </ul>
    </div>
  );
}

function Num({ label, value, onChange, min, max, step = 1 }: { label: string; value: number; onChange: (n: number) => void; min: number; max: number; step?: number }) {
  return (
    <label className="flex min-w-0 items-center gap-2">
      <span className="w-24 shrink-0 truncate text-micro text-ink-3">{label}</span>
      <input type="range" min={min} max={max} step={step} value={value} aria-label={`${label} slider`} onChange={(e) => onChange(Number(e.target.value))} className="min-w-0 flex-1 accent-st-accent" />
      <input type="number" min={min} max={max} step={step} value={value} aria-label={label} onChange={(e) => onChange(Number(e.target.value))} className={cn(inputClass, "h-7 w-20 font-mono text-micro")} />
    </label>
  );
}

function TypePanel({ doc, edit }: { doc: TokenDoc; edit: Edit }) {
  return (
    <div className="flex flex-col gap-4">
      <div className="grid gap-2 sm:grid-cols-2">
        {Object.entries(doc.type.family).map(([k, t]) => (
          <Field key={k} label={`Family: ${k}`}>
            <input value={t.value} className={inputClass} onChange={(e) => edit((d) => { d.tokens.type.family[k].value = e.target.value; return d; })} />
          </Field>
        ))}
      </div>
      <ul className="flex flex-col gap-3">
        {Object.entries(doc.type.size).map(([k, t]) => (
          <li key={k} className="flex flex-col gap-1 rounded-control bg-inset p-2">
            <span className="truncate text-ink" style={{ fontSize: t.value.size, lineHeight: `${t.value.lineHeight}px`, letterSpacing: t.value.tracking }}>
              {k} specimen text
            </span>
            <Num label="size" value={t.value.size} min={10} max={72} step={0.5} onChange={(n) => edit((d) => { d.tokens.type.size[k].value.size = n; return d; })} />
            <Num label="line height" value={t.value.lineHeight} min={12} max={80} onChange={(n) => edit((d) => { d.tokens.type.size[k].value.lineHeight = n; return d; })} />
            <Num label="tracking" value={t.value.tracking} min={-2} max={2} step={0.1} onChange={(n) => edit((d) => { d.tokens.type.size[k].value.tracking = n; return d; })} />
          </li>
        ))}
      </ul>
      <div className="flex flex-wrap gap-2">
        {Object.entries(doc.type.weight).map(([k, t]) => (
          <Field key={k} label={`Weight: ${k}`}>
            <select value={t.value} className={inputClass} onChange={(e) => edit((d) => { d.tokens.type.weight[k].value = Number(e.target.value); return d; })}>
              {[400, 500, 600].map((w) => <option key={w} value={w}>{w}</option>)}
            </select>
          </Field>
        ))}
      </div>
    </div>
  );
}

function RadiusPanel({ doc, edit }: { doc: TokenDoc; edit: Edit }) {
  return (
    <div className="flex flex-col gap-2">
      {Object.entries(doc.radius).filter(([k]) => k !== "pill").map(([k, t]) => (
        <Num key={k} label={k} value={t.value} min={0} max={32} onChange={(n) => edit((d) => { d.tokens.radius[k].value = n; return d; })} />
      ))}
      <p className="text-micro text-ink-3">The live preview below shows the sample card, button and input with these radii.</p>
    </div>
  );
}

function ShadowPanel({ doc, edit }: { doc: TokenDoc; edit: Edit }) {
  return (
    <ul className="flex flex-col gap-2">
      {Object.entries(doc.shadow).map(([k, t]) => (
        <li key={k} className="flex flex-col gap-2 rounded-control bg-inset p-2">
          <span className="font-mono text-micro text-ink">{k}</span>
          {(["light", "dark"] as const).map((m) => (
            <Field key={m} label={m}>
              <input value={t.value[m]} className={cn(inputClass, "font-mono text-micro")} onChange={(e) => edit((d) => { d.tokens.shadow[k].value[m] = e.target.value; return d; })} />
            </Field>
          ))}
        </li>
      ))}
    </ul>
  );
}

function SpacePanel({ doc, edit }: { doc: TokenDoc; edit: Edit }) {
  return (
    <div className="flex flex-col gap-2">
      {Object.entries(doc.space).map(([k, t]) => (
        <label key={k} className="flex items-center gap-2">
          <span className="w-10 font-mono text-micro text-ink-3">{k}</span>
          <input type="number" step={4} min={0} max={256} value={t.value} aria-label={`space ${k}`}
            onChange={(e) => edit((d) => { d.tokens.space[k].value = Math.round(Number(e.target.value) / 4) * 4; return d; })}
            className={cn(inputClass, "h-7 w-24 font-mono text-micro")} />
          <span className="h-2 bg-st-accent" style={{ width: t.value }} aria-hidden />
        </label>
      ))}
      <p className="text-micro text-ink-3">Values snap to multiples of 4px.</p>
    </div>
  );
}

function BezierEditor({ value, onChange, label }: { value: number[]; onChange: (v: number[]) => void; label: string }) {
  const ref = useRef<SVGSVGElement>(null);
  const S = 120;
  const drag = (idx: 0 | 1) => (e: React.PointerEvent) => {
    const svg = ref.current;
    if (!svg) return;
    (e.target as Element).setPointerCapture(e.pointerId);
    const move = (ev: PointerEvent) => {
      const r = svg.getBoundingClientRect();
      const x = Math.min(1, Math.max(0, (ev.clientX - r.left) / r.width));
      const y = Math.min(1.5, Math.max(-0.5, 1 - (ev.clientY - r.top) / r.height));
      const next = [...value];
      next[idx * 2] = Math.round(x * 100) / 100;
      next[idx * 2 + 1] = Math.round(y * 100) / 100;
      onChange(next);
    };
    const up = () => { window.removeEventListener("pointermove", move); window.removeEventListener("pointerup", up); };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
  };
  const p = (x: number, y: number) => `${x * S},${(1 - y) * S}`;
  return (
    <div className="flex flex-wrap items-center gap-3">
      <svg ref={ref} viewBox={`0 ${-S * 0.25} ${S} ${S * 1.5}`} className="h-36 w-24 shrink-0 touch-none rounded-control bg-inset" role="img" aria-label={`${label} curve`}>
        <path d={`M${p(0, 0)} C${p(value[0], value[1])} ${p(value[2], value[3])} ${p(1, 1)}`} fill="none" className="stroke-ink" strokeWidth={2} />
        <line x1={0} y1={S} x2={value[0] * S} y2={(1 - value[1]) * S} className="stroke-ink-3" />
        <line x1={S} y1={0} x2={value[2] * S} y2={(1 - value[3]) * S} className="stroke-ink-3" />
        <circle cx={value[0] * S} cy={(1 - value[1]) * S} r={6} className="cursor-grab fill-st-accent" onPointerDown={drag(0)} />
        <circle cx={value[2] * S} cy={(1 - value[3]) * S} r={6} className="cursor-grab fill-st-accent" onPointerDown={drag(1)} />
      </svg>
      <div className="grid grid-cols-2 gap-1">
        {value.map((n, i) => (
          <input key={i} type="number" step={0.01} value={n} aria-label={`${label} control ${i + 1}`}
            onChange={(e) => { const next = [...value]; next[i] = Number(e.target.value); onChange(next); }}
            className={cn(inputClass, "h-7 w-20 font-mono text-micro")} />
        ))}
      </div>
    </div>
  );
}

function MotionPanel({ doc, edit }: { doc: TokenDoc; edit: Edit }) {
  const [run, setRun] = useState(0);
  const reduce = useReducedMotion();
  const d = doc.motion;
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-2">
        {Object.entries(d.duration).map(([k, t]) => (
          <Num key={k} label={`${k} (ms)`} value={t.value} min={40} max={1200} step={10} onChange={(n) => edit((x) => { x.tokens.motion.duration[k].value = n; return x; })} />
        ))}
      </div>
      {Object.entries(d.ease).map(([k, t]) => (
        <Field key={k} label={`Easing: ${k}`}>
          <BezierEditor label={k} value={t.value} onChange={(v) => edit((x) => { x.tokens.motion.ease[k].value = v; return x; })} />
        </Field>
      ))}
      {Object.entries(d.spring).map(([k, t]) => (
        <div key={k} className="flex flex-col gap-1">
          <span className="text-micro text-ink-3">Spring: {k}</span>
          <Num label="stiffness" value={t.value.stiffness} min={100} max={800} step={10} onChange={(n) => edit((x) => { x.tokens.motion.spring[k].value.stiffness = n; return x; })} />
          <Num label="damping" value={t.value.damping} min={10} max={60} onChange={(n) => edit((x) => { x.tokens.motion.spring[k].value.damping = n; return x; })} />
        </div>
      ))}
      <div className="flex flex-col gap-2 rounded-control bg-inset p-3">
        <div className="flex items-center gap-2">
          <Btn size="sm" onClick={() => setRun((r) => r + 1)}><Play className="size-4" aria-hidden />Replay</Btn>
          <span className="text-micro text-ink-3">base duration with out-expo, then the snappy spring</span>
        </div>
        <div className="relative h-8">
          <motion.span key={`e${run}`} className="absolute left-0 top-0 size-3 rounded-chip bg-st-accent" aria-hidden
            initial={{ x: 0, opacity: reduce ? 0 : 1 }} animate={{ x: reduce ? 0 : 160, opacity: 1 }}
            transition={{ duration: d.duration.base.value / 1000, ease: d.ease["out-expo"].value as [number, number, number, number] }} />
          <motion.span key={`s${run}`} className="absolute bottom-0 left-0 size-3 rounded-chip bg-green" aria-hidden
            initial={{ x: 0 }} animate={{ x: reduce ? 0 : 160 }}
            transition={{ type: "spring", ...d.spring.snappy.value }} />
        </div>
      </div>
    </div>
  );
}

function ZPanel({ doc, edit }: { doc: TokenDoc; edit: Edit }) {
  return (
    <div className="flex flex-col gap-2">
      {Object.entries(doc.z).map(([k, t]) => (
        <Num key={k} label={k} value={t.value} min={0} max={100} onChange={(n) => edit((x) => { x.tokens.z[k].value = n; return x; })} />
      ))}
    </div>
  );
}

function MetaPanel({ meta, edit, readOnly }: { meta: Meta; edit: Edit; readOnly: boolean }) {
  const list = (s: string) => s.split(",").map((x) => x.trim()).filter(Boolean);
  return (
    <div className="flex flex-col gap-3">
      <Field label="Name"><input disabled={readOnly} value={meta.name} className={inputClass} onChange={(e) => edit((d) => { d.meta.name = e.target.value; return d; })} /></Field>
      <Field label="Description" hint="One or two sentences. The agent reads this when picking a set.">
        <textarea disabled={readOnly} value={meta.description} rows={3} className={cn(inputClass, "h-auto py-2")} onChange={(e) => edit((d) => { d.meta.description = e.target.value; return d; })} />
      </Field>
      <Field label="Tags (comma separated)"><input disabled={readOnly} defaultValue={meta.tags.join(", ")} className={inputClass} onBlur={(e) => edit((d) => { d.meta.tags = list(e.target.value); return d; })} /></Field>
      <Field label="Mood (comma separated)"><input disabled={readOnly} defaultValue={(meta.mood ?? []).join(", ")} className={inputClass} onBlur={(e) => edit((d) => { d.meta.mood = list(e.target.value); return d; })} /></Field>
    </div>
  );
}

function GradientPanel({ doc }: { doc: TokenDoc }) {
  const entries = Object.entries(doc.gradient ?? {});
  if (!entries.length) return <p className="text-ui text-ink-2">No gradient tokens in this set.</p>;
  return (
    <div className="flex flex-col gap-3">
      {entries.map(([name, tok]) => (
        <div key={name} className="flex items-center gap-3">
          <div className="h-10 w-16 shrink-0 rounded-control shadow-st-hairline" style={{ backgroundImage: `var(--st-gradient-${name})` }} aria-hidden />
          <div className="min-w-0">
            <div className="text-ui text-ink">{name}</div>
            <div className="truncate text-micro text-ink-3">{tok.description ?? `${tok.value.light.kind}, ${tok.value.light.stops.length} stops`}</div>
          </div>
        </div>
      ))}
    </div>
  );
}

export function TokenEditor({ doc, meta, edit, wide, readOnly }: { doc: TokenDoc; meta: Meta; edit: Edit; wide: boolean; readOnly: boolean }) {
  const [cat, setCat] = useState<Category>("color");
  const reduce = useReducedMotion();
  const slop = useMemo(() => slopWarnings(doc), [doc]);
  const panels: Record<Category, JSX.Element> = {
    color: <ColorPanel doc={doc} edit={edit} />, gradient: <GradientPanel doc={doc} />, type: <TypePanel doc={doc} edit={edit} />, radius: <RadiusPanel doc={doc} edit={edit} />,
    shadow: <ShadowPanel doc={doc} edit={edit} />, space: <SpacePanel doc={doc} edit={edit} />, motion: <MotionPanel doc={doc} edit={edit} />,
    z: <ZPanel doc={doc} edit={edit} />, meta: <MetaPanel meta={meta} edit={edit} readOnly={readOnly} />,
  };
  return (
    <div className={`flex gap-4 ${wide ? "flex-col md:flex-row" : "flex-col"}`}>
      <select aria-label="Token category" value={cat} onChange={(e) => setCat(e.target.value as Category)} className={cn(inputClass, wide && "md:hidden")}>
        {CATEGORIES.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}
      </select>
      {wide && (
        <nav aria-label="Token categories" className="hidden w-40 shrink-0 flex-col gap-1 md:flex">
          {CATEGORIES.map((c) => (
            <button key={c.id} type="button" title={c.hint} onClick={() => setCat(c.id)} aria-current={cat === c.id ? "page" : undefined}
              className={`relative rounded-control px-3 py-2 text-left text-ui transition-colors duration-micro focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-st-focus-ring ${cat === c.id ? "text-ink" : "text-ink-2 hover:text-ink"}`}>
              {cat === c.id && <motion.span layoutId="token-rail" className="absolute inset-0 rounded-control bg-hover" transition={motionTokens.spring.snappy} />}
              <span className="relative">{c.label}</span>
            </button>
          ))}
        </nav>
      )}
      <fieldset disabled={readOnly && cat !== "meta"} className="min-w-0 flex-1">
        {slop.length > 0 && (
          <div className="mb-3 flex flex-col gap-1 rounded-control bg-inset p-2" role="status" aria-label="AI-slop warnings">
            <span className="text-micro font-medium text-ink-2">{slop.length} AI-slop warning{slop.length === 1 ? "" : "s"}</span>
            {slop.map((w) => (
              <div key={w.id} className="flex flex-wrap items-center gap-2 text-micro text-ink-2">
                <Pill tone="bad">slop</Pill>
                <span className="min-w-0 flex-1">{w.message}</span>
                {w.fix && <Btn size="sm" variant="ghost" onClick={() => edit((d) => ({ ...d, tokens: w.fix!(d.tokens) }))}>Fix</Btn>}
              </div>
            ))}
          </div>
        )}
        <p className="pb-3 text-micro text-ink-3">{CATEGORIES.find((c) => c.id === cat)?.hint}</p>
        <AnimatePresence mode="wait" initial={false}>
          <motion.div key={cat}
            initial={reduce ? { opacity: 0 } : { opacity: 0, y: 8, filter: "blur(8px)" }} animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
            exit={{ opacity: 0, transition: { duration: motionTokens.duration.exit } }}
            transition={{ duration: motionTokens.duration.base, ease: motionTokens.ease.outExpo }}>
            {panels[cat]}
          </motion.div>
        </AnimatePresence>
      </fieldset>
    </div>
  );
}
