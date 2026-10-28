import { useMemo, useState } from "react";
import { useSearchParams, Link } from "react-router-dom";
import { Wand2, Link2, GitBranch, Shuffle, LayoutList, ExternalLink } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { PromptCard } from "@/components/PromptCard";
import { generate, suggestStacks, type PromptInput, type PromptMode, type GeneratedPrompt } from "@/lib/prompts";

const modes: { id: PromptMode; label: string; icon: typeof Wand2 }[] = [
  { id: "rtc", label: "Role · Context · Task", icon: LayoutList },
  { id: "variations", label: "Variations", icon: Shuffle },
  { id: "chain", label: "Chain", icon: GitBranch },
  { id: "linked", label: "Linked", icon: Link2 },
];

export default function Studio() {
  const [params] = useSearchParams();
  const [mode, setMode] = useState<PromptMode>((params.get("mode") as PromptMode) || "rtc");
  const [input, setInput] = useState<PromptInput>({
    role: params.get("role") ?? "",
    context: params.get("context") ?? "",
    task: params.get("task") ?? "",
    audience: "",
    tone: "",
    format: "",
    constraints: "",
  });
  const [count, setCount] = useState(4);
  const [results, setResults] = useState<GeneratedPrompt[]>([]);

  const set = (k: keyof PromptInput) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
    setInput((p) => ({ ...p, [k]: e.target.value }));

  const suggestions = useMemo(() => suggestStacks(`${input.task} ${input.context} ${input.role}`), [input]);

  return (
    <div className="container mx-auto px-4 py-10">
      <div className="mb-8">
        <h1 className="text-3xl md:text-4xl font-bold">Prompt Studio</h1>
        <p className="text-muted-foreground mt-2">Fill in the basics, pick a style and generate ready-to-paste prompts.</p>
      </div>

      <div className="grid lg:grid-cols-[420px_1fr] gap-8">
        <div className="space-y-4 rounded-2xl border border-border bg-card p-5 h-fit">
          <Tabs value={mode} onValueChange={(v) => setMode(v as PromptMode)}>
            <TabsList className="grid grid-cols-2 h-auto gap-1">
              {modes.map((m) => (
                <TabsTrigger key={m.id} value={m.id} className="text-xs gap-1.5">
                  <m.icon className="w-3.5 h-3.5" /> {m.label}
                </TabsTrigger>
              ))}
            </TabsList>
          </Tabs>
          <div className="space-y-1.5"><Label>Role</Label><Input placeholder="e.g. a senior product marketer" value={input.role} onChange={set("role")} /></div>
          <div className="space-y-1.5"><Label>Context</Label><Textarea rows={3} placeholder="Background, product, situation…" value={input.context} onChange={set("context")} /></div>
          <div className="space-y-1.5"><Label>Task</Label><Textarea rows={3} placeholder="What should the AI do?" value={input.task} onChange={set("task")} /></div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5"><Label>Audience</Label><Input placeholder="optional" value={input.audience} onChange={set("audience")} /></div>
            <div className="space-y-1.5"><Label>Tone</Label><Input placeholder="optional" value={input.tone} onChange={set("tone")} /></div>
          </div>
          <div className="space-y-1.5"><Label>Output format</Label><Input placeholder="e.g. table, bullet list, JSON" value={input.format} onChange={set("format")} /></div>
          <div className="space-y-1.5"><Label>Constraints</Label><Input placeholder="e.g. under 200 words" value={input.constraints} onChange={set("constraints")} /></div>
          {mode === "variations" && (
            <div className="space-y-1.5">
              <Label>Number of variations: {count}</Label>
              <input type="range" min={2} max={6} value={count} onChange={(e) => setCount(+e.target.value)} className="w-full accent-[hsl(var(--primary))]" />
            </div>
          )}
          <Button className="w-full" size="lg" onClick={() => setResults(generate(mode, input, count))} disabled={!input.task.trim()}>
            <Wand2 className="w-4 h-4 mr-2" /> Generate prompts
          </Button>
        </div>

        <div className="space-y-6">
          {suggestions.length > 0 && (
            <div className="rounded-2xl border border-border bg-accent/50 p-4">
              <p className="text-sm font-medium mb-2">Suggested AI tools for this task</p>
              <div className="flex flex-wrap gap-2">
                {suggestions.map((s) => (
                  <a key={s.name} href={s.url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-sm rounded-full bg-background border border-border px-3 py-1 hover:border-primary">
                    {s.name} <ExternalLink className="w-3 h-3" />
                  </a>
                ))}
                <Link to="/stacks" className="text-sm text-primary px-2 py-1">Browse all →</Link>
              </div>
            </div>
          )}
          {results.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-border p-12 text-center text-muted-foreground">
              Your generated prompts will appear here. Need inspiration? <Link to="/ideas" className="text-primary">Try a prompt idea</Link>.
            </div>
          ) : (
            results.map((r, i) => (
              <PromptCard key={r.title} title={r.title} body={r.body} step={mode === "chain" || mode === "linked" ? i + 1 : undefined} />
            ))
          )}
        </div>
      </div>
    </div>
  );
}
