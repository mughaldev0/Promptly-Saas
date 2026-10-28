import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { Search, ArrowRight } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { promptIdeas } from "@/lib/prompts";

export default function Ideas() {
  const [q, setQ] = useState("");
  const [cat, setCat] = useState("All");
  const cats = ["All", ...Array.from(new Set(promptIdeas.map((i) => i.category)))];
  const list = useMemo(
    () =>
      promptIdeas.filter(
        (i) => (cat === "All" || i.category === cat) && `${i.role} ${i.context} ${i.task}`.toLowerCase().includes(q.toLowerCase()),
      ),
    [q, cat],
  );
  return (
    <div className="container mx-auto px-4 py-10">
      <h1 className="text-3xl md:text-4xl font-bold">Prompt ideas</h1>
      <p className="text-muted-foreground mt-2 mb-6">Pick a starting point and open it in the Studio to customise.</p>
      <div className="relative max-w-md mb-4">
        <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
        <Input className="pl-9" placeholder="Search ideas…" value={q} onChange={(e) => setQ(e.target.value)} />
      </div>
      <div className="flex flex-wrap gap-2 mb-8">
        {cats.map((c) => (
          <button key={c} onClick={() => setCat(c)} className={`text-sm px-3 py-1 rounded-full border ${cat === c ? "bg-primary text-primary-foreground border-primary" : "border-border hover:bg-muted"}`}>{c}</button>
        ))}
      </div>
      <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {list.map((i) => (
          <Link
            key={i.task}
            to={`/studio?${new URLSearchParams({ role: i.role, context: i.context, task: i.task })}`}
            className="group rounded-xl border border-border bg-card p-5 hover:border-primary transition-colors flex flex-col"
          >
            <Badge variant="secondary" className="w-fit mb-3">{i.category}</Badge>
            <p className="font-medium">{i.task}</p>
            <p className="text-sm text-muted-foreground mt-2 flex-1">As {i.role}. {i.context}</p>
            <span className="text-sm text-primary mt-4 inline-flex items-center gap-1">Use this idea <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" /></span>
          </Link>
        ))}
        {list.length === 0 && <p className="text-muted-foreground">No ideas match your search.</p>}
      </div>
    </div>
  );
}
