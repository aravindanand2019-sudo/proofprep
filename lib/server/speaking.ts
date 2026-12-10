// Speaking practice: topic of the day, scoring (P8 + heuristic fallback), transcription (P-TRANSCRIBE).
import { speakingTopics, type SpeakingTopic } from "@/data/seed/speakingTopics";
import { getCommAttempts, saveCommAttempts } from "@/lib/data";
import { commMetrics, heuristicCommScore } from "@/lib/engine/comm";
import { istDate } from "@/lib/engine/streak";
import {
  commOverall,
  P8CommScorerOutputSchema,
  PTranscribeOutputSchema,
  type CommAttempt,
  type SpeakingMode,
} from "@/lib/schemas";
import { HttpError } from "./api";
import { llmSupportsMedia, tryLlm } from "./llm";
import { recordSnapshots } from "./readiness";
import { safeRecordPractice, streakView } from "./streak";

export const MAX_UPLOAD_BYTES = 4 * 1024 * 1024; // under Vercel's 4.5 MB request limit

function hash(text: string): number {
  let h = 2166136261;
  for (const ch of text) h = Math.imul(h ^ ch.charCodeAt(0), 16777619) >>> 0;
  return h;
}

export function topicById(id: string): SpeakingTopic | undefined {
  return speakingTopics.find((t) => t.id === id);
}

/** Same topic all day for a user; `shift` moves to the next one ("different topic"). */
export function topicOfTheDay(uid: string, shift = 0, now = new Date()): SpeakingTopic {
  const base = hash(`${uid}:${istDate(now)}`);
  const topic = speakingTopics[(base + shift) % speakingTopics.length];
  if (!topic) throw new Error("No speaking topics");
  return topic;
}

export async function scoreSpeaking(
  uid: string,
  input: { topicId: string; transcript: string; durationSec: number | null; mode: SpeakingMode },
) {
  const topic = topicById(input.topicId);
  if (!topic) throw new HttpError(404, "Unknown topic.");
  const transcript = input.transcript.trim();
  const metrics = commMetrics(transcript, input.durationSec);
  if (metrics.wordCount < 15) {
    throw new HttpError(400, "Speak for a little longer: we need at least 15 words to score it.");
  }

  const ai = await tryLlm(
    "p8-comm-scorer",
    {
      prompt: topic.text,
      kind: topic.kind,
      transcript,
      targetDurationSec: topic.targetDurationSec,
      metrics: {
        wordCount: metrics.wordCount,
        durationSec: metrics.durationSec,
        wpm: metrics.wpm,
        fillerCount: metrics.fillerCount,
      },
    },
    P8CommScorerOutputSchema,
  );
  const scored = ai.ok
    ? ai.data
    : {
        ...heuristicCommScore(transcript, topic.kind, topic.targetDurationSec, metrics),
        restructured: "",
      };

  const attempt: CommAttempt = {
    promptId: topic.id,
    promptText: topic.text,
    source: "speaking",
    mode: input.mode,
    transcript,
    durationSec: metrics.durationSec ?? (metrics.wordCount / 130) * 60,
    wpm: metrics.wpm ?? 130,
    fillerCount: metrics.fillerCount,
    fillers: metrics.fillers,
    scores: scored.scores,
    overall: commOverall(scored.scores),
    structureDetected: scored.structureDetected,
    missingParts: scored.missingParts,
    restructured: scored.restructured,
    tips: scored.tips,
    createdAt: new Date(),
  };
  const [attemptId] = await saveCommAttempts(uid, [attempt]);
  const [streak] = await Promise.all([
    safeRecordPractice(uid),
    recordSnapshots(uid, "practice").catch((e: unknown) => console.error(e)),
  ]);
  return {
    attemptId,
    attempt: { ...attempt, createdAt: attempt.createdAt.toISOString() },
    scoredBy: ai.ok ? ("ai" as const) : ("heuristic" as const),
    aiNote: ai.ok ? null : ai.error,
    streak: streak ? streakView(streak) : null,
  };
}

export async function recentSpeaking(uid: string, limit = 5) {
  const attempts = await getCommAttempts(uid, 50);
  return attempts
    .filter((a) => a.source === "speaking")
    .slice(0, limit)
    .map((a) => ({
      id: a.id,
      topic: a.promptText ?? a.promptId,
      overall: a.overall,
      wpm: a.wpm,
      fillerCount: a.fillerCount,
      mode: a.mode ?? "audio",
      createdAt: a.createdAt.toISOString(),
    }));
}

export async function transcribe(file: File, topicId: string): Promise<string> {
  if (!llmSupportsMedia()) {
    throw new HttpError(
      503,
      "Transcribing uploaded files needs the Gemini AI provider, which isn't enabled on this server. Record in the browser instead (Chrome or Edge), or type your answer.",
    );
  }
  if (file.size > MAX_UPLOAD_BYTES) throw new HttpError(400, "The recording must be under 4 MB.");
  const mimeType = (file.type || "").split(";")[0] ?? "";
  if (!/^(audio|video)\//.test(mimeType)) throw new HttpError(400, "Upload an audio or video file.");
  const topic = topicById(topicId);
  const ai = await tryLlm(
    "p-transcribe",
    {
      mimeType,
      base64: Buffer.from(await file.arrayBuffer()).toString("base64"),
      topic: topic?.text ?? "a general topic",
    },
    PTranscribeOutputSchema,
    { model: "fast" },
  );
  if (!ai.ok) throw new HttpError(503, ai.error);
  if (!ai.data.transcript.trim()) throw new HttpError(422, "We couldn't hear any speech in that recording.");
  return ai.data.transcript;
}
