import { AnimatePresence, LayoutGroup } from "framer-motion";
import type { Idea } from "@/lib/ideas";
import { IdeaCard } from "./IdeaCard";
import { EmptyState } from "./EmptyState";
export function IdeaGrid({ list, saved, toggleSaved, query, clear }: { list: Idea[]; saved: string[]; toggleSaved: (id: string) => void; query: string; clear: () => void }) {
  return <LayoutGroup><div className="min-h-96">{list.length ? <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3"><AnimatePresence mode="popLayout">{list.map((idea, index) => <IdeaCard key={idea.id} idea={idea} index={index} saved={saved.includes(idea.id)} toggleSaved={() => toggleSaved(idea.id)} query={query} />)}</AnimatePresence></div> : <EmptyState clear={clear} />}</div></LayoutGroup>;
}