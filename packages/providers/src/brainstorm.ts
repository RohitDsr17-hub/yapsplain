import { z } from "zod";
import { tidyBrainstorm } from "./combine";
import {
  GEMINI_FALLBACK_MODELS,
  GEMINI_MODEL,
  GeminiUnavailable,
  callGeminiWith,
} from "./gemini";

/** Brainstorming is a short answer, so a fast model goes first. */
export const BRAINSTORM_MODEL =
  process.env.GEMINI_BRAINSTORM_MODEL ?? "gemini-3.5-flash-lite";

export const Brainstorm = z.object({
  /** One or two short questions that would most change the video, each with 2 to 4 tappable answers. */
  questions: z
    .array(
      z.object({
        question: z.string().min(3).max(120),
        options: z.array(z.string().min(1).max(60)).min(2).max(4),
      }),
    )
    .min(1)
    .max(2),
  /** Three different ways to tell it: a working title and a one-line hook. */
  angles: z
    .array(
      z.object({
        title: z.string().min(3).max(80),
        hook: z.string().min(3).max(200),
      }),
    )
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
        properties: {
          question: { type: "string" },
          options: { type: "array", items: { type: "string" } },
        },
        required: ["question", "options"],
      },
    },
    angles: {
      type: "array",
      items: {
        type: "object",
        properties: { title: { type: "string" }, hook: { type: "string" } },
        required: ["title", "hook"],
      },
    },
  },
  required: ["questions", "angles"],
};

const SYSTEM = `You help a teacher or creator sharpen an idea for a 60 to 90 second educational explainer video (vertical, narrated, flat motion graphics). Audience: students and curious adults in India.
Return JSON:
- questions: 1 or 2 short questions whose answers would change the video most (usually who it is for, such as a class level, and what to focus on). Each has 2 to 4 short answer options.
- angles: 3 clearly different ways to tell it. Each has a working title (under 60 characters) and a one-sentence hook the narrator could open with.
Plain, friendly English. No emojis.`;

export async function brainstormIdea(
  idea: string,
  apiKey = process.env.GEMINI_API_KEY,
): Promise<Brainstorm> {
  if (!apiKey) throw new Error("GEMINI_API_KEY is not set");
  // Quick models first; the person is waiting on the page.
  let models = [
    ...new Set([
      BRAINSTORM_MODEL,
      ...GEMINI_FALLBACK_MODELS.slice().reverse(),
      GEMINI_MODEL,
    ]),
  ];
  // The page waits on this, and other actions queue behind it: stop trying after 20 s in all.
  const end = Date.now() + 20_000;
  while (models.length && end - Date.now() > 3_000) {
    const { text, model } = await callGeminiWith(
      apiKey,
      [{ role: "user", parts: [{ text: `My idea:\n\n${idea}` }] }],
      {
        system: SYSTEM,
        schema: SCHEMA,
        temperature: 0.9,
        models,
        timeoutMs: 8_000,
        totalMs: end - Date.now(),
        secondRound: false,
      },
    );
    try {
      const parsed = Brainstorm.safeParse(tidyBrainstorm(JSON.parse(text)));
      if (parsed.success) return parsed.data;
    } catch {}
    // An answer in the wrong shape: let the next model try.
    console.warn(`[brainstorm] ${model} answered in the wrong shape`);
    models = models.slice(models.indexOf(model) + 1);
  }
  throw new GeminiUnavailable(
    "Gemini's brainstorm answer wasn't in the expected shape",
  );
}

export { combineIdea } from "./combine";
