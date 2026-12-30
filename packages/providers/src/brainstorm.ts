import { z } from "zod";
import { GEMINI_FALLBACK_MODELS, GEMINI_MODEL, GeminiUnavailable, callGeminiWith } from "./gemini";

/** Brainstorming is a short answer, so a fast model goes first. */
export const BRAINSTORM_MODEL = process.env.GEMINI_BRAINSTORM_MODEL ?? "gemini-3.5-flash-lite";

export const Brainstorm = z.object({
  /** One or two short questions that would most change the video, each with 2 to 4 tappable answers. */
  questions: z
    .array(z.object({ question: z.string().min(3).max(120), options: z.array(z.string().min(1).max(60)).min(2).max(4) }))
    .min(1)
    .max(2),
  /** Three different ways to tell it: a working title and a one-line hook. */
  angles: z
    .array(z.object({ title: z.string().min(3).max(80), hook: z.string().min(3).max(200) }))
    .min(2)
    .max(3),
});
export type Brainstorm = z.infer<typeof Brainstorm>;

const SCHEMA = {
  type: "object",
  properties: {
    questions: {
      type: "array",
      items: {
        type: "object",
        properties: { question: { type: "string" }, options: { type: "array", items: { type: "string" } } },
        required: ["question", "options"],
      },
    },
    angles: {
      type: "array",
      items: { type: "object", properties: { title: { type: "string" }, hook: { type: "string" } }, required: ["title", "hook"] },
    },
  },
  required: ["questions", "angles"],
};

const SYSTEM = `You help a teacher or creator sharpen an idea for a 60 to 90 second educational explainer video (vertical, narrated, flat motion graphics). Audience: students and curious adults in India.
Return JSON:
- questions: 1 or 2 short questions whose answers would change the video most (usually who it is for, such as a class level, and what to focus on). Each has 2 to 4 short answer options.
- angles: 3 clearly different ways to tell it. Each has a working title (under 60 characters) and a one-sentence hook the narrator could open with.
Plain, friendly English. No emojis.`;

export async function brainstormIdea(idea: string, apiKey = process.env.GEMINI_API_KEY): Promise<Brainstorm> {
  if (!apiKey) throw new Error("GEMINI_API_KEY is not set");
  const { text } = await callGeminiWith(apiKey, [{ role: "user", parts: [{ text: `My idea:\n\n${idea}` }] }], {
    system: SYSTEM,
    schema: SCHEMA,
    temperature: 0.9,
    // Quick models first; the person is waiting on the page.
    models: [BRAINSTORM_MODEL, ...GEMINI_FALLBACK_MODELS.slice().reverse(), GEMINI_MODEL],
    timeoutMs: 30_000,
    secondRound: false,
  });
  try {
    const parsed = Brainstorm.safeParse(JSON.parse(text));
    if (parsed.success) return parsed.data;
  } catch {}
  throw new GeminiUnavailable("Gemini's brainstorm answer wasn't in the expected shape");
}

/** The idea, plus the person's answers and chosen angle, as one text for the storyboard step. */
export function combineIdea(idea: string, answers: { question: string; answer: string }[], angle?: { title: string; hook: string }) {
  const lines = [idea.trim()];
  for (const a of answers) if (a.answer.trim()) lines.push(`${a.question.trim()} ${a.answer.trim()}`);
  if (angle) lines.push(`Angle: ${angle.title.trim()}. Open with: ${angle.hook.trim()}`);
  return lines.join("\n");
}
