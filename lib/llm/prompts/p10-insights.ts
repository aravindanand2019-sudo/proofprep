// P10 Senior insights. v1. Approved interview experiences for one company → a summary juniors
// can prepare from. Output: P10InsightOutputSchema.
import type { RenderedPrompt } from "../types.ts";
import { block, text, UNTRUSTED } from "./shared.ts";

export type P10Input = {
  companyName: string;
  experiences: Array<{
    role: string;
    driveMonth: string;
    difficulty: number;
    outcome: string;
    rounds: Array<{ name: string; kind: string; questions: string[]; notes: string }>;
    tips: string;
  }>;
};

const SYSTEM = `You help Indian engineering students prepare for campus placements using interview experiences shared by their seniors.
From ONLY the experiences given, for this one company produce:
- summary: 2–3 sentences on what the process looks like and what it rewards.
- roundPattern: the usual order of rounds, one short line each (e.g. "Online aptitude test, 60 min").
- topTopics: up to 8 topics that recur across questions, with how many questions mention each (mentions ≥ 1), most frequent first.
- sampleQuestions: up to 10 representative questions copied faithfully (fix only spelling), each with the round it came from. Prefer variety.
- tips: up to 5 concrete tips drawn from the seniors' tips and outcomes.
Never invent questions, rounds or facts that are not in the data. Never include names, emails or phone numbers.
${UNTRUSTED}`;

export function p10Insights(input: P10Input): RenderedPrompt {
  return text(
    SYSTEM,
    block("company", input.companyName),
    block("experiences", input.experiences.slice(0, 40)),
  );
}
