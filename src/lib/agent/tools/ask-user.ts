import { tool } from "@langchain/core/tools";
import { z } from "zod";

/** Question shape shared by the tool schema, the executor and the ApprovalCard. */
export interface AskOption {
  label: string;
  description?: string;
  recommended?: boolean;
}

export interface AskQuestion {
  id: string;
  header: string;
  question: string;
  type: "radio" | "check";
  options: AskOption[];
  allowCustom?: boolean;
}

export interface AskRequest {
  reason: string;
  questions: AskQuestion[];
}

export type AskResult =
  | { status: "answered"; answers: Record<string, { selected: string[]; custom?: string }> }
  | { status: "answered_in_chat"; text: string }
  | { status: "dismissed" };

export const askSchema = z.object({
  reason: z.string().min(1).max(240).describe("Why the agent needs these answers — shown as a small caption."),
  questions: z
    .array(
      z.object({
        id: z.string().min(1).max(40),
        header: z.string().min(1).max(12).describe("Short tab label, max 12 characters."),
        question: z.string().min(3).endsWith("?", "Questions must end with ?"),
        type: z.enum(["radio", "check"]),
        options: z
          .array(
            z.object({
              label: z.string().min(1).max(80),
              description: z.string().max(160).optional(),
              recommended: z.boolean().optional(),
            }),
          )
          .min(2)
          .max(5),
        allowCustom: z.boolean().optional(),
      }),
    )
    .min(1)
    .max(4),
});

/**
 * ask_user_questions — pause the agent and ask the person structured
 * questions, rendered as the ApprovalCard.
 *
 * The tool body is never invoked directly: the executor intercepts this tool,
 * renders the card, and resolves with the user's answers. The description and
 * schema below are what the model sees.
 */
export const askUserQuestionsTool = tool(
  async () => {
    return JSON.stringify({ ok: false, code: "NOT_EXECUTABLE", message: "ask_user_questions is handled by the executor" });
  },
  {
    name: "ask_user_questions",
    description:
      "Ask the user 1-4 structured questions when a decision is genuinely theirs (scope, taste, priorities) and the answer changes what you build. Do NOT use for things you can reasonably decide, for confirmation of destructive actions (the permission system handles that), or more than twice per turn. Pauses until the user answers or dismisses. Returns { status: 'answered', answers } or { status: 'dismissed' }.",
    schema: askSchema,
  },
);
