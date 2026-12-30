import {
  ScenePlan,
  checkPlan,
  estimateSeconds,
  normalizeWord,
  wordsOf,
  type Cue,
  type Scene,
} from "./plan";

export interface SceneEdit {
  narration: string;
  /** Empty string removes the headline. */
  onScreenText?: string;
}

/**
 * After a person rewrites a narration, cues whose word is no longer spoken would never fire.
 * If any cue is broken, all of the scene's cues are spread evenly over the new narration, in
 * their original order, each on its own word (preferring longer words, which are easier to time),
 * so visuals still appear one after another. Cues that still work are left alone otherwise.
 */
export function repairCues(narration: string, cues: Cue[]): Cue[] {
  const words = wordsOf(narration);
  if (!words.length || !cues.length) return cues;
  const broken = cues.some((cue) => {
    const count = words.filter((x) => x === normalizeWord(cue.onWord)).length;
    return count === 0 || (cue.occurrence ?? 1) > count;
  });
  if (!broken) return cues;
  const n = cues.length;
  const used = new Set<number>();
  let prev = -1;
  return cues.map((cue, k) => {
    const room = words.length - (n - k); // leave a word for each cue still to place
    const ideal = Math.round(((k + 1) / (n + 1)) * (words.length - 1));
    const last = words.length - 1;
    const lo = Math.min(prev + 1, last);
    const hi = Math.min(last, Math.max(lo, room));
    const target = Math.min(Math.max(ideal, lo), hi);
    // A cue can point at most at the 5th time a word is said.
    const occ = (i: number) =>
      words.slice(0, i + 1).filter((x) => x === words[i]).length;
    // Nearest word of 4+ letters within [lo, hi]; otherwise the target itself.
    let pos = target;
    for (let d = 0; d <= hi - lo; d++) {
      const cand = [target + d, target - d].find(
        (i) =>
          i >= lo &&
          i <= hi &&
          !used.has(i) &&
          words[i]!.length >= 4 &&
          occ(i) <= 5,
      );
      if (cand !== undefined) {
        pos = cand;
        break;
      }
    }
    pos = Math.min(pos, last);
    if (occ(pos) > 5) {
      for (let i = lo; i <= last; i++)
        if (!used.has(i) && occ(i) <= 5) {
          pos = i;
          break;
        }
    }
    used.add(pos);
    prev = pos;
    const word = words[pos]!;
    const occurrence = words.slice(0, pos + 1).filter((x) => x === word).length;
    const { occurrence: _drop, ...rest } = cue;
    return {
      ...rest,
      onWord: word.slice(0, 30),
      ...(occurrence > 1 ? { occurrence } : {}),
    };
  });
}

/** Longest a storyboard may be after edits; beyond this a video gets too long to watch (and to voice). */
export const HARD_MAX_SECONDS = 120;

/**
 * Applies a hand edit to one scene. Returns the new plan, or the problems that stop it
 * (length problems are reported as warnings instead, so a person can still make it shorter or longer).
 */
/** Reads a stored storyboard. Older edits saved an empty headline as null; treat that as no headline. */
export function readPlan(raw: unknown) {
  if (
    raw &&
    typeof raw === "object" &&
    Array.isArray((raw as { scenes?: unknown }).scenes)
  ) {
    const r = raw as { scenes: Record<string, unknown>[] };
    raw = {
      ...r,
      scenes: r.scenes.map((s) => {
        if (s && typeof s === "object" && s.onScreenText === null) {
          const { onScreenText: _null, ...rest } = s;
          return rest;
        }
        return s;
      }),
    };
  }
  return ScenePlan.safeParse(raw);
}

export function editScene(
  plan: ScenePlan,
  sceneId: string,
  edit: SceneEdit,
): { plan?: ScenePlan; problems: string[]; warnings: string[] } {
  const index = plan.scenes.findIndex((s) => s.id === sceneId);
  if (index < 0)
    return { problems: ["That scene no longer exists."], warnings: [] };
  const old = plan.scenes[index]!;
  const narration = edit.narration.replace(/\s+/g, " ").trim();
  if (wordsOf(narration).length === 0)
    return {
      problems: ["The narration needs some words, not only symbols."],
      warnings: [],
    };
  const head = edit.onScreenText?.trim();
  // An empty headline drops the key entirely (an undefined value would be stored as null).
  const { onScreenText: oldHead, ...rest } = old;
  const keepHead =
    edit.onScreenText === undefined ? oldHead : head || undefined;
  const scene = {
    ...rest,
    narration,
    ...(keepHead ? { onScreenText: keepHead } : {}),
    cues: repairCues(narration, old.cues),
  } as Scene;
  const next = {
    ...plan,
    scenes: plan.scenes.map((s, i) => (i === index ? scene : s)),
  };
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
  const secs = Math.round(estimateSeconds(parsed.data));
  if (secs > HARD_MAX_SECONDS)
    problems.unshift(
      `That would make the video about ${secs} seconds. Please keep it under ${HARD_MAX_SECONDS} (60 to 90 works best).`,
    );
  const warnings = checkPlan(parsed.data).filter((p) => !problems.includes(p));
  return problems.length
    ? { problems, warnings }
    : { plan: parsed.data, problems: [], warnings };
}
