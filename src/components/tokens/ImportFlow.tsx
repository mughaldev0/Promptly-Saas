import { useMemo, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { FileUp, Wand2, X } from "lucide-react";
import { importText, remap, expandFiles, mappingTargets, type ImportResult, type Mapping } from "@/lib/design/library/io";
import { validateSet } from "@/lib/design/library/validate";
import type { TokenDoc } from "@/lib/design/library/types";
import { motion as motionTokens } from "@/lib/design/tokens";
import { Btn, Pill, Section, inputClass } from "./parts";
import { PreviewKit } from "./PreviewStrip";

interface Parsed { file: string; result: ImportResult; mapping: Mapping; addAsNew: string[]; tokens: TokenDoc }

const clean = (n: string) => n.trim().replace(/^--/, "").replace(/[._/\s]+/g, "-").toLowerCase();

/** Drop, paste or pick files, review mapping and validation, then save or merge. */
export function ImportFlow({ onSave, onMerge, onCancel, canMerge }: {
  onSave: (items: { name: string; description: string; source: ImportResult["set"]["source"]; tokens: TokenDoc }[]) => Promise<void>;
  onMerge: (tokens: TokenDoc) => Promise<void>;
  onCancel: () => void;
  canMerge: boolean;
}) {
  const [parsed, setParsed] = useState<Parsed[]>([]);
  const [paste, setPaste] = useState("");
  const [error, setError] = useState("");
  const [over, setOver] = useState(false);
  const [sel, setSel] = useState(0);
  const reduce = useReducedMotion();
  const targets = useMemo(() => mappingTargets(), []);

  const ingest = (items: { name: string; text: string }[]) => {
    try {
      setError("");
      const next = items.map(({ name, text }) => {
        const result = importText(name, text);
        return { file: name, result, mapping: {}, addAsNew: [], tokens: result.set.tokens } as Parsed;
      });
      setParsed((p) => [...p, ...next]);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    }
  };
  const readFiles = async (list: FileList | File[]) => {
    try {
      const files = await Promise.all([...list].map(async (f) => ({ name: f.name, bytes: new Uint8Array(await f.arrayBuffer()) })));
      ingest(expandFiles(files));
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    }
  };
  const update = (i: number, fn: (p: Parsed) => Parsed) => setParsed((all) => all.map((p, j) => {
    if (j !== i) return p;
    const n = fn(p);
    const result = remap(n.result, n.mapping, n.addAsNew);
    return { ...n, result, tokens: result.set.tokens };
  }));

  const cur = parsed[sel];
  const validation = cur ? validateSet(cur.tokens) : null;

  return (
    <div className="flex flex-col gap-4">
      <Section title="Import tokens" action={<Btn variant="icon" aria-label="Close import" onClick={onCancel}><X className="size-4" aria-hidden /></Btn>}>
        <label
          onDragOver={(e) => { e.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)}
          onDrop={(e) => { e.preventDefault(); setOver(false); void readFiles(e.dataTransfer.files); }}
          className={`flex cursor-pointer flex-col items-center gap-2 rounded-card border border-dashed p-6 text-center transition-colors duration-micro focus-within:ring-2 focus-within:ring-st-focus-ring ${over ? "border-accent-ink bg-hover" : "border-line-strong bg-inset"}`}>
          <FileUp className="size-5 text-ink-3" aria-hidden />
          <span className="text-ui text-ink">Drop files or choose them</span>
          <span className="text-micro text-ink-3">.json (DTCG, Tokens Studio, Figma variables), .css, tailwind.config .js/.ts, .zip. Up to 40 files, 500 KB each. Read as text, never run.</span>
          <input type="file" multiple accept=".json,.css,.js,.mjs,.cjs,.ts,.zip" className="sr-only" onChange={(e) => e.target.files && void readFiles(e.target.files)} />
        </label>
        <div className="flex flex-col gap-2">
          <textarea value={paste} onChange={(e) => setPaste(e.target.value)} rows={4} aria-label="Paste tokens"
            placeholder="Or paste CSS variables, a tailwind theme object or token JSON" className={`${inputClass} h-auto py-2 font-mono text-micro`} />
          <Btn size="sm" className="self-start" disabled={!paste.trim()} onClick={() => {
            const t = paste.trim();
            const name = t.startsWith("{") ? "pasted.json" : /theme\s*:|extend\s*:/.test(t) ? "pasted.tailwind.js" : "pasted.css";
            ingest([{ name, text: t }]); setPaste("");
          }}>Parse pasted text</Btn>
        </div>
        <p role="alert" className="text-micro text-red">{error}</p>
      </Section>

      {parsed.length > 0 && cur && validation && (
        <>
          <Section title="Parse summary" delay={0.05}>
            <div className="flex flex-wrap gap-2">
              {parsed.map((p, i) => (
                <button key={`${p.file}-${i}`} type="button" onClick={() => setSel(i)} aria-pressed={sel === i}
                  className={`flex items-center gap-2 rounded-control px-2 py-1 text-micro transition-colors duration-micro focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-st-focus-ring ${sel === i ? "bg-st-surface text-ink shadow-st-btn" : "bg-inset text-ink-2"}`}>
                  {p.file}
                  <Pill tone="ok">{p.result.native ? "native" : `${p.result.mapped.length} mapped`}</Pill>
                  {p.result.unmapped.length > 0 && <Pill>{p.result.unmapped.length} unmapped</Pill>}
                  {p.result.warnings.length > 0 && <Pill tone="bad">{p.result.warnings.length} warnings</Pill>}
                </button>
              ))}
            </div>
            {cur.result.warnings.length > 0 && (
              <ul className="flex flex-col gap-1">{cur.result.warnings.slice(0, 8).map((w, i) => <li key={i} className="text-micro text-ink-2">{w}</li>)}</ul>
            )}
          </Section>

          {!cur.result.native && (
            <Section title="Mapping review" delay={0.1}>
              <div className="flex flex-col gap-1">
                {cur.result.entries.map((e) => {
                  const key = clean(e.name);
                  const mappedRow = cur.result.mapped.find((m) => m.from === e.name);
                  const isNew = cur.addAsNew.includes(e.name);
                  return (
                    <div key={e.name} className="flex flex-wrap items-center gap-2 rounded-control bg-inset px-2 py-1">
                      <span className="w-32 truncate font-mono text-micro text-ink">{e.name}</span>
                      <span className="w-28 truncate font-mono text-micro text-ink-3">{e.light ?? e.dark}</span>
                      <select aria-label={`Map ${e.name} to`} value={mappedRow?.to && !isNew ? mappedRow.to : ""}
                        onChange={(ev) => update(sel, (p) => ({ ...p, mapping: { ...p.mapping, [key]: ev.target.value }, addAsNew: p.addAsNew.filter((n) => n !== e.name) }))}
                        className={`${inputClass} h-7 w-44 text-micro`}>
                        <option value="">Unmapped</option>
                        {targets.map((t) => <option key={t} value={t}>{t}</option>)}
                      </select>
                      {!mappedRow && e.kind === "color" && (
                        <Btn size="sm" variant="ghost" onClick={() => update(sel, (p) => ({ ...p, addAsNew: [...p.addAsNew, e.name] }))}>Add as new token</Btn>
                      )}
                      {isNew && <Pill tone="accent">new token</Pill>}
                    </div>
                  );
                })}
              </div>
            </Section>
          )}

          <Section title="Validation" delay={0.15}>
            <div aria-live="polite" className="flex flex-col gap-2">
              <div className="flex flex-wrap gap-1">
                {validation.contrast.map((c) => <Pill key={`${c.pair}-${c.mode}`} tone={c.pass ? "ok" : "bad"}>{c.pair} {c.mode} {c.ratio}:1</Pill>)}
              </div>
              {[...validation.errors, ...validation.warnings.filter((w) => !w.startsWith("AA"))].map((m, i) => <p key={i} className="text-micro text-ink-2">{m}</p>)}
              <div className="flex flex-wrap gap-2">
                {validation.fixes.map((f) => (
                  <Btn key={f.id} size="sm" onClick={() => setParsed((all) => all.map((p, j) => (j === sel ? { ...p, tokens: f.apply(p.tokens) } : p)))}>
                    <Wand2 className="size-4" aria-hidden />{f.label}
                  </Btn>
                ))}
              </div>
            </div>
          </Section>

          <Section title="Preview" delay={0.2}><PreviewKit doc={cur.tokens} /></Section>

          <div className="flex flex-wrap gap-2">
            <Btn variant="primary" onClick={() => void onSave(parsed.map((p) => ({ name: p.result.set.name, description: p.result.set.description, source: p.result.set.source, tokens: p.tokens })))}>
              Save {parsed.length > 1 ? `${parsed.length} sets` : "as new set"}
            </Btn>
            <Btn disabled={!canMerge} title={canMerge ? undefined : "Builtin sets are read-only"} onClick={() => void onMerge(cur.tokens)}>Merge into current</Btn>
            <Btn variant="ghost" onClick={() => { setParsed([]); setSel(0); }}>Clear</Btn>
          </div>
        </>
      )}
      <AnimatePresence>{reduce ? null : <motion.span key="spacer" initial={{ opacity: 0 }} animate={{ opacity: 0 }} transition={{ duration: motionTokens.duration.micro }} />}</AnimatePresence>
    </div>
  );
}
