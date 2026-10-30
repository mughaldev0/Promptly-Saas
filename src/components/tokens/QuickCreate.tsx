import { useMemo, useState } from "react";
import { Sparkles, Wand2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { ACCENT_SWATCHES, RADIUS_PRESETS, VIBES, VIBE_IDS, generateTokenSet, type Density, type RadiusChoice, type Vibe } from "@/lib/design/library/generate";
import { normalizeColor } from "@/lib/design/library/color";
import { validateSet } from "@/lib/design/library/validate";
import { getTokenLibrary } from "@/lib/design/library/store";
import type { TokenSet } from "@/lib/design/library/types";
import { executeToolCall, beginTurn } from "@/lib/agent/executor";
import { traceStore } from "@/lib/agent/trace";
import { Btn, Field, Pill, Section, Swatch, inputClass } from "./parts";
import { PreviewKit } from "./PreviewStrip";

const chip = (on: boolean) => cn(
  "inline-flex h-7 items-center gap-1 rounded-chip px-2 text-micro font-medium transition-colors duration-micro focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-st-focus-ring",
  on ? "bg-hover text-ink shadow-st-hairline" : "text-ink-2 hover:bg-hover hover:text-ink",
);

/** Quick create (3 choices, live preview) plus the agent-driven "Describe it" box. */
export function QuickCreate({ onSaved, onApply }: { onSaved: (s: TokenSet) => void; onApply: (s: TokenSet) => void }) {
  const [vibe, setVibe] = useState<Vibe>("quiet-mono");
  const [accent, setAccent] = useState(ACCENT_SWATCHES[0]);
  const [accentText, setAccentText] = useState(ACCENT_SWATCHES[0]);
  const [radius, setRadius] = useState<RadiusChoice>("soft");
  const [density, setDensity] = useState<Density>("comfortable");
  const [describe, setDescribe] = useState("");
  const [busy, setBusy] = useState(false);
  const [described, setDescribed] = useState<{ set: TokenSet; matched: string[] } | null>(null);
  const [error, setError] = useState<string | null>(null);

  const doc = useMemo(() => generateTokenSet({ vibe, accent, radius, density }), [vibe, accent, radius, density]);
  const failing = useMemo(() => validateSet(doc).contrast.filter((c) => !c.pass).length, [doc]);

  const commitAccent = (raw: string) => {
    const hex = normalizeColor(raw);
    if (hex) { setAccent(hex.slice(0, 7)); setAccentText(hex.slice(0, 7)); }
  };

  const save = async () => {
    const set = await getTokenLibrary().create({
      name: `${VIBES[vibe].label} ${radius}`, description: doc.$description ?? "", tags: ["quick-create", vibe], mood: [], source: "manual", tokens: doc,
    });
    onSaved(set);
  };

  const runDescribe = async () => {
    const text = describe.trim();
    if (text.length < 2 || busy) return;
    setBusy(true); setError(null); setDescribed(null);
    beginTurn();
    traceStore.beginTurn(text);
    try {
      const res = await executeToolCall(
        { toolCallId: `create_${Date.now()}`, name: "create_token_set", args: { description: text } },
        { policy: "auto", onEvent: traceStore.handleExecutorEvent },
      );
      const out = JSON.parse(res.result) as { ok: boolean; id?: string; matched?: string[]; message?: string };
      const set = out.ok && out.id ? await getTokenLibrary().get(out.id) : undefined;
      if (set) setDescribed({ set, matched: out.matched ?? [] });
      else setError(out.message ?? "The agent could not create a set from that description.");
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      traceStore.endTurn();
      setBusy(false);
    }
  };

  return (
    <div className="flex flex-col gap-6">
      <Section title="Describe it" action={<Pill>agent · steps in Thinking</Pill>}>
        <p className="text-micro text-ink-3">Type a style in plain words. The agent turns it into a complete set you can preview and apply.</p>
        <div className="flex flex-col gap-2 sm:flex-row">
          <input value={describe} onChange={(e) => setDescribe(e.target.value)} onKeyDown={(e) => e.key === "Enter" && void runDescribe()}
            aria-label="Describe a style" placeholder="Calm editorial look with a green accent and sharp corners" maxLength={500} className={inputClass} />
          <Btn variant="primary" loading={busy} disabled={describe.trim().length < 2} onClick={() => void runDescribe()}><Wand2 className="size-4" aria-hidden />Create</Btn>
        </div>
        <div aria-live="polite">
          {error && <p className="text-micro text-red">{error}</p>}
          {described && (
            <div className="flex flex-col gap-2 rounded-card bg-inset p-3">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-ui font-medium text-ink">{described.set.name}</span>
                {described.matched.map((m) => <Pill key={m}>{m}</Pill>)}
                <Btn size="sm" variant="primary" className="ml-auto" onClick={() => onApply(described.set)}>Apply</Btn>
              </div>
              <PreviewKit doc={described.set.tokens} />
            </div>
          )}
        </div>
      </Section>

      <Section title="Quick create" delay={0.05} action={<Pill tone={failing ? "bad" : "ok"}>{failing ? `${failing} AA issue(s)` : "AA checked"}</Pill>}>
        <div className="flex flex-col gap-4">
          <Field label="1. Vibe">
            <div role="radiogroup" aria-label="Vibe" className="flex flex-wrap gap-1">
              {VIBE_IDS.map((id) => (
                <button key={id} type="button" role="radio" aria-checked={vibe === id} title={VIBES[id].hint} className={chip(vibe === id)}
                  onClick={() => { setVibe(id); }}>{VIBES[id].label}</button>
              ))}
            </div>
          </Field>
          <Field label="2. Accent" hint="Pick a swatch or paste any hex or CSS color.">
            <div className="flex flex-wrap items-center gap-2">
              <div role="radiogroup" aria-label="Accent swatches" className="flex flex-wrap gap-1">
                {ACCENT_SWATCHES.map((c) => (
                  <button key={c} type="button" role="radio" aria-checked={accent === c} aria-label={`Accent ${c}`}
                    className={cn("flex size-7 items-center justify-center rounded-chip transition-shadow duration-micro focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-st-focus-ring", accent === c && "shadow-st-hairline bg-hover")}
                    onClick={() => { setAccent(c); setAccentText(c); }}><Swatch color={c} size="md" /></button>
                ))}
              </div>
              <input type="color" aria-label="Accent picker" value={accent} onChange={(e) => { setAccent(e.target.value); setAccentText(e.target.value); }} className="size-7 cursor-pointer rounded-chip bg-transparent" />
              <input aria-label="Accent color value" value={accentText} onChange={(e) => setAccentText(e.target.value)} onBlur={(e) => commitAccent(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && commitAccent((e.target as HTMLInputElement).value)} className={cn(inputClass, "h-7 w-28 font-mono text-micro")} />
            </div>
          </Field>
          <div className="flex flex-wrap gap-4">
            <Field label="3. Radius">
              <div role="radiogroup" aria-label="Radius" className="flex gap-1">
                {(Object.keys(RADIUS_PRESETS) as RadiusChoice[]).map((r) => (
                  <button key={r} type="button" role="radio" aria-checked={radius === r} className={cn(chip(radius === r), "capitalize")} onClick={() => setRadius(r)}>{r}</button>
                ))}
              </div>
            </Field>
            <Field label="Density">
              <div role="radiogroup" aria-label="Density" className="flex gap-1">
                {(["compact", "comfortable"] as Density[]).map((d) => (
                  <button key={d} type="button" role="radio" aria-checked={density === d} className={cn(chip(density === d), "capitalize")} onClick={() => setDensity(d)}>{d}</button>
                ))}
              </div>
            </Field>
          </div>
          <PreviewKit doc={doc} />
          <div className="flex justify-end gap-2">
            <Btn variant="primary" onClick={() => void save()}><Sparkles className="size-4" aria-hidden />Save set</Btn>
          </div>
        </div>
      </Section>
    </div>
  );
}
