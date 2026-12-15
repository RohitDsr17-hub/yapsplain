import { z } from "zod";
import { COMPONENT_SPECS, ICON_NAMES, MAX_SECONDS, MIN_SECONDS, ScenePlan, WORDS_PER_MINUTE, checkPlan } from "@yap/scene-schema";

export const GEMINI_MODEL = process.env.GEMINI_MODEL ?? "gemini-3.8-flash";
/** Tried in order when the main model stays busy or its (free tier) quota is used up. */
export const GEMINI_FALLBACK_MODELS = (process.env.GEMINI_FALLBACK_MODELS ?? "gemini-3.7-flash,gemini-3.5-flash").split(",").filter(Boolean);
const API = "https://generativelanguage.googleapis.com/v1beta/models";

/** JSON Schema for Gemini's structured output, built from the same Zod schema we validate with. */
export function planJsonSchema() {
  const schema = z.toJSONSchema(ScenePlan, { target: "draft-2020-12", unrepresentable: "any" }) as Record<string, unknown>;
  delete schema.$schema;
  // Gemini handles anyOf more reliably than oneOf.
  return simplifySchema(JSON.parse(JSON.stringify(schema).replaceAll('"oneOf"', '"anyOf"')));
}

/**
 * Drop length, size and pattern limits. Gemini refuses schemas with "too many states";
 * the prompt states the limits and Zod still checks them (with one fix-up retry).
 */
const DROP = new Set(["minLength", "maxLength", "minItems", "maxItems", "minimum", "maximum", "exclusiveMinimum", "exclusiveMaximum", "pattern", "format"]);
function simplifySchema(node: any): any {
  if (Array.isArray(node)) return node.map(simplifySchema);
  if (!node || typeof node !== "object") return node;
  const out: any = {};
  for (const [k, v] of Object.entries(node)) {
    // Inside "properties" the keys are field names, not keywords.
    if (k === "properties") out[k] = Object.fromEntries(Object.entries(v as object).map(([f, sv]) => [f, simplifySchema(sv)]));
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
  usage?: unknown;
}

/** Retry on busy (503) and rate-limit (429) responses with growing waits: 2, 4, 8, 16 s. */
export async function fetchWithRetry(url: string, init: RequestInit, tries = 5): Promise<Response> {
  for (let i = 1; ; i++) {
    const res = await fetch(url, init);
    if (res.ok || i >= tries || ![429, 500, 502, 503, 504].includes(res.status)) return res;
    // A used-up daily quota won't recover in seconds; don't burn more requests on it.
    if (res.status === 429 && /per ?day|PerDay/i.test(await res.clone().text())) return res;
    const wait = 2 ** i * 1000;
    console.warn(`  ${new URL(url).host} answered ${res.status}, retrying in ${wait / 1000} s`);
    await new Promise((r) => setTimeout(r, wait));
  }
}

async function callGemini(apiKey: string, contents: unknown[]) {
  const models = [GEMINI_MODEL, ...GEMINI_FALLBACK_MODELS.filter((m) => m !== GEMINI_MODEL)];
  let res!: Response;
  for (const [i, model] of models.entries()) {
    if (i) console.warn(`  ${models[i - 1]} answered ${res.status}, trying ${model}`);
    res = await callModel(model, apiKey, contents);
    if (![429, 503].includes(res.status)) break;
  }
  return parseGemini(res);
}

function callModel(model: string, apiKey: string, contents: unknown[]) {
  return fetchWithRetry(`${API}/${model}:generateContent`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-goog-api-key": apiKey },
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: systemPrompt() }] },
      contents,
      generationConfig: {
        responseMimeType: "application/json",
        responseJsonSchema: planJsonSchema(),
        temperature: 0.7,
      },
    }),
  }, 3);
}

async function parseGemini(res: Response) {
  if (!res.ok) throw new Error(`Gemini ${res.status}: ${(await res.text()).slice(0, 500)}`);
  const body = (await res.json()) as any;
  const text: string = body.candidates?.[0]?.content?.parts?.map((p: any) => p.text ?? "").join("") ?? "";
  return { text, usage: body.usageMetadata };
}

/** Idea to validated scene plan. Retries once with the problems appended (design doc). */
export async function planFromIdea(idea: string, apiKey = process.env.GEMINI_API_KEY): Promise<PlanResult> {
  if (!apiKey) throw new Error("GEMINI_API_KEY is not set");
  const contents: any[] = [{ role: "user", parts: [{ text: `Make the storyboard for this explainer idea:\n\n${idea}` }] }];
  let lastProblems: string[] = [];
  for (let attempt = 1; attempt <= 2; attempt++) {
    const { text, usage } = await callGemini(apiKey, contents);
    let problems: string[];
    try {
      const parsed = ScenePlan.safeParse(JSON.parse(text));
      if (parsed.success) {
        problems = checkPlan(parsed.data);
        if (!problems.length) return { plan: parsed.data, attempts: attempt, usage };
      } else problems = parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`);
    } catch (e) {
      problems = [`Response was not valid JSON: ${(e as Error).message}`];
    }
    lastProblems = problems;
    contents.push({ role: "model", parts: [{ text }] });
    contents.push({ role: "user", parts: [{ text: `Fix these problems and return the full corrected storyboard:\n- ${problems.join("\n- ")}` }] });
  }
  throw new Error(`Storyboard failed validation twice:\n- ${lastProblems.join("\n- ")}`);
}
