// Browser-safe helpers for brainstorming (no AI client here, so the web page can import them).

export const IDEA_MAX = 2000;

/**
 * The idea, plus the person's answers and chosen angle, as one text for the storyboard step.
 * Lines from an earlier brainstorm for the same question, or an earlier angle, are replaced rather than repeated.
 */
export function combineIdea(
  idea: string,
  answers: { question: string; answer: string }[],
  angle?: { title: string; hook: string },
) {
  const picked = answers.filter((a) => a.answer.trim());
  const replaced = (line: string) =>
    (angle && /^Angle: .+\. Open with: /.test(line)) ||
    picked.some((a) => line.startsWith(`${a.question.trim()} `));
  const lines = idea.trim()
    ? idea
        .trim()
        .split("\n")
        .filter((l) => !replaced(l))
    : [];
  for (const a of picked) lines.push(`${a.question.trim()} ${a.answer.trim()}`);
  if (angle)
    lines.push(`Angle: ${angle.title.trim()}. Open with: ${angle.hook.trim()}`);
  return lines.join("\n");
}

const clip = (s: unknown, max: number) =>
  typeof s === "string" ? s.trim().slice(0, max).trim() : s;
const unique = <T>(items: T[], key: (t: T) => unknown) =>
  items.filter((t, i) => items.findIndex((u) => key(u) === key(t)) === i);

/** Makes a slightly-off AI answer fit (too many options, long text, repeats) instead of rejecting it. */
export function tidyBrainstorm(raw: unknown): unknown {
  if (!raw || typeof raw !== "object") return raw;
  const r = raw as { questions?: unknown; angles?: unknown };
  const questions = Array.isArray(r.questions)
    ? r.questions.slice(0, 2).map((q: any) => ({
        question: clip(q?.question, 120),
        options: Array.isArray(q?.options)
          ? unique(
              q.options.map((o: unknown) => clip(o, 60)).filter(Boolean),
              (o) => o,
            ).slice(0, 4)
          : q?.options,
      }))
    : r.questions;
  const angles = Array.isArray(r.angles)
    ? unique(
        r.angles.map((a: any) => ({
          title: clip(a?.title, 80),
          hook: clip(a?.hook, 200),
        })),
        (a) => a.title,
      ).slice(0, 3)
    : r.angles;
  return { questions, angles };
}
