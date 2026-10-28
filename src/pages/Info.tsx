import { Link } from "react-router-dom";
import { Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";

const Page = ({ title, intro, children }: { title: string; intro?: string; children: React.ReactNode }) => (
  <div className="container mx-auto px-4 py-12 max-w-4xl">
    <h1 className="text-3xl md:text-4xl font-bold">{title}</h1>
    {intro && <p className="text-muted-foreground mt-3 text-lg">{intro}</p>}
    <div className="mt-10">{children}</div>
  </div>
);

const plans = [
  { name: "Free", price: "$0", features: ["Unlimited prompt generation", "All 4 prompt styles", "Prompt ideas library", "AI stack search"], cta: "Start free" },
  { name: "Pro", price: "$9", features: ["Everything in Free", "Saved prompt collections", "Custom templates", "Export to PDF & Notion"], cta: "Coming soon", highlight: true },
  { name: "Team", price: "$29", features: ["Everything in Pro", "Shared team library", "Brand voice presets", "Priority support"], cta: "Coming soon" },
];

export function Pricing() {
  return (
    <div className="container mx-auto px-4 py-12">
      <h1 className="text-3xl md:text-4xl font-bold text-center">Simple pricing</h1>
      <p className="text-muted-foreground mt-3 text-center">Everything you need today is free.</p>
      <div className="grid md:grid-cols-3 gap-6 mt-12 max-w-5xl mx-auto">
        {plans.map((p) => (
          <div key={p.name} className={`rounded-2xl border p-6 bg-card flex flex-col ${p.highlight ? "border-primary shadow-lg" : "border-border"}`}>
            <h3 className="font-semibold text-lg">{p.name}</h3>
            <p className="text-4xl font-display font-bold mt-3">{p.price}<span className="text-sm font-sans text-muted-foreground">/month</span></p>
            <ul className="space-y-2 mt-6 flex-1">
              {p.features.map((f) => <li key={f} className="flex gap-2 text-sm"><Check className="w-4 h-4 text-primary shrink-0 mt-0.5" />{f}</li>)}
            </ul>
            <Button className="mt-6" variant={p.highlight ? "default" : "outline"} disabled={p.cta === "Coming soon"} asChild={p.cta !== "Coming soon"}>
              {p.cta === "Coming soon" ? <span>{p.cta}</span> : <Link to="/studio">{p.cta}</Link>}
            </Button>
          </div>
        ))}
      </div>
    </div>
  );
}

const faqs = [
  ["What is Promptly?", "Promptly is a prompt-building tool. You describe a role, context and task, and it generates structured prompts, variations, chains and linked prompts you can paste into any AI."],
  ["Do I need an account?", "No. Everything runs in your browser — no sign-up, no login and nothing is stored on a server."],
  ["What is a Role · Context · Task prompt?", "A prompt that tells the AI who to act as (role), what background it needs (context) and exactly what to produce (task). It's the most reliable way to get good answers."],
  ["What is chain prompting?", "Splitting a big job into smaller prompts run one after another — e.g. research, outline, draft, review, polish — so each step is focused and higher quality."],
  ["What are linked prompts?", "Prompts that explicitly pass the output of one step into the next using placeholders like {{output A}}, so you can build multi-step workflows."],
  ["What are prompt variations?", "Different versions of the same prompt — concise, step-by-step, few-shot, critic, multiple options — so you can test which works best."],
  ["Which AI tools does it work with?", "Any text-based AI: ChatGPT, Claude, Gemini, Perplexity, Copilot and more. Image prompts work with Midjourney, DALL·E and Ideogram."],
  ["How are AI stack suggestions made?", "We match the words in your task against use cases and tags of popular AI tools to suggest the best fits."],
  ["Is my data private?", "Yes. Your inputs never leave your device."],
  ["Is it free?", "Yes, the core tool is free. Pro and Team plans with saved collections are coming soon."],
];

export function FAQ() {
  return (
    <Page title="Frequently asked questions" intro="Everything you need to know about Promptly.">
      <Accordion type="single" collapsible className="w-full">
        {faqs.map(([q, a]) => (
          <AccordionItem key={q} value={q}>
            <AccordionTrigger className="text-left">{q}</AccordionTrigger>
            <AccordionContent className="text-muted-foreground">{a}</AccordionContent>
          </AccordionItem>
        ))}
      </Accordion>
    </Page>
  );
}

const tips = [
  ["Be specific about the role", "\"A senior B2B copywriter\" beats \"a writer\". Expertise level and industry shape the answer."],
  ["Give real context", "Who is it for, what's the goal, what have you tried? More relevant context means fewer generic answers."],
  ["Define the output", "Ask for a table, bullet list, JSON or word count. The AI follows formats well."],
  ["Use chains for big tasks", "Long reports, articles and plans come out much better when broken into steps."],
  ["Test variations", "Run 2–3 variations and keep the one that performs best for your use case."],
  ["Add examples", "A single good example (few-shot) often improves quality more than paragraphs of instructions."],
];

export function Guide() {
  return (
    <Page title="Prompting guide" intro="Six habits that instantly improve your AI results.">
      <div className="grid sm:grid-cols-2 gap-5">
        {tips.map(([t, d], i) => (
          <div key={t} className="rounded-xl border border-border bg-card p-5">
            <span className="text-primary font-display font-bold">0{i + 1}</span>
            <h3 className="font-semibold mt-1">{t}</h3>
            <p className="text-sm text-muted-foreground mt-2">{d}</p>
          </div>
        ))}
      </div>
      <Button className="mt-10" asChild><Link to="/studio">Try it in the Studio</Link></Button>
    </Page>
  );
}

export function About() {
  return (
    <Page title="About Promptly" intro="We believe anyone can get expert-level results from AI — with the right prompt.">
      <div className="space-y-4 text-muted-foreground leading-relaxed">
        <p>Promptly started as a personal cheat sheet of prompt patterns that consistently worked: role-context-task, chaining, linking and testing variations.</p>
        <p>We turned it into a simple tool that anyone can use in seconds — no account, no setup, and nothing leaves your browser.</p>
      </div>
    </Page>
  );
}

export function Contact() {
  return (
    <Page title="Contact" intro="Questions, ideas or partnership requests? We'd love to hear from you.">
      <p className="text-muted-foreground">Email us at <a className="text-primary" href="mailto:hello@promptly.app">hello@promptly.app</a>.</p>
    </Page>
  );
}
