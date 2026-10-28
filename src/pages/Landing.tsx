import { Link } from "react-router-dom";
import { ArrowRight, LayoutList, Shuffle, GitBranch, Link2, Lightbulb, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { buildRTC } from "@/lib/prompts";

const features = [
  { icon: LayoutList, title: "Role · Context · Task", text: "Structured prompts that tell the AI who to be, what it knows and exactly what to do." },
  { icon: Shuffle, title: "Prompt variations", text: "Get concise, step-by-step, few-shot and critic versions of the same prompt instantly." },
  { icon: GitBranch, title: "Chain prompting", text: "Break big jobs into research → outline → draft → review → polish steps." },
  { icon: Link2, title: "Linked prompts", text: "Prompts that pass outputs to each other, so each step builds on the last." },
  { icon: Lightbulb, title: "Prompt ideas", text: "A library of ready-made starting points for marketing, code, writing and more." },
  { icon: Search, title: "AI stack search", text: "Find the right AI tool for the job and get suggestions based on your task." },
];

const sample = buildRTC({
  role: "a senior growth marketer",
  context: "We're launching a budgeting app for students.",
  task: "Write 5 Instagram captions for launch week.",
  format: "Numbered list",
});

export default function Landing() {
  return (
    <>
      <section className="container mx-auto px-4 pt-16 pb-20 grid lg:grid-cols-2 gap-12 items-center">
        <div>
          <span className="inline-block text-xs font-medium px-3 py-1 rounded-full bg-accent text-accent-foreground mb-5">Free · No sign-up · Runs in your browser</span>
          <h1 className="text-4xl md:text-6xl font-bold leading-[1.05]">Better prompts.<br /><span className="text-primary">Better AI answers.</span></h1>
          <p className="text-lg text-muted-foreground mt-5 max-w-lg">Promptly turns a rough idea into structured, chained and varied prompts for ChatGPT, Claude, Gemini, Midjourney and more.</p>
          <div className="flex flex-wrap gap-3 mt-8">
            <Button size="lg" asChild><Link to="/studio">Open Prompt Studio <ArrowRight className="w-4 h-4 ml-2" /></Link></Button>
            <Button size="lg" variant="outline" asChild><Link to="/ideas">Browse ideas</Link></Button>
          </div>
        </div>
        <div className="rounded-2xl border border-border bg-card shadow-xl overflow-hidden">
          <div className="px-4 py-2.5 border-b border-border flex gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-muted-foreground/30" /><span className="w-2.5 h-2.5 rounded-full bg-muted-foreground/30" /><span className="w-2.5 h-2.5 rounded-full bg-muted-foreground/30" />
          </div>
          <pre className="p-5 text-xs md:text-sm whitespace-pre-wrap font-mono leading-relaxed">{sample}</pre>
        </div>
      </section>

      <section className="bg-secondary/50 border-y border-border py-20">
        <div className="container mx-auto px-4">
          <h2 className="text-3xl md:text-4xl font-bold text-center">Everything you need to prompt like a pro</h2>
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5 mt-12">
            {features.map((f) => (
              <div key={f.title} className="rounded-xl bg-card border border-border p-6">
                <f.icon className="w-6 h-6 text-primary mb-4" />
                <h3 className="font-semibold text-lg">{f.title}</h3>
                <p className="text-sm text-muted-foreground mt-2">{f.text}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="container mx-auto px-4 py-20">
        <h2 className="text-3xl md:text-4xl font-bold text-center">How it works</h2>
        <div className="grid md:grid-cols-3 gap-8 mt-12">
          {["Describe the role, context and task", "Pick a style: single, variations, chain or linked", "Copy and paste into your favourite AI"].map((t, i) => (
            <div key={t} className="text-center">
              <div className="w-12 h-12 mx-auto rounded-full bg-primary text-primary-foreground grid place-items-center font-display font-bold text-lg">{i + 1}</div>
              <p className="mt-4 font-medium">{t}</p>
            </div>
          ))}
        </div>
        <div className="text-center mt-14">
          <Button size="lg" asChild><Link to="/studio">Generate your first prompt</Link></Button>
        </div>
      </section>
    </>
  );
}
