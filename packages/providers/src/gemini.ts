import { z } from "zod";
import {
  COMPONENT_SPECS,
  ICON_NAMES,
  MAX_SECONDS,
  MIN_SECONDS,
  ScenePlan,
  WORDS_PER_MINUTE,
  checkPlan,
} from "@yap/scene-schema";

export const GEMINI_MODEL = process.env.GEMINI_MODEL ?? "gemini-3.8-flash";
/** Tried in order when the main model is busy, missing, or its (free tier) quota is used up. */
export const GEMINI_FALLBACK_MODELS = (
  process.env.GEMINI_FALLBACK_MODELS ?? "gemini-3.7-flash,gemini-3.5-flash"
)
  .split(",")
  .map((m) => m.trim())
  .filter(Boolean);
/** One Gemini call may take this long before we give up on it. */
const CALL_TIMEOUT_MS = 180_000;
const API = "https://generativelanguage.googleapis.com/v1beta/models";
/** An AI change gives up after this long, keeping the storyboard as it was. */
export const REVISION_LIMIT_MS = Number(
  process.env.GEMINI_REVISION_LIMIT_MS ?? 6 * 60_000,
);

/** JSON Schema for Gemini's structured output, built from the same Zod schema we validate with. */
export function planJsonSchema() {
  const schema = z.toJSONSchema(ScenePlan, {
    target: "draft-2020-12",
    unrepresentable: "any",
  }) as Record<string, unknown>;
  delete schema.$schema;
  // Gemini handles anyOf more reliably than oneOf.
  return simplifySchema(
    JSON.parse(JSON.stringify(schema).replaceAll('"oneOf"', '"anyOf"')),
  );
}

/**
 * Drop length, size and pattern limits. Gemini refuses schemas with "too many states";
 * the prompt states the limits and Zod still checks them (with one fix-up retry).
 */
const DROP = new Set([
  "minLength",
  "maxLength",
  "minItems",
  "maxItems",
  "minimum",
  "maximum",
  "exclusiveMinimum",
  "exclusiveMaximum",
  "pattern",
  "format",
]);
export function simplifySchema(node: any): any {
  if (Array.isArray(node)) return node.map(simplifySchema);
  if (!node || typeof node !== "object") return node;
  const out: any = {};
  for (const [k, v] of Object.entries(node)) {
    // Inside "properties" the keys are field names, not keywords.
    if (k === "properties")
      out[k] = Object.fromEntries(
        Object.entries(v as object).map(([f, sv]) => [f, simplifySchema(sv)]),
      );
    // Long enums (the icon list) are listed in the prompt instead.
    else if (k === "enum" && Array.isArray(v) && v.length > 20) continue;
    else if (!DROP.has(k)) out[k] = simplifySchema(v);
  }
  return out;
}

/** System prompt: rules plus each component's guide and example, straight from the registry. */
export function systemPrompt() {
  const lines = COMPONENT_SPECS.map(
    (s) =>
      `- ${s.name}: ${s.llmGuide.whenToUse} Cue actions: ${s.cueActions.join(", ") || "none"}. Example props: ${JSON.stringify(s.llmGuide.example)}`,
  );
  return `You plan short educational explainer videos (vertical 1080x1920, flat 2D motion graphics, one narrator).
Write a storyboard as JSON that matches the schema.

Rules:
- 6 to 12 scenes. Total narration ${MIN_SECONDS} to ${MAX_SECONDS} seconds at ${WORDS_PER_MINUTE} words per minute (about ${Math.round((MIN_SECONDS * WORDS_PER_MINUTE) / 60)} to ${Math.round((MAX_SECONDS * WORDS_PER_MINUTE) / 60)} words).
- Audience: curious students and adults in India. Friendly, clear, conversational English; short sentences; one idea per scene.
- Narration is plain spoken text: no symbols, emojis or abbreviations the voice cannot read; write numbers as words.
- First scene is a TitleCard with a hook question. Last scene is a SummaryCard.
- onScreenText is a 2 to 5 word headline for the scene (leave it out on the TitleCard).
- Use a visual component that shows the idea, not just text. Prefer diagrams and processes over bullet lists.
- Cues make visuals appear exactly when a word is spoken. Each cue's onWord must be a single word that appears in that scene's narration. target is the 0-based item index (bullet, step, stage, label, point, keyword).
- Give every item its own reveal cue, in the order they are narrated.
- Scene ids: short lowercase words with dashes.
- Icons must be from this list: ${ICON_NAMES.join(", ")}.
- Add a short factCheck note to any scene with a fact a teacher should double-check.

Components:
${lines.join("\n")}`;
}

