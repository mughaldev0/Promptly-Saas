import { useMemo, useState } from "react";
import { Search, ExternalLink, Lightbulb } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { aiStacks, searchStacks, suggestStacks } from "@/lib/prompts";
import { PageShell, PageHeading } from "@/components/layout/page-shell";

export default function Stacks() {
  const [q, setQ] = useState("");
  const [cat, setCat] = useState("All");
  const [need, setNeed] = useState("");
  const cats = ["All", ...Array.from(new Set(aiStacks.map((s) => s.category)))];
  const list = useMemo(() => searchStacks(q, cat), [q, cat]);
  const suggested = useMemo(() => suggestStacks(need, 4), [need]);

  return (
    <PageShell>
      <div className="mb-8"><PageHeading title="AI stacks" subtitle="Search the best AI tools, or describe what you need and get suggestions." eyebrow="AI tools" /></div>

      <div className="rounded-2xl border border-border bg-accent/50 p-5 mb-10">
        <div className="flex items-center gap-2 mb-3 font-medium"><Lightbulb className="w-4 h-4 text-primary" /> Which AI should I use?</div>
        <Input placeholder="e.g. I need voiceover for a podcast, or a poster with text" value={need} onChange={(e) => setNeed(e.target.value)} className="bg-background" />
        {need && (
          <div className="mt-4 grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {suggested.length ? suggested.map((s) => (
              <a key={s.name} href={s.url} target="_blank" rel="noreferrer" className="rounded-lg bg-background border border-border p-3 hover:border-primary">
                <p className="font-medium">{s.name}</p>
                <p className="text-xs text-muted-foreground">{s.category}</p>
              </a>
            )) : <p className="text-sm text-muted-foreground">No match yet — try words like "image", "code", "video" or "research".</p>}
          </div>
        )}
      </div>

      <div className="flex flex-col md:flex-row gap-4 mb-6">
        <div className="relative max-w-md flex-1">
          <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
          <Input className="pl-9" placeholder="Search tools, use cases, tags…" value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
        <div className="flex flex-wrap gap-2">
          {cats.map((c) => (
            <button key={c} onClick={() => setCat(c)} className={`text-sm px-3 py-1 rounded-full border ${cat === c ? "bg-primary text-primary-foreground border-primary" : "border-border hover:bg-muted"}`}>{c}</button>
          ))}
        </div>
      </div>

      <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {list.map((s) => (
          <div key={s.name} className="rounded-xl border border-border bg-card p-5 flex flex-col">
            <div className="flex items-start justify-between">
              <div>
                <h3 className="font-semibold text-lg">{s.name}</h3>
                <p className="text-xs text-muted-foreground">{s.category}</p>
              </div>
              <Badge variant="outline">{s.pricing}</Badge>
            </div>
            <p className="text-sm text-muted-foreground mt-3 flex-1">{s.description}</p>
            <div className="flex flex-wrap gap-1 mt-3">
              {s.bestFor.map((b) => <Badge key={b} variant="secondary" className="font-normal">{b}</Badge>)}
            </div>
            <a href={s.url} target="_blank" rel="noreferrer" className="text-sm text-primary mt-4 inline-flex items-center gap-1">Visit <ExternalLink className="w-3 h-3" /></a>
          </div>
        ))}
        {list.length === 0 && <p className="text-muted-foreground">No tools found.</p>}
      </div>
    </PageShell>
  );
}
