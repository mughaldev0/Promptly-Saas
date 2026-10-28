import { Copy, Check } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";

export function PromptCard({ title, body, step }: { title: string; body: string; step?: number }) {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    await navigator.clipboard.writeText(body);
    setCopied(true);
    toast.success("Prompt copied");
    setTimeout(() => setCopied(false), 1500);
  };
  return (
    <div className="rounded-xl border border-border bg-card shadow-sm">
      <div className="flex items-center justify-between px-4 py-2.5 border-b border-border">
        <div className="flex items-center gap-2">
          {step !== undefined && (
            <span className="w-6 h-6 rounded-full bg-primary text-primary-foreground text-xs grid place-items-center">{step}</span>
          )}
          <h3 className="font-medium text-sm">{title}</h3>
        </div>
        <Button size="sm" variant="ghost" onClick={copy}>
          {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
          <span className="ml-1">Copy</span>
        </Button>
      </div>
      <pre className="p-4 text-sm whitespace-pre-wrap font-mono text-foreground/90 leading-relaxed">{body}</pre>
    </div>
  );
}
