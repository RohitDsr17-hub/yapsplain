import { ScenePlan, WORDS_PER_MINUTE, type Scene } from "@yap/scene-schema";
import { SceneEditor } from "./scene-editor";

const KIND: Record<Scene["component"], string> = {
  TitleCard: "Title",
  BulletReveal: "Key points",
  KeywordHighlight: "Keywords",
  ProcessSteps: "Steps",
  CycleDiagram: "Cycle diagram",
  LabeledDiagram: "Labelled diagram",
  ParticleProcess: "Animation",
  SummaryCard: "Summary",
};

/** The words planned to appear on screen in each scene. */
function visualSummary(scene: Scene): string[] {
  switch (scene.component) {
    case "TitleCard":
      return [scene.props.title, scene.props.subtitle].filter((x): x is string => Boolean(x));
    case "BulletReveal":
      return scene.props.bullets.map((b) => b.text);
    case "KeywordHighlight":
      return [scene.props.phrase, ...scene.props.keywords];
    case "ProcessSteps":
      return scene.props.steps.map((s) => (s.detail ? `${s.label}: ${s.detail}` : s.label));
    case "CycleDiagram":
      return [scene.props.center, ...scene.props.stages.map((s) => s.label)].filter((x): x is string => Boolean(x));
    case "LabeledDiagram":
      return [scene.props.subject.label, ...scene.props.labels.map((l) => l.text)];
    case "ParticleProcess":
      return [scene.props.from.label, scene.props.particleLabel, scene.props.to.label].filter((x): x is string => Boolean(x));
    case "SummaryCard":
      return scene.props.points;
  }
}

export function estimateSeconds(plan: ScenePlan) {
  const words = plan.scenes.reduce((n, s) => n + s.narration.split(/\s+/).filter(Boolean).length, 0);
  return Math.round((words / WORDS_PER_MINUTE) * 60);
}

/** `editId`: the explainer's id when the person may edit scenes now. */
export function Storyboard({ plan, editId }: { plan: ScenePlan; editId?: string }) {
  return (
    <ol className="flex flex-col gap-4">
      {plan.scenes.map((scene, i) => (
        <li key={scene.id} className="grid gap-4 rounded-md border border-line bg-surface p-5 sm:grid-cols-[72px_1fr] sm:p-6">
          <div className="flex items-baseline gap-3 sm:flex-col sm:gap-1">
            <span className="font-display text-4xl leading-none text-primary">{String(i + 1).padStart(2, "0")}</span>
            <span className="font-mono text-[11px] uppercase tracking-[0.1em] text-cool">{KIND[scene.component]}</span>
          </div>
          <div className="flex min-w-0 flex-col gap-3 [overflow-wrap:anywhere]">
            {scene.onScreenText && <p className="font-display text-2xl uppercase leading-none">{scene.onScreenText}</p>}
            <p className="text-[17px] leading-relaxed">{scene.narration}</p>
            {visualSummary(scene).length > 0 && (
              <ul className="flex flex-wrap gap-2" aria-label="On screen">
                {visualSummary(scene).map((v, j) => (
                  <li key={j} className="rounded-full bg-raised px-3 py-1 text-[13px] text-muted">
                    {v}
                  </li>
                ))}
              </ul>
            )}
            {scene.factCheck && (
              <p className="rounded-md border border-warning/60 px-3 py-2 text-[14px] text-muted">
                <span className="font-semibold text-warning">Double-check: </span>
                {scene.factCheck}
              </p>
            )}
            {editId && (
              <SceneEditor
                id={editId}
                sceneId={scene.id}
                narration={scene.narration}
                onScreenText={scene.onScreenText}
                hasHeadline={scene.component !== "TitleCard"}
              />
            )}
          </div>
        </li>
      ))}
    </ol>
  );
}
