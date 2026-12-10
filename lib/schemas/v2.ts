// v2 shapes: roles/admins, senior interview experiences, insights, streaks, speaking.
import { z } from "zod";
import { CountSchema, TimestampSchema } from "./common.ts";

// ---------- Year of study (profile.yearOfStudy) ----------
export const YearOfStudySchema = z.enum(["1", "2", "3", "4", "alumni"]);
export type YearOfStudy = z.infer<typeof YearOfStudySchema>;
export const YEAR_LABELS: Record<YearOfStudy, string> = {
  "1": "1st year",
  "2": "2nd year",
  "3": "3rd year",
  "4": "4th year",
  alumni: "Placed / alumni",
};
/** Years allowed to share interview experiences. */
export const SENIOR_YEARS: readonly YearOfStudy[] = ["4", "alumni"];

// ---------- Roles ----------
export const RoleSchema = z.enum(["superadmin", "admin", "user"]);
export type Role = z.infer<typeof RoleSchema>;

// admins/{lowercased email}
export const AdminDocSchema = z.object({
  email: z.email(),
  addedBy: z.string(),
  addedAt: TimestampSchema,
});
export type AdminDoc = z.infer<typeof AdminDocSchema>;

// adminAudit/{id}
export const AdminAuditSchema = z.object({
  actorEmail: z.string(),
  action: z.enum(["add_admin", "remove_admin", "approve_experience", "reject_experience"]),
  target: z.string(),
  at: TimestampSchema,
});
export type AdminAudit = z.infer<typeof AdminAuditSchema>;

// ---------- Streak (users/{uid}.streak) ----------
export const StreakSchema = z.object({
  current: CountSchema,
  longest: CountSchema,
  /** YYYY-MM-DD in Asia/Kolkata. */
  lastDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  /** Distinct practice days, newest last, at most 30. */
  recentDays: z.array(z.string()),
});
export type Streak = z.infer<typeof StreakSchema>;

// ---------- Senior interview experiences ----------
export const RoundKindSchema = z.enum(["aptitude", "coding", "technical", "hr", "gd", "other"]);
export type RoundKind = z.infer<typeof RoundKindSchema>;
export const ROUND_KIND_LABELS: Record<RoundKind, string> = {
  aptitude: "Aptitude test",
  coding: "Coding round",
  technical: "Technical interview",
  hr: "HR interview",
  gd: "Group discussion",
  other: "Other",
};

export const ExperienceRoundSchema = z.object({
  name: z.string().trim().min(1).max(80),
  kind: RoundKindSchema,
  questions: z.array(z.string().trim().min(1).max(500)).min(1).max(20),
  notes: z.string().trim().max(1000).default(""),
});
export type ExperienceRound = z.infer<typeof ExperienceRoundSchema>;

export const ExperienceStatusSchema = z.enum(["pending", "approved", "rejected"]);
export type ExperienceStatus = z.infer<typeof ExperienceStatusSchema>;
export const ExperienceOutcomeSchema = z.enum(["selected", "rejected", "waiting"]);

/** Fields a senior submits. */
export const ExperienceInputSchema = z.object({
  companyId: z.string().max(60).nullable(),
  companyName: z.string().trim().min(2).max(80),
  role: z.string().trim().min(2).max(80),
  driveMonth: z.string().regex(/^\d{4}-\d{2}$/, "Pick a month"),
  rounds: z.array(ExperienceRoundSchema).min(1).max(8),
  difficulty: z.number().int().min(1).max(5),
  outcome: ExperienceOutcomeSchema,
  tips: z.string().trim().max(2000).default(""),
  anonymous: z.boolean(),
});
export type ExperienceInput = z.infer<typeof ExperienceInputSchema>;

// experiences/{id}
export const ExperienceSchema = ExperienceInputSchema.extend({
  /** Lowercased company slug; groups catalog and free-text names together. */
  companyKey: z.string().min(1),
  uid: z.string(),
  authorName: z.string(),
  authorYear: YearOfStudySchema,
  status: ExperienceStatusSchema,
  createdAt: TimestampSchema,
  reviewedBy: z.string().optional(),
  reviewedAt: TimestampSchema.optional(),
});
export type Experience = z.infer<typeof ExperienceSchema>;

// P10 output and insights/{companyKey}
export const P10InsightOutputSchema = z.object({
  summary: z.string(),
  roundPattern: z.array(z.string()),
  topTopics: z.array(z.object({ topic: z.string(), mentions: z.number().int().min(1) })),
  sampleQuestions: z.array(z.object({ question: z.string(), round: z.string() })),
  tips: z.array(z.string()),
});
export type P10InsightOutput = z.infer<typeof P10InsightOutputSchema>;

export const InsightSchema = P10InsightOutputSchema.extend({
  companyName: z.string(),
  basedOn: CountSchema,
  generatedBy: z.enum(["ai", "fallback"]),
  updatedAt: TimestampSchema,
});
export type Insight = z.infer<typeof InsightSchema>;

// ---------- Speaking ----------
export const SpeakingModeSchema = z.enum(["audio", "video", "upload", "typed"]);
export type SpeakingMode = z.infer<typeof SpeakingModeSchema>;

export const PTranscribeOutputSchema = z.object({
  transcript: z.string(),
  language: z.string(),
});
export type PTranscribeOutput = z.infer<typeof PTranscribeOutputSchema>;

/** Slug used to group experiences of the same company. */
export function companyKeyFor(companyId: string | null, companyName: string): string {
  if (companyId) return companyId;
  return (
    companyName
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "")
      .slice(0, 60) || "other"
  );
}
