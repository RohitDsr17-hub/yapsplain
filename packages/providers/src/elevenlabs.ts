import type { ScenePlan } from "@yap/scene-schema";
import {
  alignmentToWords,
  type CharAlignment,
  type SceneVoice,
} from "@yap/timing";

/** Retry busy (429/5xx) answers and dropped connections with growing waits: 2, 4, 8 s. */
async function fetchWithRetry(
  url: string,
  init: RequestInit,
  tries = 4,
): Promise<Response> {
  for (let i = 1; ; i++) {
    try {
      const res = await fetch(url, {
        ...init,
        signal: AbortSignal.timeout(120_000),
      });
      if (
        res.ok ||
        i >= tries ||
        ![429, 500, 502, 503, 504].includes(res.status)
      )
        return res;
      console.warn(`[elevenlabs] answered ${res.status}, retrying`);
    } catch (e) {
      if (i >= tries) throw e;
      console.warn(`[elevenlabs] ${(e as Error).message}, retrying`);
    }
    await new Promise((r) => setTimeout(r, 2 ** i * 1000));
  }
}

export const ELEVEN_MODEL =
  process.env.ELEVENLABS_MODEL ?? "eleven_multilingual_v2";
const API = "https://api.elevenlabs.io/v1";

export interface VoiceClip extends SceneVoice {
  audio: Buffer;
  alignment: CharAlignment;
  characters: number;
}

/** Length of an MP3 from its last aligned character, plus a small tail. */
const clipSeconds = (a: CharAlignment) =>
  (a.character_end_times_seconds.at(-1) ?? 0) + 0.15;

export async function voiceScene(opts: {
  text: string;
  voiceId: string;
  previousText?: string;
  nextText?: string;
  speed?: number;
  apiKey?: string;
}): Promise<{ audio: Buffer; alignment: CharAlignment }> {
  const apiKey = opts.apiKey ?? process.env.ELEVENLABS_API_KEY;
  if (!apiKey) throw new Error("ELEVENLABS_API_KEY is not set");
  const res = await fetchWithRetry(
    `${API}/text-to-speech/${opts.voiceId}/with-timestamps?output_format=mp3_44100_128`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json", "xi-api-key": apiKey },
      body: JSON.stringify({
        text: opts.text,
        model_id: ELEVEN_MODEL,
        previous_text: opts.previousText,
        next_text: opts.nextText,
        voice_settings: {
          stability: 0.5,
          similarity_boost: 0.75,
          style: 0,
          use_speaker_boost: true,
          speed: opts.speed ?? 1,
        },
      }),
    },
  );
  if (!res.ok)
    throw new Error(
      `ElevenLabs ${res.status}: ${(await res.text()).slice(0, 500)}`,
    );
  const body = (await res.json()) as {
    audio_base64: string;
    alignment: CharAlignment | null;
  };
  if (!body.alignment) throw new Error("ElevenLabs returned no alignment");
  return {
    audio: Buffer.from(body.audio_base64, "base64"),
    alignment: body.alignment,
  };
}

/** One TTS call per scene, with neighbouring narration as context so intonation flows. */
export async function voicePlan(
  plan: ScenePlan,
  voiceId: string,
  opts: { speed?: number } = {},
): Promise<VoiceClip[]> {
  const clips: VoiceClip[] = [];
  for (const [i, scene] of plan.scenes.entries()) {
    const { audio, alignment } = await voiceScene({
      text: scene.narration,
      voiceId,
      previousText: plan.scenes[i - 1]?.narration,
      nextText: plan.scenes[i + 1]?.narration,
      speed: opts.speed,
    });
    clips.push({
      sceneId: scene.id,
      audio,
      alignment,
      words: alignmentToWords(alignment),
      audioSeconds: clipSeconds(alignment),
      characters: scene.narration.length,
    });
  }
  return clips;
}

/** Search the shared voice library, e.g. Indian English voices. */
export async function findVoices(
  query: { accent?: string; gender?: string; search?: string },
  apiKey = process.env.ELEVENLABS_API_KEY,
) {
  if (!apiKey) throw new Error("ELEVENLABS_API_KEY is not set");
  const p = new URLSearchParams({
    page_size: "30",
    language: "en",
    ...(query as Record<string, string>),
  });
  const res = await fetch(`${API}/shared-voices?${p}`, {
    headers: { "xi-api-key": apiKey },
  });
  if (!res.ok)
    throw new Error(
      `ElevenLabs ${res.status}: ${(await res.text()).slice(0, 300)}`,
    );
  return ((await res.json()) as any).voices as {
    voice_id: string;
    name: string;
    accent: string;
    gender: string;
    description: string;
    preview_url: string;
  }[];
}
