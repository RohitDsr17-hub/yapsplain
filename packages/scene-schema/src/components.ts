import { z } from "zod";
import { ICON_NAMES } from "./icons";

export const Icon = z.enum(ICON_NAMES);

const shortText = (max: number) => z.string().trim().min(1).max(max);

/**
 * Everything about a component except how it draws: its props, the cue actions it
 * understands, and the guide that goes into the Gemini prompt. React lives in @yap/components.
 */
export interface ComponentSpec<P = unknown> {
  name: string;
  propsSchema: z.ZodType<P>;
  cueActions: readonly string[];
  /** How many targets (bullets, steps, stages...) a cue can address. */
  targetsFor?: (props: P) => number;
  llmGuide: { whenToUse: string; example: P };
  minSeconds: number;
  needsImage: boolean;
}

const spec = <S extends z.ZodType>(
  s: ComponentSpec<z.infer<S>> & { propsSchema: S },
) => s;

// 1. TitleCard: opening scene.
export const TitleCardProps = z.object({
  title: shortText(48),
  subtitle: shortText(80).optional(),
  icon: Icon,
});
export const TitleCard = spec({
  name: "TitleCard",
  propsSchema: TitleCardProps,
  cueActions: ["showSubtitle"],
  llmGuide: {
    whenToUse:
      "First scene only. Big title with one icon; subtitle appears on its cue.",
    example: {
      title: "How the water cycle works",
      subtitle: "Where every raindrop comes from",
      icon: "Drop",
    },
  },
  minSeconds: 3,
  needsImage: false,
});

// 2. BulletReveal: a short list that builds up item by item.
export const BulletRevealProps = z.object({
  bullets: z
    .array(z.object({ text: shortText(48), icon: Icon }))
    .min(2)
    .max(5),
});
export const BulletReveal = spec({
  name: "BulletReveal",
  propsSchema: BulletRevealProps,
  cueActions: ["revealBullet", "highlightBullet"],
  targetsFor: (p) => p.bullets.length,
  llmGuide: {
    whenToUse:
      "A list of 2 to 5 short points, each revealed as it is spoken. Safe default.",
    example: {
      bullets: [
        { text: "Oceans hold most water", icon: "Waves" },
        { text: "Ice caps store some", icon: "Snowflake" },
        { text: "Rivers and lakes the rest", icon: "Drop" },
      ],
    },
  },
  minSeconds: 4,
  needsImage: false,
});

// 3. KeywordHighlight: kinetic sentence with key words that light up.
export const KeywordHighlightProps = z.object({
  phrase: shortText(70),
  keywords: z.array(shortText(24)).min(1).max(3),
  icon: Icon.optional(),
});
export const KeywordHighlight = spec({
  name: "KeywordHighlight",
  propsSchema: KeywordHighlightProps,
  cueActions: ["highlightKeyword"],
  targetsFor: (p) => p.keywords.length,
  llmGuide: {
    whenToUse:
      "One key idea as big kinetic text (3 to 10 words). keywords must be words from phrase; each lights up on its cue.",
    example: {
      phrase: "Water never disappears, it only moves",
      keywords: ["never", "moves"],
      icon: "ArrowsClockwise",
    },
  },
  minSeconds: 3,
  needsImage: false,
});

// 4. ProcessSteps: a vertical flow of steps joined by arrows.
export const ProcessStepsProps = z.object({
  steps: z
    .array(
      z.object({
        label: shortText(28),
        detail: shortText(48).optional(),
        icon: Icon,
      }),
    )
    .min(2)
    .max(5),
});
export const ProcessSteps = spec({
  name: "ProcessSteps",
  propsSchema: ProcessStepsProps,
  cueActions: ["revealStep", "highlightStep"],
  targetsFor: (p) => p.steps.length,
  llmGuide: {
    whenToUse:
      "A linear sequence of 2 to 5 steps (A then B then C) that builds as each step is named.",
    example: {
      steps: [
        { label: "Vapour rises", icon: "Wind" },
        {
          label: "Air cools",
          detail: "Higher up it is colder",
          icon: "ThermometerCold",
        },
        { label: "Droplets form", icon: "Drop" },
      ],
    },
  },
  minSeconds: 5,
  needsImage: false,
});

