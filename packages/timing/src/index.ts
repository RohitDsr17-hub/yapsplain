import {
  normalizeWord,
  specByName,
  type CaptionPhrase,
  type RenderInput,
  type RenderScene,
  type ResolvedCue,
  type Scene,
  type ScenePlan,
  type ThemeName,
} from "@yap/scene-schema";

export const FPS = 30;
/** Motion starts this many frames before the word, so it lands as the word is heard. */
export const CUE_LEAD_FRAMES = 2;

/** ElevenLabs "with timestamps" alignment object. */
export interface CharAlignment {
  characters: string[];
  character_start_times_seconds: number[];
  character_end_times_seconds: number[];
}

export interface TimedWord {
  /** As spoken/displayed, with punctuation. */
  text: string;
  norm: string;
  start: number;
  end: number;
}

/** Step 2 of the design doc: characters to words. */
export function alignmentToWords(a: CharAlignment): TimedWord[] {
  const words: TimedWord[] = [];
  let cur: { text: string; start: number; end: number } | null = null;
  a.characters.forEach((ch, i) => {
    if (/\s/.test(ch)) {
      if (cur) words.push({ ...cur, norm: normalizeWord(cur.text) });
      cur = null;
      return;
    }
    const s = a.character_start_times_seconds[i];
    const e = a.character_end_times_seconds[i];
    if (!cur) cur = { text: ch, start: s, end: e };
    else {
      cur.text += ch;
      cur.end = e;
    }
  });
  if (cur) words.push({ ...(cur as { text: string; start: number; end: number }), norm: normalizeWord((cur as { text: string }).text) });
  return words.filter((w) => w.norm.length > 0 || /\S/.test(w.text));
}

/**
 * A stand-in for real voice timing, used for silent previews before a voice exists:
 * speaks at `wpm`, longer words take longer, and sentence ends add a short pause.
 */
export function estimatedWords(narration: string, wpm = 150): TimedWord[] {
  const raw = narration.split(/\s+/).filter(Boolean);
  const avgWord = 60 / wpm;
  const totalChars = raw.reduce((n, w) => n + w.length + 3, 0);
  const total = avgWord * raw.length;
  let t = 0.05;
  return raw.map((text) => {
    const d = (total * (text.length + 3)) / totalChars;
    const w: TimedWord = { text, norm: normalizeWord(text), start: t, end: t + d * 0.92 };
    t += d + (/[.!?]$/.test(text) ? 0.25 : /[,;:]$/.test(text) ? 0.1 : 0);
    return w;
  });
}

