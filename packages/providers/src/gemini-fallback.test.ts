import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { GEMINI_FALLBACK_MODELS, GEMINI_MODEL, planFromIdea } from "./gemini";

const plan = readFileSync(
  fileURLToPath(
    new URL(
      "../../remotion-root/src/storyboards/water-cycle.json",
      import.meta.url,
    ),
  ),
  "utf8",
);
const ok = (text = plan, finishReason = "STOP") =>
  new Response(
    JSON.stringify({
      candidates: [{ finishReason, content: { parts: [{ text }] } }],
    }),
    { status: 200 },
  );
const status = (code: number) =>
  new Response(JSON.stringify({ error: { code } }), { status: code });
const modelOf = (url: string) => /models\/([^:]+):/.exec(url)?.[1];

describe("Gemini fallbacks", () => {
  let calls: string[];
  const answer = (
    fn: (model: string, n: number) => Response | Promise<Response>,
  ) =>
    vi.stubGlobal("fetch", async (url: string) => {
      const m = modelOf(url)!;
      calls.push(m);
      return fn(m, calls.length);
    });
  beforeEach(() => {
    calls = [];
    process.env.GEMINI_RETRY_WAIT_MS = "0";
    vi.spyOn(console, "warn").mockImplementation(() => {});
  });
  afterEach(() => vi.unstubAllGlobals());

  it("uses the main model when it answers", async () => {
    answer(() => ok());
    const r = await planFromIdea("water cycle", "key");
    expect(r.model).toBe(GEMINI_MODEL);
    expect(calls).toEqual([GEMINI_MODEL]);
  });

  it("moves to the next model when one is busy, missing or rate-limited", async () => {
    answer((m) =>
      m === GEMINI_MODEL
        ? status(503)
        : m === GEMINI_FALLBACK_MODELS[0]
          ? status(429)
          : ok(),
    );
    const r = await planFromIdea("water cycle", "key");
    expect(r.model).toBe(GEMINI_FALLBACK_MODELS[1]);
    expect(calls).toEqual([GEMINI_MODEL, ...GEMINI_FALLBACK_MODELS]);
  });

  it("tries every model a second time before giving up", async () => {
    answer(() => status(503));
    await expect(planFromIdea("water cycle", "key")).rejects.toThrow(/503/);
    expect(calls).toHaveLength(2 * (1 + GEMINI_FALLBACK_MODELS.length));
  });

  it("treats a cut-off answer or dropped connection as busy", async () => {
    answer((_m, n) =>
      n === 1
        ? ok("{", "MAX_TOKENS")
        : n === 2
          ? new Response('{"candid', { status: 200 })
          : ok(),
    );
    const r = await planFromIdea("water cycle", "key");
    expect(calls).toHaveLength(3);
    expect(r.attempts).toBe(1);
  });

  it("does not switch models for a bad request or a refused idea", async () => {
    answer(() => status(400));
    await expect(planFromIdea("x", "key")).rejects.toThrow(/400/);
    expect(calls).toHaveLength(1);
    calls = [];
    answer(
      () =>
        new Response(
          JSON.stringify({ promptFeedback: { blockReason: "SAFETY" } }),
        ),
    );
    await expect(planFromIdea("x", "key")).rejects.toThrow(/refused/);
    expect(calls).toHaveLength(1);
  });
});