// 5. CycleDiagram: stages around a loop.
export const CycleDiagramProps = z.object({
  center: shortText(24).optional(),
  stages: z
    .array(z.object({ label: shortText(20), icon: Icon }))
    .min(3)
    .max(6),
});
export const CycleDiagram = spec({
  name: "CycleDiagram",
  propsSchema: CycleDiagramProps,
  cueActions: ["revealStage", "activateStage", "completeLoop"],
  targetsFor: (p) => p.stages.length,
  llmGuide: {
    whenToUse:
      "A process that repeats in a loop (3 to 6 stages). Stages appear around a circle; completeLoop spins the arrows once all are shown.",
    example: {
      center: "Water cycle",
      stages: [
        { label: "Evaporation", icon: "Sun" },
        { label: "Condensation", icon: "Cloud" },
        { label: "Precipitation", icon: "CloudRain" },
        { label: "Collection", icon: "Waves" },
      ],
    },
  },
  minSeconds: 6,
  needsImage: false,
});

// 6. LabeledDiagram: a central subject with call-out labels.
export const LabelPosition = z.enum([
  "topLeft",
  "topRight",
  "left",
  "right",
  "bottomLeft",
  "bottomRight",
]);
export const LabeledDiagramProps = z.object({
  subject: z.object({ label: shortText(24), icon: Icon }),
  labels: z
    .array(
      z.object({
        text: shortText(24),
        icon: Icon.optional(),
        position: LabelPosition,
      }),
    )
    .min(2)
    .max(6),
});
export const LabeledDiagram = spec({
  name: "LabeledDiagram",
  propsSchema: LabeledDiagramProps,
  cueActions: ["revealLabel"],
  targetsFor: (p) => p.labels.length,
  llmGuide: {
    whenToUse:
      "Parts or features of one thing: a big central icon with 2 to 6 labels around it, each drawn in on its cue. Use each position once.",
    example: {
      subject: { label: "A cloud", icon: "Cloud" },
      labels: [
        { text: "Tiny droplets", icon: "Drop", position: "topLeft" },
        { text: "Dust specks", position: "topRight" },
        { text: "Cool air", icon: "ThermometerCold", position: "bottomLeft" },
      ],
    },
  },
  minSeconds: 5,
  needsImage: false,
});

// 7. ParticleProcess: particles moving from a source to a destination.
export const ParticleProcessProps = z.object({
  from: z.object({ label: shortText(20), icon: Icon }),
  to: z.object({ label: shortText(20), icon: Icon }),
  particle: z.enum(["water", "vapour", "heat", "energy", "gas", "dots"]),
  direction: z.enum(["up", "down", "right"]),
  particleLabel: shortText(24).optional(),
});
export const ParticleProcess = spec({
  name: "ParticleProcess",
  propsSchema: ParticleProcessProps,
  cueActions: ["start", "speedUp", "showLabel", "arrive"],
  llmGuide: {
    whenToUse:
      "Something physically moving or changing state: particles flow from 'from' to 'to' (rising vapour, falling rain, heat flowing). start begins the flow, speedUp makes it faster, arrive lights up the destination.",
    example: {
      from: { label: "Ocean", icon: "Waves" },
      to: { label: "Sky", icon: "Cloud" },
      particle: "vapour",
      direction: "up",
      particleLabel: "Water vapour",
    },
  },
  minSeconds: 4,
  needsImage: false,
});

// 8. SummaryCard: recap at the end.
export const SummaryCardProps = z.object({
  points: z.array(shortText(40)).min(2).max(4),
  icon: Icon,
});
export const SummaryCard = spec({
  name: "SummaryCard",
  propsSchema: SummaryCardProps,
  cueActions: ["revealPoint"],
  targetsFor: (p) => p.points.length,
  llmGuide: {
    whenToUse: "Last scene: a recap card with 2 to 4 ticked points.",
    example: {
      points: [
        "Sun heats water",
        "Vapour forms clouds",
        "Rain refills the land",
      ],
      icon: "ArrowsClockwise",
    },
  },
  minSeconds: 4,
  needsImage: false,
});

export const COMPONENT_SPECS = [
  TitleCard,
  BulletReveal,
  KeywordHighlight,
  ProcessSteps,
  CycleDiagram,
  LabeledDiagram,
  ParticleProcess,
  SummaryCard,
] as const;

export type ComponentName = (typeof COMPONENT_SPECS)[number]["name"];
export const specByName = (name: string): ComponentSpec<any> | undefined =>
  COMPONENT_SPECS.find((s) => s.name === name) as
    | ComponentSpec<any>
    | undefined;
