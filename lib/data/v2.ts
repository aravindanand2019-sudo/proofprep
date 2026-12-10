// v2 collections: admins, adminAudit, experiences, insights, plus streak and user listing.
// Server-only (Admin SDK); every read is Zod-validated.
import { getAdminDb } from "@/lib/firebase/admin";
import { fromFirestore } from "@/lib/firebase/convert";
import { istDate, nextStreak } from "@/lib/engine/streak";
import {
  AdminAuditSchema,
  AdminDocSchema,
  ExperienceSchema,
  InsightSchema,
  StreakSchema,
  UserSchema,
  type AdminAudit,
  type AdminDoc,
  type Experience,
  type ExperienceStatus,
  type Insight,
  type Streak,
  type User,
  type WithId,
} from "@/lib/schemas";
import { readAll, readOne, userDoc } from "./base";

const db = () => getAdminDb();

// ---------- Admins ----------
export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

export async function getAdminDoc(email: string): Promise<AdminDoc | null> {
  const doc = await readOne(db().collection("admins").doc(normalizeEmail(email)), AdminDocSchema);
  if (!doc) return null;
  const { id: _id, ...rest } = doc;
  return rest;
}

export async function listAdmins(): Promise<WithId<AdminDoc>[]> {
  return (await readAll(db().collection("admins"), AdminDocSchema)).sort((a, b) =>
    a.email.localeCompare(b.email),
  );
}

export async function addAdmin(email: string, addedBy: string): Promise<void> {
  const doc: AdminDoc = { email: normalizeEmail(email), addedBy, addedAt: new Date() };
  await db().collection("admins").doc(doc.email).set(AdminDocSchema.parse(doc));
}

export async function removeAdmin(email: string): Promise<void> {
  await db().collection("admins").doc(normalizeEmail(email)).delete();
}

export async function writeAudit(entry: Omit<AdminAudit, "at">): Promise<void> {
  await db()
    .collection("adminAudit")
    .add(AdminAuditSchema.parse({ ...entry, at: new Date() }));
}

export function getAudit(limit = 50): Promise<WithId<AdminAudit>[]> {
  return readAll(db().collection("adminAudit").orderBy("at", "desc").limit(limit), AdminAuditSchema);
}

// ---------- Users (admin view) ----------
/** Newest first. Documents that fail validation are skipped, not fatal. */
export async function listUsers(limit = 1000): Promise<WithId<User>[]> {
  const snap = await db().collection("users").orderBy("createdAt", "desc").limit(limit).get();
  const out: WithId<User>[] = [];
  for (const doc of snap.docs) {
    try {
      out.push({ id: doc.id, ...fromFirestore(UserSchema, doc.data()) });
    } catch (error) {
      console.warn(`[admin] skipping invalid user ${doc.id}`, error);
    }
  }
  return out;
}

// ---------- Streak ----------
/** Records one practice for today (India time) and returns the new streak. */
export async function recordPracticeDay(uid: string, now = new Date()): Promise<Streak> {
  const ref = userDoc(uid);
  const today = istDate(now);
  return db().runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    const parsed = StreakSchema.safeParse(snap.get("streak"));
    const prev = parsed.success ? parsed.data : undefined;
    const next = nextStreak(prev, today);
    if (next !== prev) tx.update(ref, { streak: next });
    return next;
  });
}

// ---------- Experiences ----------
export async function createExperience(data: Experience): Promise<string> {
  const ref = await db().collection("experiences").add(ExperienceSchema.parse(data));
  return ref.id;
}

export async function getExperience(id: string): Promise<WithId<Experience> | null> {
  return readOne(db().collection("experiences").doc(id), ExperienceSchema);
}

export async function listExperiences(
  filter: { status?: ExperienceStatus; companyKey?: string; uid?: string } = {},
): Promise<WithId<Experience>[]> {
  let q: FirebaseFirestore.Query = db().collection("experiences");
  if (filter.status) q = q.where("status", "==", filter.status);
  if (filter.companyKey) q = q.where("companyKey", "==", filter.companyKey);
  if (filter.uid) q = q.where("uid", "==", filter.uid);
  // Sorted in memory so no composite index is needed.
  return (await readAll(q.limit(500), ExperienceSchema)).sort(
    (a, b) => b.createdAt.getTime() - a.createdAt.getTime(),
  );
}

export async function setExperienceStatus(
  id: string,
  status: ExperienceStatus,
  reviewedBy: string,
): Promise<void> {
  await db()
    .collection("experiences")
    .doc(id)
    .update({ status, reviewedBy, reviewedAt: new Date() });
}

// ---------- Insights ----------
export async function getInsight(companyKey: string): Promise<Insight | null> {
  const doc = await readOne(db().collection("insights").doc(companyKey), InsightSchema);
  if (!doc) return null;
  const { id: _id, ...rest } = doc;
  return rest;
}

export async function saveInsight(companyKey: string, insight: Insight): Promise<void> {
  await db().collection("insights").doc(companyKey).set(InsightSchema.parse(insight));
}

export async function deleteInsight(companyKey: string): Promise<void> {
  await db().collection("insights").doc(companyKey).delete();
}
