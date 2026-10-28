import { useState } from "react";
import { Link, NavLink } from "react-router-dom";
import { Sparkles, Menu, X } from "lucide-react";
import { Button } from "@/components/ui/button";

const navLinks = [
  { name: "Studio", href: "/studio" },
  { name: "Ideas", href: "/ideas" },
  { name: "AI Stacks", href: "/stacks" },
  { name: "Pricing", href: "/pricing" },
  { name: "FAQ", href: "/faq" },
];

export function Navbar() {
  const [open, setOpen] = useState(false);
  return (
    <nav className="sticky top-0 z-50 bg-background/90 backdrop-blur border-b border-border">
      <div className="container mx-auto px-4 flex items-center justify-between h-16">
        <Link to="/" className="flex items-center gap-2">
          <span className="w-8 h-8 rounded-lg bg-primary text-primary-foreground grid place-items-center">
            <Sparkles className="w-4 h-4" />
          </span>
          <span className="text-xl font-display font-bold">Promptly</span>
        </Link>
        <div className="hidden md:flex items-center gap-1">
          {navLinks.map((l) => (
            <NavLink
              key={l.href}
              to={l.href}
              className={({ isActive }) =>
                `px-3 py-2 text-sm rounded-md transition-colors ${isActive ? "text-foreground font-medium" : "text-muted-foreground hover:text-foreground"}`
              }
            >
              {l.name}
            </NavLink>
          ))}
        </div>
        <Button size="sm" className="hidden md:inline-flex" asChild>
          <Link to="/studio">Start generating</Link>
        </Button>
        <Button variant="ghost" size="icon" className="md:hidden" onClick={() => setOpen(!open)} aria-label="Menu">
          {open ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
        </Button>
      </div>
      {open && (
        <div className="md:hidden border-t border-border px-4 py-3 space-y-1 bg-background">
          {navLinks.map((l) => (
            <Link key={l.href} to={l.href} onClick={() => setOpen(false)} className="block px-3 py-2 rounded-md hover:bg-muted">
              {l.name}
            </Link>
          ))}
          <Button className="w-full mt-2" asChild>
            <Link to="/studio" onClick={() => setOpen(false)}>Start generating</Link>
          </Button>
        </div>
      )}
    </nav>
  );
}
