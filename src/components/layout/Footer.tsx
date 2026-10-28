import { Link } from "react-router-dom";
import { Sparkles } from "lucide-react";

const cols = {
  Product: [
    { name: "Prompt Studio", href: "/studio" },
    { name: "Prompt Ideas", href: "/ideas" },
    { name: "AI Stacks", href: "/stacks" },
    { name: "Pricing", href: "/pricing" },
  ],
  Learn: [
    { name: "Guide", href: "/guide" },
    { name: "FAQ", href: "/faq" },
  ],
  Company: [
    { name: "About", href: "/about" },
    { name: "Contact", href: "/contact" },
  ],
};

export function Footer() {
  return (
    <footer className="border-t border-border bg-secondary/40">
      <div className="container mx-auto px-4 py-12 grid grid-cols-2 md:grid-cols-5 gap-8">
        <div className="col-span-2">
          <Link to="/" className="flex items-center gap-2 mb-3">
            <Sparkles className="w-5 h-5 text-primary" />
            <span className="font-display font-bold text-lg">Promptly</span>
          </Link>
          <p className="text-sm text-muted-foreground max-w-xs">
            Build better AI prompts in seconds — role, context, task, chains and variations.
          </p>
        </div>
        {Object.entries(cols).map(([title, links]) => (
          <div key={title}>
            <h4 className="text-sm font-medium mb-3">{title}</h4>
            <ul className="space-y-2">
              {links.map((l) => (
                <li key={l.href}>
                  <Link to={l.href} className="text-sm text-muted-foreground hover:text-foreground">{l.name}</Link>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
      <div className="border-t border-border py-5 text-center text-sm text-muted-foreground">
        © {new Date().getFullYear()} Promptly. All prompts are generated in your browser.
      </div>
    </footer>
  );
}