const NUMBER_WORDS: Record<string, string> = {
  "0": "zero", "1": "one", "2": "two", "3": "three", "4": "four", "5": "five", "6": "six", "7": "seven",
  "8": "eight", "9": "nine", "10": "ten", "11": "eleven", "12": "twelve", "20": "twenty", "100": "hundred",
};
const forms = (w: string) => {
  const n = normalizeWord(w);
  const out = new Set([n, n.replace(/'s$/, ""), n.replace(/s$/, "")]);
  if (NUMBER_WORDS[n]) out.add(NUMBER_WORDS[n]);
  for (const [d, word] of Object.entries(NUMBER_WORDS)) if (word === n) out.add(d);
  return out;
};

/** Step 3: cues to frames. Frames are relative to the scene's start. */
export function resolveCues(scene: Scene, words: TimedWord[], fps = FPS) {
  const warnings: string[] = [];
  const cues: ResolvedCue[] = [];
  const toFrame = (sec: number) => Math.max(0, Math.round(sec * fps) - CUE_LEAD_FRAMES);
  for (const cue of scene.cues) {
    const want = normalizeWord(cue.onWord);
    const occurrence = cue.occurrence ?? 1;
    let hits = words.filter((w) => w.norm === want);
    if (hits.length < occurrence) {
      const wantForms = forms(cue.onWord);
      hits = words.filter((w) => [...forms(w.text)].some((f) => wantForms.has(f)));
    }
    let word = hits[occurrence - 1] ?? hits[0];
    if (!word) {
      warnings.push(`Cue "${cue.onWord}" (${cue.action}) not heard; moved to scene start.`);
      cues.push({ frame: 0, action: cue.action, target: cue.target });
      continue;
    }
    cues.push({ frame: toFrame(word.start), action: cue.action, target: cue.target });
  }
  cues.sort((a, b) => a.frame - b.frame);
  return { cues, warnings };
}

/** Step 5: group words into caption phrases (max 6 words or 1.5 s, break at sentence ends). */
export function buildCaptions(words: TimedWord[], offsetFrame: number, sceneEndFrame: number, fps = FPS): CaptionPhrase[] {
  const groups: TimedWord[][] = [];
  let cur: TimedWord[] = [];
  for (const w of words) {
    if (cur.length && (cur.length >= 6 || w.end - cur[0].start > 1.5)) {
      groups.push(cur);
      cur = [];
    }
    cur.push(w);
    if (/[.!?;:]$/.test(w.text) || (/,$/.test(w.text) && cur.length >= 3)) {
      groups.push(cur);
      cur = [];
    }
  }
  if (cur.length) groups.push(cur);
  const f = (s: number) => offsetFrame + Math.round(s * fps);
  return groups.map((g, i) => {
    const next = groups[i + 1];
    const end = next ? f(next[0].start) : Math.min(sceneEndFrame, f(g[g.length - 1].end) + 12);
    return {
      text: g.map((w) => w.text).join(" "),
      startFrame: f(g[0].start),
      endFrame: Math.max(end, f(g[0].start) + 1),
      words: g.map((w) => ({ text: w.text, startFrame: f(w.start), endFrame: f(w.end) })),
    };
  });
}

export interface SceneVoice {
  sceneId: string;
  words: TimedWord[];
  /** Length of the voice clip in seconds. */
  audioSeconds: number;
  audioSrc?: string;
}

export interface BuildOptions {
  theme: ThemeName;
  libraryVersion: string;
  /** Pause after each scene's voice, seconds (design doc: 0.25 default, up to 0.5). */
  pauseSeconds?: number;
  musicSrc?: string;
}

/** Step 4 + 5: place scenes back to back and produce the render input Remotion reads. */
export function buildRenderInput(plan: ScenePlan, voices: SceneVoice[], opts: BuildOptions): RenderInput {
  const pause = opts.pauseSeconds ?? 0.25;
  let at = 0;
  const scenes: RenderScene[] = [];
  const captions: CaptionPhrase[] = [];
  for (const scene of plan.scenes) {
    const v = voices.find((x) => x.sceneId === scene.id);
    if (!v) throw new Error(`No voice for scene ${scene.id}`);
    const spec = specByName(scene.component)!;
    const seconds = Math.max(spec.minSeconds, v.audioSeconds + pause);
    const durationInFrames = Math.round(seconds * FPS);
    const { cues, warnings } = resolveCues(scene, v.words);
    scenes.push({ scene, startFrame: at, durationInFrames, audioSrc: v.audioSrc, cues, cueWarnings: warnings });
    captions.push(...buildCaptions(v.words, at, at + durationInFrames));
    at += durationInFrames;
  }
  return {
    title: plan.title,
    fps: FPS,
    width: 1080,
    height: 1920,
    theme: opts.theme,
    libraryVersion: opts.libraryVersion,
    durationInFrames: at,
    scenes,
    captions,
    musicSrc: opts.musicSrc,
  };
}

/** Silent preview input: estimated timing, no audio. Used for stills and before keys exist. */
export function buildPreviewInput(plan: ScenePlan, opts: BuildOptions): RenderInput {
  const voices = plan.scenes.map((s) => {
    const words = estimatedWords(s.narration);
    return { sceneId: s.id, words, audioSeconds: (words[words.length - 1]?.end ?? 1) + 0.1 };
  });
  return buildRenderInput(plan, voices, opts);
}