export interface PlanResult {
  plan: ScenePlan;
  attempts: number;
  model?: string;
  usage?: unknown;
}

/** A busy, missing or failing model: worth trying the fallback model. */
export class GeminiUnavailable extends Error {}

/** What a call asks for: the instructions, the JSON shape of the answer, and how inventive to be. */
export interface CallConfig {
  system: string;
  schema: unknown;
  temperature: number;
  /** Models to try, in order. Defaults to the storyboard models. */
  models?: string[];
  /** How long one model may take. Defaults to the storyboard limit. */
  timeoutMs?: number;
  /** Stop trying other models once this long has passed in all. */
  totalMs?: number;
  /** Wait and try every model once more when all are busy (default true). */
  secondRound?: boolean;
}

const storyboardConfig = (): CallConfig => ({
  system: systemPrompt(),
  schema: planJsonSchema(),
  temperature: 0.7,
});

async function callModel(
  model: string,
  apiKey: string,
  contents: unknown[],
  cfg: CallConfig = storyboardConfig(),
) {
  let res: Response;
  try {
    res = await fetch(`${API}/${model}:generateContent`, {
      signal: AbortSignal.timeout(cfg.timeoutMs ?? CALL_TIMEOUT_MS),
      method: "POST",
      headers: { "Content-Type": "application/json", "x-goog-api-key": apiKey },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: cfg.system }] },
        contents,
        generationConfig: {
          responseMimeType: "application/json",
          responseJsonSchema: cfg.schema,
          temperature: cfg.temperature,
        },
      }),
    });
  } catch (e) {
    throw new GeminiUnavailable(
      `Gemini ${model} did not answer: ${(e as Error).message}`,
    );
  }
  if (!res.ok) {
    const detail = `Gemini ${model} ${res.status}: ${(await res.text()).slice(0, 500)}`;
    if (res.status === 404 || res.status === 429 || res.status >= 500)
      throw new GeminiUnavailable(detail);
    throw new Error(detail);
  }
  let body: any;
  try {
    body = await res.json();
  } catch (e) {
    // The connection dropped (or timed out) while the answer was arriving.
    throw new GeminiUnavailable(
      `Gemini ${model} answer was cut off: ${(e as Error).message}`,
    );
  }
  const blocked = body.promptFeedback?.blockReason;
  if (blocked)
    throw new Error(
      `Gemini refused this idea (${blocked}). Try wording it differently.`,
    );
  const candidate = body.candidates?.[0];
  // Ran out of room before finishing the JSON: another model (or the next round) may manage it.
  if (candidate?.finishReason === "MAX_TOKENS")
    throw new GeminiUnavailable(
      `Gemini ${model} ran out of room before finishing its answer`,
    );
  if (candidate?.finishReason && candidate.finishReason !== "STOP")
    throw new Error(
      `Gemini stopped early (${candidate.finishReason}). Try wording the idea differently.`,
    );
  const text: string =
    candidate?.content?.parts?.map((p: any) => p.text ?? "").join("") ?? "";
  return { text, usage: body.usageMetadata, model };
}

/**
 * Tries the main model, then each fallback; if all are busy, waits and tries them once more.
 * With a deadline (ms since epoch), it stops trying once that time has passed.
 */
