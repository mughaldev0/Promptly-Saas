export const DEMO_IDEA = "An app that turns voice notes into weekly project updates";
export const DEMO_NODES = [
  { title: "Discovery Analyst", text: "Turn scattered voice notes into a clear product brief.", role: "Product researcher", boundary: "Use only the supplied project notes.", never: "Invent dates, milestones or requirements." },
  { title: "UX Architect", text: "Map the recording, review and weekly update journey.", role: "Senior UX architect", boundary: "Keep the flow accessible and focused.", never: "Add unnecessary steps." },
  { title: "Design System Director", text: "Define a calm, consistent interface for every state.", role: "Design systems lead", boundary: "Reuse existing tokens and controls.", never: "Introduce conflicting styles." },
  { title: "Frontend Builder", text: "Build the voice-to-update workspace from the UX plan.", role: "Senior frontend engineer", boundary: "Follow the approved design and component system.", never: "Send private recordings without consent." },
  { title: "Motion Designer", text: "Add subtle feedback to recording and generation.", role: "Interaction designer", boundary: "Respect reduced-motion preferences.", never: "Let animation block a task." },
  { title: "QA Reviewer", text: "Check clarity, accessibility and every edge case.", role: "Quality assurance reviewer", boundary: "Report reproducible issues with clear fixes.", never: "Claim an untested flow is verified." },
];
export const DEMO_QUESTIONS = [
  { title: "Who are these updates for?", options: ["Individual creators", "Project teams", "Clients and stakeholders"], multi: false },
  { title: "What should each update include?", options: ["Progress and highlights", "Blockers and next steps", "Time tracking"], multi: true },
  { title: "How should the update sound?", options: ["Clear and professional", "Casual and friendly", "Detailed and technical"], multi: false },
];
export const DEMO_LOGS = ["Understanding your idea", "Mapping the project workflow", "Clarifying audience and output", "Linking six specialist prompts"];
export type DemoState = {
  time: number; input: string; sent: boolean; thinking: boolean; panel: boolean;
  question: number; selected: number[]; answered: boolean; tab: "Agent" | "Artifacts" | "Inputs";
  nodes: number; expanded: boolean; copied: boolean; recording: boolean; voice: boolean;
  reply: boolean; exiting: boolean; target: string | null; click: number;
};
export const INITIAL_DEMO: DemoState = { time: 0, input: "", sent: false, thinking: false, panel: false, question: -1, selected: [], answered: false, tab: "Agent", nodes: 0, expanded: false, copied: false, recording: false, voice: false, reply: false, exiting: false, target: null, click: 0 };
export type DemoAction = { type: "patch"; value: Partial<DemoState> } | { type: "reset" } | { type: "final" };
export function demoReducer(state: DemoState, action: DemoAction): DemoState {
  if (action.type === "reset") return { ...INITIAL_DEMO };
  if (action.type === "final") return { ...INITIAL_DEMO, sent: true, answered: true, panel: true, tab: "Artifacts", nodes: 6, expanded: true };
  return { ...state, ...action.value };
}