describe("revisePlan", () => {
  afterEach(() => vi.unstubAllGlobals());
  it("sends the idea, the current storyboard and the request", async () => {
    const { revisePlan } = await import("./gemini");
    let body: any;
    vi.stubGlobal("fetch", async (_url: string, init: RequestInit) => {
      body = JSON.parse(String(init.body));
      return ok();
    });
    const current = JSON.parse(plan);
    const r = await revisePlan(
      "water cycle",
      current,
      "Make it shorter",
      "key",
    );
    expect(r.plan.title).toBe(current.title);
    expect(body.contents.map((c: any) => c.role)).toEqual([
      "user",
      "model",
      "user",
    ]);
    expect(body.contents[1].parts[0].text).toBe(JSON.stringify(current));
    expect(body.contents[2].parts[0].text).toContain("Make it shorter");
  });
  it("gives up once the time limit for a change has passed, as busy", async () => {
    vi.resetModules();
    process.env.GEMINI_REVISION_LIMIT_MS = "35000";
    const { revisePlan, GeminiUnavailable } = await import("./gemini");
    delete process.env.GEMINI_REVISION_LIMIT_MS;
    let t = Date.now();
    const now = vi.spyOn(Date, "now").mockImplementation(() => t);
    const calls: number[] = [];
    vi.stubGlobal("fetch", async (_url: string, init: RequestInit) => {
      calls.push(t);
      t += 30_000; // each busy answer takes 30 s
      return status(503);
    });
    await expect(
      revisePlan("water cycle", JSON.parse(plan), "Make it shorter", "key"),
    ).rejects.toBeInstanceOf(GeminiUnavailable);
    expect(calls).toHaveLength(1); // 5 s left after the first try: no more calls, no 20 s wait
    now.mockRestore();
  });
});

describe("brainstormIdea", () => {
  afterEach(() => vi.unstubAllGlobals());
  const answer = {
    questions: [{ question: "Who is it for?", options: ["Class 6", "Adults"] }],
    angles: [
      { title: "Angle A", hook: "Hook A" },
      { title: "Angle B", hook: "Hook B" },
    ],
  };
  it("asks the quick model first, falls back, and gives up after one round", async () => {
    const { brainstormIdea, BRAINSTORM_MODEL, combineIdea } =
      await import("./brainstorm");
    const calls: string[] = [];
    vi.stubGlobal("fetch", async (url: string) => {
      calls.push(modelOf(url)!);
      return calls.length === 1 ? status(503) : ok(JSON.stringify(answer));
    });
    const r = await brainstormIdea("Why is the sky blue?", "key");
    expect(calls[0]).toBe(BRAINSTORM_MODEL);
    expect(r.angles).toHaveLength(2);
    expect(
      combineIdea(
        "Sky",
        [
          { question: "Who is it for?", answer: "Class 6" },
          { question: "Focus?", answer: "" },
        ],
        r.angles[1],
      ),
    ).toBe("Sky\nWho is it for? Class 6\nAngle: Angle B. Open with: Hook B");
    calls.length = 0;
    vi.stubGlobal("fetch", async (url: string) => {
      calls.push(modelOf(url)!);
      return status(503);
    });
    await expect(
      brainstormIdea("Why is the sky blue?", "key"),
    ).rejects.toThrow();
    expect(new Set(calls).size).toBe(calls.length); // each model once, no second round
  });
  it("lets the next model try when an answer is in the wrong shape", async () => {
    const { brainstormIdea } = await import("./brainstorm");
    const calls: string[] = [];
    vi.stubGlobal("fetch", async (url: string) => {
      calls.push(modelOf(url)!);
      return ok(
        calls.length === 1
          ? JSON.stringify({ questions: [] })
          : JSON.stringify(answer),
      );
    });
    expect(
      (await brainstormIdea("Why is the sky blue?", "key")).angles,
    ).toHaveLength(2);
    expect(calls).toHaveLength(2);
    expect(calls[1]).not.toBe(calls[0]);
  });
  it("stops trying models after 20 seconds in all", async () => {
    const { brainstormIdea } = await import("./brainstorm");
    let t = Date.now();
    const now = vi.spyOn(Date, "now").mockImplementation(() => t);
    const calls: string[] = [];
    vi.stubGlobal("fetch", async (url: string) => {
      calls.push(modelOf(url)!);
      t += 6_000;
      return status(503);
    });
    await expect(
      brainstormIdea("Why is the sky blue?", "key"),
    ).rejects.toThrow();
    expect(calls).toHaveLength(3); // at 0, 6 and 12 s; at 18 s only 2 s are left, so it stops
    now.mockRestore();
  });
});