async function callGemini(
  apiKey: string,
  contents: unknown[],
  cfg: CallConfig = storyboardConfig(),
  deadline = Infinity,
) {
  if (cfg.totalMs) deadline = Math.min(deadline, Date.now() + cfg.totalMs);
  const models = [
    ...new Set(cfg.models ?? [GEMINI_MODEL, ...GEMINI_FALLBACK_MODELS]),
  ];
  const rounds =
    cfg.secondRound === false
      ? [0]
      : [0, Number(process.env.GEMINI_RETRY_WAIT_MS ?? 20_000)];
  let last: unknown;
  for (const wait of rounds) {
    if (wait > 0) {
      if (Date.now() + wait + 10_000 > deadline) break;
      await new Promise((r) => setTimeout(r, wait));
    }
    for (const model of models) {
      const left = deadline - Date.now();
      // Not worth starting another model with only a few seconds left.
      if (left < (cfg.totalMs ? 3_000 : 10_000)) break;
      try {
        return await callModel(model, apiKey, contents, {
          ...cfg,
          timeoutMs: Math.min(cfg.timeoutMs ?? CALL_TIMEOUT_MS, left),
        });
      } catch (e) {
        if (!(e instanceof GeminiUnavailable)) throw e;
        console.warn(`[gemini] ${e.message.split("\n")[0]}`);
        last = e;
      }
    }
  }
  throw last ?? new GeminiUnavailable("Gemini took too long");
}

/** A Gemini call with its own instructions and answer shape (used by brainstorming). */
export const callGeminiWith = (
  apiKey: string,
  contents: unknown[],
  cfg: CallConfig,
) => callGemini(apiKey, contents, cfg);

/** Asks for a storyboard, checks it, and asks once more with the problems if it fails (design doc). */
async function planLoop(
  apiKey: string,
  contents: any[],
  deadline = Infinity,
): Promise<PlanResult> {
  let lastProblems: string[] = [];
  for (let attempt = 1; attempt <= 2; attempt++) {
    if (attempt > 1 && deadline - Date.now() < 30_000) break;
    const { text, usage, model } = await callGemini(
      apiKey,
      contents,
      storyboardConfig(),
      deadline,
    );
    let problems: string[];
    try {
      const parsed = ScenePlan.safeParse(JSON.parse(text));
      if (parsed.success) {
        problems = checkPlan(parsed.data);
        if (!problems.length)
          return { plan: parsed.data, attempts: attempt, model, usage };
      } else
        problems = parsed.error.issues.map(
          (i) => `${i.path.join(".")}: ${i.message}`,
        );
    } catch (e) {
      problems = [`Response was not valid JSON: ${(e as Error).message}`];
    }
    lastProblems = problems;
    contents.push({ role: "model", parts: [{ text }] });
    contents.push({
      role: "user",
      parts: [
        {
          text: `Fix these problems and return the full corrected storyboard:\n- ${problems.join("\n- ")}`,
        },
      ],
    });
  }
  throw new Error(
    `Storyboard failed validation twice:\n- ${lastProblems.join("\n- ")}`,
  );
}

const ideaPrompt = (idea: string) =>
  `Make the storyboard for this explainer idea:\n\n${idea}`;

/** Idea to validated scene plan. */
export async function planFromIdea(
  idea: string,
  apiKey = process.env.GEMINI_API_KEY,
): Promise<PlanResult> {
  if (!apiKey) throw new Error("GEMINI_API_KEY is not set");
  return planLoop(apiKey, [
    { role: "user", parts: [{ text: ideaPrompt(idea) }] },
  ]);
}

/** The current storyboard changed the way the person asks ("make it shorter", "add an example"). */
export async function revisePlan(
  idea: string,
  plan: ScenePlan,
  request: string,
  apiKey = process.env.GEMINI_API_KEY,
): Promise<PlanResult> {
  if (!apiKey) throw new Error("GEMINI_API_KEY is not set");
  return planLoop(
    apiKey,
    [
      { role: "user", parts: [{ text: ideaPrompt(idea) }] },
      { role: "model", parts: [{ text: JSON.stringify(plan) }] },
      {
        role: "user",
        parts: [
          {
            text: `Change this storyboard as follows, changing only what this asks for:\n\n${request}\n\nReturn the full updated storyboard. Copy every scene the request doesn't need to change exactly as it is, word for word, with the same id, narration, headline and cues. All the rules still apply, including the 60 to 90 second length.`,
          },
        ],
      },
    ],
    Date.now() + REVISION_LIMIT_MS,
  );
}
