// Senior interview experiences: submit (4th year / alumni), moderate, and build insights (P10).
import {
  createExperience,
  deleteInsight,
  getCompanies,
  getUserDoc,
  listExperiences,
  saveInsight,
} from "@/lib/data";
import {
  companyKeyFor,
  P10InsightOutputSchema,
  ROUND_KIND_LABELS,
  SENIOR_YEARS,
  type Experience,
  type ExperienceInput,
  type Insight,
  type WithId,
} from "@/lib/schemas";
import { HttpError } from "./api";
import { tryLlm } from "./llm";

export async function submitExperience(uid: string, input: ExperienceInput): Promise<string> {
  const user = await getUserDoc(uid);
  const year = user?.profile.yearOfStudy;
  if (!user || !year || !SENIOR_YEARS.includes(year)) {
    throw new HttpError(
      403,
      "Only 4th-year and placed students can share interview experiences. Set your year in Personal Details.",
    );
  }
  const { companyId } = input;
  let { companyName } = input;
  if (companyId) {
    const company = (await getCompanies()).find((c) => c.id === companyId);
    if (!company) throw new HttpError(400, "Unknown company.");
    companyName = company.name;
  }
  return createExperience({
    ...input,
    companyId,
    companyName,
    companyKey: companyKeyFor(companyId, companyName),
    uid,
    authorName: user.name,
    authorYear: year,
    status: "pending",
    createdAt: new Date(),
  });
}

/** Code-only insight used when the AI is unavailable: rounds and questions as shared. */
function fallbackInsight(items: WithId<Experience>[]): Omit<Insight, "companyName" | "updatedAt"> {
  const first = items[0];
  return {
    summary: `Based on ${items.length} shared experience${items.length === 1 ? "" : "s"}. AI summary unavailable; questions are listed as seniors shared them.`,
    roundPattern: (first?.rounds ?? []).map((r) => `${r.name} (${ROUND_KIND_LABELS[r.kind]})`),
    topTopics: [],
    sampleQuestions: items
      .flatMap((e) => e.rounds.flatMap((r) => r.questions.map((q) => ({ question: q, round: r.name }))))
      .slice(0, 10),
    tips: items.map((e) => e.tips).filter(Boolean).slice(0, 5),
    basedOn: items.length,
    generatedBy: "fallback",
  };
}

/** Rebuilds insights/{companyKey} from its approved experiences. Never throws on AI failure. */
export async function rebuildInsight(companyKey: string): Promise<void> {
  const approved = await listExperiences({ status: "approved", companyKey });
  if (approved.length === 0) {
    await deleteInsight(companyKey);
    return;
  }
  const companyName = approved[0]?.companyName ?? companyKey;
  const ai = await tryLlm(
    "p10-insights",
    {
      companyName,
      experiences: approved.map((e) => ({
        role: e.role,
        driveMonth: e.driveMonth,
        difficulty: e.difficulty,
        outcome: e.outcome,
        rounds: e.rounds,
        tips: e.tips,
      })),
    },
    P10InsightOutputSchema,
  );
  const body = ai.ok
    ? { ...ai.data, basedOn: approved.length, generatedBy: "ai" as const }
    : fallbackInsight(approved);
  await saveInsight(companyKey, { ...body, companyName, updatedAt: new Date() });
}

/** Public view of an experience: no uid, and no name when posted anonymously. */
export function publicExperience(e: WithId<Experience>) {
  return {
    id: e.id,
    companyName: e.companyName,
    role: e.role,
    driveMonth: e.driveMonth,
    rounds: e.rounds,
    difficulty: e.difficulty,
    outcome: e.outcome,
    tips: e.tips,
    author: e.anonymous ? "A senior" : e.authorName,
    authorYear: e.authorYear,
    createdAt: e.createdAt.toISOString(),
  };
}
export type PublicExperience = ReturnType<typeof publicExperience>;
