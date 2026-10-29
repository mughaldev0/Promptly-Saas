/** Project layer: the idea plus confirmed facts (e.g. ApprovalCard answers). */

export interface ProjectFacts {
  idea?: string;
  audience?: string;
  builder?: string;
  /** Confirmed question answers: question id -> selected labels. */
  answers?: Record<string, string[]>;
  /** Extra confirmed facts. */
  facts?: Record<string, string>;
}

/** Renders the project layer as a compact system-side block. */
export function renderProjectLayer(project: ProjectFacts): string {
  const lines: string[] = [];
  if (project.idea) lines.push(`Idea: ${project.idea}`);
  if (project.audience) lines.push(`Audience: ${project.audience}`);
  if (project.builder) lines.push(`Builder: ${project.builder}`);
  for (const [question, answers] of Object.entries(project.answers ?? {})) {
    lines.push(`${question}: ${answers.join(", ")}`);
  }
  for (const [key, value] of Object.entries(project.facts ?? {})) {
    lines.push(`${key}: ${value}`);
  }
  return lines.length > 0 ? `Confirmed project decisions:\n${lines.map((l) => `- ${l}`).join("\n")}` : "";
}
