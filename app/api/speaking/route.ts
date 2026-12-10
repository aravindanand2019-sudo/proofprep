// GET ?shift=n: today's speaking topic (+ recent attempts). POST: score a spoken answer.
import { z } from "zod";
import { SpeakingModeSchema } from "@/lib/schemas";
import { parseBody, withUser } from "@/lib/server/api";
import { recentSpeaking, scoreSpeaking, topicOfTheDay } from "@/lib/server/speaking";

const Body = z.object({
  topicId: z.string().max(60),
  transcript: z.string().min(1).max(8000),
  durationSec: z.number().positive().max(900).nullable(),
  mode: SpeakingModeSchema,
});

export async function GET(request: Request) {
  return withUser(async (uid) => {
    const shift = Number(new URL(request.url).searchParams.get("shift") ?? 0);
    const topic = topicOfTheDay(uid, Number.isFinite(shift) ? Math.abs(Math.trunc(shift)) : 0);
    return { topic, recent: await recentSpeaking(uid) };
  });
}

export async function POST(request: Request) {
  return withUser(async (uid) => scoreSpeaking(uid, await parseBody(request, Body)));
}
