import { ScenePlan, checkPlan, normalizeWord, wordsOf, type Cue, type Scene } from "./plan";

export interface SceneEdit {
  narration: string;
  /** Empty string removes the headline. */
  onScreenText?: string;
}

/**
 * After a person rewrites a narration, cues whose word is no longer spoken would never fire.
 * Each such cue moves to a word at the same relative place in the new narration (preferring
 * longer words, which are easier to time), so the visuals still appear in order.
 */
export function repairCues(narration: string, cues: Cue[]): Cue[] {
  const words = wordsOf(narration);
  if (!words.length) return cues;
  const n = cues.length;
  return cues.map((cue, k) => {
    const w = normalizeWord(cue.onWord);
    const count = words.filter((x) => x === w).length;
    if (count > 0 && (!cue.occurrence || cue.occurrence <= count)) return cue;
    const target = Math.min(words.length - 1, Math.round(((k + 1) / (n + 1)) * (words.length - 1)));
    // Look outward from the target for a word of 4+ letters that appears once.
    for (let d = 0; d < words.length; d++) {
      for (const i of [target + d, target - d]) {
        const cand = words[i];
        if (cand && cand.length >= 4 && cand.length <= 30 && words.filter((x) => x === cand).length === 1) {
          const { occurrence: _drop, ...rest } = cue;
          return { ...rest, onWord: cand };
        }
      }
    }
    const { occurrence: _drop, ...rest } = cue;
    return { ...rest, onWord: words[target]!.slice(0, 30) };
  });
}

/**
 * Applies a hand edit to one scene. Returns the new plan, or the problems that stop it
 * (length problems are reported as warnings instead, so a person can still make it shorter or longer).
 */
export function editScene(plan: ScenePlan, sceneId: string, edit: SceneEdit): { plan?: ScenePlan; problems: string[]; warnings: string[] } {
  const index = plan.scenes.findIndex((s) => s.id === sceneId);
  if (index < 0) return { problems: ["That scene no longer exists."], warnings: [] };
  const old = plan.scenes[index]!;
  const narration = edit.narration.replace(/\s+/g, " ").trim();
  const head = edit.onScreenText?.trim();
  const scene = {
    ...old,
    narration,
    ...(edit.onScreenText === undefined ? {} : { onScreenText: head || undefined }),
    cues: repairCues(narration, old.cues),
  } as Scene;
  const next = { ...plan, scenes: plan.scenes.map((s, i) => (i === index ? scene : s)) };
  const parsed = ScenePlan.safeParse(next);
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    const field = String(issue?.path.at(-1) ?? "");
    const friendly =
      field === "narration"
        ? "The narration must be between 5 and 400 characters."
        : field === "onScreenText"
          ? "The headline must be 40 characters or fewer."
          : (issue?.message ?? "That edit isn't valid.");
    return { problems: [friendly], warnings: [] };
  }
  const problems = checkPlan(parsed.data, { checkLength: false });
  const warnings = checkPlan(parsed.data).filter((p) => !problems.includes(p));
  return problems.length ? { problems, warnings } : { plan: parsed.data, problems: [], warnings };
}
