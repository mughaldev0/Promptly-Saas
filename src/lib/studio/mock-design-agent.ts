/**
 * Mock "design a pricing section" agent run for the builder preview.
 * Each step is one design_apply batch; step 2 deliberately uses a raw hex and
 * px gap so token snapping is visible.
 */
import type { Command, NodeInput } from "./canvas-doc";

export interface MockStep { label: string; note: string; ops: Command[] }

const txt = (id: string, name: string, value: string, size: string, fill = "ink"): NodeInput => ({
  id, type: "text", name, fill, text: { value, fontToken: { token: "type.family.sans" }, sizeToken: { token: `type.size.${size}` } },
});

const card = (key: string, plan: string, price: string, desc: string, primary: boolean): NodeInput => ({
  id: key, type: "frame", name: `Card / ${plan}`, w: 240, fill: "surface", stroke: primary ? "accent" : "line", radius: "card",
  layout: undefined, gap: "3", padding: "6",
  children: [
    txt(`${key}-name`, "Card / Plan", plan, "ui-sm", "ink-2"),
    txt(`${key}-price`, "Card / Price", price, "h2"),
    txt(`${key}-desc`, "Card / Description", desc, "ui", "ink-2"),
    { id: `${key}-btn`, type: "component", name: "Card / Button", fill: primary ? "accent" : "inset", radius: "control", gap: "2", padding: "3",
      children: [txt(`${key}-btn-t`, "Button / Label", primary ? "Start Pro" : "Choose plan", "ui", primary ? "on-accent" : "ink")] },
  ],
});

export function pricingScript(): MockStep[] {
  return [
    {
      label: "Pricing frame and header",
      note: "Planned 3 sections: header, cards, footnote. Building the frame first.",
      ops: [{ op: "create_tree", node: {
        id: "frame", type: "frame", name: "Pricing / Desktop 1280", w: 880, fill: "canvas", radius: "window", gap: "8", padding: "10",
        children: [{ id: "header", type: "group", name: "Header", gap: "2", padding: "0", children: [
          txt("h-title", "Header / Title", "Simple pricing for every prompt builder", "h2"),
          txt("h-sub", "Header / Subtitle", "Start free. Upgrade when your chains get serious.", "body", "ink-2"),
        ] }],
      } }],
    },
    {
      label: "Plan cards",
      note: "Adding three plan cards in a row. One accent only, on the Pro card.",
      ops: [{ op: "create_tree", parent: "frame", node: {
        id: "cards", type: "group", name: "Cards", layout: { mode: "row", align: "start", gap: { token: "space.4" }, padding: { token: "space.0" } },
        children: [
          card("c1", "Free", "$0", "Ideas library and 3 saved chains.", false),
          card("c2", "Pro", "$12/mo", "Unlimited chains, exports and voice.", true),
          // design-check-ignore-next-line
          { ...card("c3", "Team", "$29/mo", "Shared style sets and comments.", false), fill: "#fefefe", gap: 13 },
        ],
      } }],
    },
    {
      label: "Footnote",
      note: "lintDelta clean. Adding a short footnote, then verifying.",
      ops: [{ op: "create_tree", parent: "frame", node: txt("foot", "Footnote", "Prices in USD. Cancel any time.", "micro", "ink-3") }],
    },
  ];
}
