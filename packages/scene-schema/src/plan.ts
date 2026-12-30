import { z } from "zod";
import {
  BulletRevealProps,
  COMPONENT_SPECS,
  CycleDiagramProps,
  KeywordHighlightProps,
  LabeledDiagramProps,
  ParticleProcessProps,
  ProcessStepsProps,
  SummaryCardProps,
  TitleCardProps,
  specByName,
} from "./components";

export const Cue = z.object({
  onWord: z.string().trim().min(1).max(30),
  occurrence: z.number().int().min(1).max(5).optional(),
  action: z.string().min(1),
  target: z.number().int().min(0).max(9).optional(),
});
export type Cue = z.infer<typeof Cue>;

const sceneBase = {
  id: z.string().regex(/^[a-z0-9-]{1,24}$/),
  narration: z.string().trim().min(5).max(400),
  /** Kinetic headline shown at the top of the scene (3 to 6 words). */
  onScreenText: z.string().trim().max(40).optional(),
  cues: z.array(Cue).max(8),
  imagePrompt: z.string().max(300).optional(),
  factCheck: z.string().max(300).optional(),
};

const branch = <N extends string, P extends z.ZodType>(name: N, props: P) =>
  z.object({ ...sceneBase, component: z.literal(name), props });

export const Scene = z.discriminatedUnion("component", [
  branch("TitleCard", TitleCardProps),
  branch("BulletReveal", BulletRevealProps),
  branch("KeywordHighlight", KeywordHighlightProps),
  branch("ProcessSteps", ProcessStepsProps),
  branch("CycleDiagram", CycleDiagramProps),
  branch("LabeledDiagram", LabeledDiagramProps),
  branch("ParticleProcess", ParticleProcessProps),
  branch("SummaryCard", SummaryCardProps),
]);
export type Scene = z.infer<typeof Scene>;

export const ScenePlan = z.object({
  title: z.string().trim().min(3).max(80),
  scenes: z.array(Scene).min(6).max(12),
});
export type ScenePlan = z.infer<typeof ScenePlan>;

export const WORDS_PER_MINUTE = 150;
export const MIN_SECONDS = 60;
export const MAX_SECONDS = 90;

export const normalizeWord = (w: string) =>
  w
    .toLowerCase()
    .replace(/[’']/g, "'")
    .replace(/[^\p{L}\p{N}']+/gu, "")
    .replace(/^'+|'+$/g, "");

export const wordsOf = (text: string) =>
  text.split(/\s+/).map(normalizeWord).filter(Boolean);

export const estimateSeconds = (plan: ScenePlan) =>
  (plan.scenes.reduce((n, s) => n + wordsOf(s.narration).length, 0) /
    WORDS_PER_MINUTE) *
  60;

/**
 * The deeper rules the provider's JSON schema can't express. Returns a list of
 * human-readable problems (empty = valid). These are appended to the retry prompt.
 */
/** Cue actions that apply to the whole scene, not to one item, so they take no target. */
const WHOLE_SCENE_ACTIONS = new Set([
  "completeLoop",
  "showSubtitle",
  "start",
  "speedUp",
  "showLabel",
  "arrive",
]);

export function checkPlan(
  plan: ScenePlan,
  opts: { checkLength?: boolean } = {},
): string[] {
  const problems: string[] = [];
  const ids = new Set<string>();
  for (const scene of plan.scenes) {
    if (ids.has(scene.id))
      problems.push(`Scene id "${scene.id}" is used twice.`);
    ids.add(scene.id);
    const spec = specByName(scene.component)!;
    const words = wordsOf(scene.narration);
    const targets = spec.targetsFor?.(scene.props);
    for (const cue of scene.cues) {
      const w = normalizeWord(cue.onWord);
      const count = words.filter((x) => x === w).length;
      if (count === 0)
        problems.push(
          `Scene "${scene.id}": cue word "${cue.onWord}" is not in its narration.`,
        );
      else if (cue.occurrence && cue.occurrence > count)
        problems.push(
          `Scene "${scene.id}": "${cue.onWord}" appears ${count} time(s), not ${cue.occurrence}.`,
        );
      if (!spec.cueActions.includes(cue.action))
        problems.push(
          `Scene "${scene.id}": ${scene.component} has no action "${cue.action}" (use ${spec.cueActions.join(", ")}).`,
        );
      if (
        targets !== undefined &&
        cue.target !== undefined &&
        cue.target >= targets
      )
        problems.push(
          `Scene "${scene.id}": cue target ${cue.target} but only ${targets} items (0-based).`,
        );
      // Actions on one item need to say which item, or every item animates at once.
      if (
        targets !== undefined &&
        !WHOLE_SCENE_ACTIONS.has(cue.action) &&
        cue.target === undefined
      )
        problems.push(
          `Scene "${scene.id}": cue "${cue.action}" on "${cue.onWord}" needs a target (0 to ${targets - 1}).`,
        );
    }
    // Every item must be revealed exactly once, in its own moment.
    const reveal = spec.cueActions.find((a) => a.startsWith("reveal"));
    if (reveal && targets !== undefined) {
      for (let i = 0; i < targets; i++) {
        const n = scene.cues.filter(
          (c) => c.action === reveal && c.target === i,
        ).length;
        if (n === 0)
          problems.push(
            `Scene "${scene.id}": item ${i} has no "${reveal}" cue; add one on the word that introduces it.`,
          );
        else if (n > 1)
          problems.push(
            `Scene "${scene.id}": item ${i} has ${n} "${reveal}" cues; use exactly one.`,
          );
      }
    }
    if (scene.component === "KeywordHighlight") {
      const phrase = wordsOf(scene.props.phrase);
      for (const k of scene.props.keywords)
        if (!wordsOf(k).every((x) => phrase.includes(x)))
          problems.push(
            `Scene "${scene.id}": keyword "${k}" is not in the phrase.`,
          );
    }
    if (scene.component === "LabeledDiagram") {
      const pos = scene.props.labels.map((l) => l.position);
      if (new Set(pos).size !== pos.length)
        problems.push(`Scene "${scene.id}": two labels share a position.`);
    }
  }
  const first = plan.scenes[0];
  const last = plan.scenes[plan.scenes.length - 1];
  if (first && first.component !== "TitleCard")
    problems.push(
      `The first scene must be a TitleCard (it is ${first.component}).`,
    );
  if (last && last.component !== "SummaryCard")
    problems.push(
      `The last scene must be a SummaryCard (it is ${last.component}).`,
    );
  if (opts.checkLength !== false) {
    const secs = estimateSeconds(plan);
    if (secs < MIN_SECONDS - 5 || secs > MAX_SECONDS + 5)
      problems.push(
        `Narration is about ${Math.round(secs)} seconds at ${WORDS_PER_MINUTE} words per minute; it must be ${MIN_SECONDS} to ${MAX_SECONDS}.`,
      );
  }
  return problems;
}

export { COMPONENT_SPECS };
