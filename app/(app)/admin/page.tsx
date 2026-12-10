// Admin console. Non-admins get a 404, so the page's existence isn't revealed.
import { notFound } from "next/navigation";
import { PageHeader } from "@/components/kit";
import { DEMO_UID } from "@/lib/auth/constants";
import { getAudit, getCompanies, listAdmins, listExperiences, listUsers } from "@/lib/data";
import { currentStreak, istDate } from "@/lib/engine/streak";
import { YEAR_LABELS } from "@/lib/schemas";
import { getViewer, isAdminRole, superAdminEmails, type Viewer } from "@/lib/server/admin";
import { getSessionUid } from "@/lib/server/session";
import { AdminClient, type AdminData } from "./admin-client";

export const dynamic = "force-dynamic";

const DAY_MS = 24 * 60 * 60 * 1000;

/** Gathers everything the console shows. A plain function (not a component), so it may read the clock. */
async function loadAdminData(viewer: Viewer): Promise<AdminData> {
  const [users, experiences, admins, audit, companies] = await Promise.all([
    listUsers(),
    listExperiences(),
    listAdmins(),
    getAudit(50),
    getCompanies(),
  ]);
  const supers = new Set(superAdminEmails());
  const adminEmails = new Set(admins.map((a) => a.email));
  const companyName = new Map(companies.map((c) => [c.id, c.name]));
  const now = Date.now();
  const today = istDate(new Date());
  const students = users.filter((u) => u.id !== DEMO_UID);

  const funnel = { target: 0, timeline: 0, optional: 0, assessment: 0, done: 0 };
  const byYear: Record<string, number> = {};
  const readinessSum = new Map<string, { sum: number; n: number }>();
  for (const u of students) {
    funnel[u.onboardingStep] += 1;
    const y = u.profile.yearOfStudy ? YEAR_LABELS[u.profile.yearOfStudy] : "Not set";
    byYear[y] = (byYear[y] ?? 0) + 1;
    for (const [cid, r] of Object.entries(u.readiness)) {
      const cur = readinessSum.get(cid) ?? { sum: 0, n: 0 };
      readinessSum.set(cid, { sum: cur.sum + r.score, n: cur.n + 1 });
    }
  }

  const rows = students.map((u) => {
    const email = u.email.toLowerCase();
    const scores = Object.values(u.readiness).map((r) => r.score);
    return {
      uid: u.id,
      name: u.name,
      email: u.email,
      year: u.profile.yearOfStudy ? YEAR_LABELS[u.profile.yearOfStudy] : "—",
      role: supers.has(email) ? "superadmin" : adminEmails.has(email) ? "admin" : "user",
      onboarding: u.onboardingStep,
      assessment: u.assessmentStatus,
      targets: (u.profile.targetCompanies ?? []).map((id) => companyName.get(id) ?? id),
      bestReadiness: scores.length ? Math.round(Math.max(...scores)) : null,
      streak: currentStreak(u.streak, today),
      longestStreak: u.streak?.longest ?? 0,
      lastActive: u.lastActiveAt.toISOString(),
      joined: u.createdAt.toISOString(),
    };
  });

  return {
    viewer: { email: viewer.email, role: viewer.role },
    stats: {
      total: students.length,
      active7d: students.filter((u) => now - u.lastActiveAt.getTime() <= 7 * DAY_MS).length,
      new7d: students.filter((u) => now - u.createdAt.getTime() <= 7 * DAY_MS).length,
      onboarded: funnel.done,
      assessed: students.filter((u) => u.assessmentStatus === "done").length,
      practisingToday: students.filter((u) => u.streak?.lastDate === today).length,
      seniors: students.filter((u) => u.profile.yearOfStudy === "4" || u.profile.yearOfStudy === "alumni").length,
      pendingExperiences: experiences.filter((e) => e.status === "pending").length,
      approvedExperiences: experiences.filter((e) => e.status === "approved").length,
      funnel: [
        { label: "Signed up", value: students.length },
        { label: "Set target", value: students.length - funnel.target },
        { label: "Set timeline", value: funnel.assessment + funnel.done + funnel.optional },
        { label: "Finished onboarding", value: funnel.done },
        { label: "Took assessment", value: students.filter((u) => u.assessmentStatus === "done").length },
      ],
      byYear: Object.entries(byYear).sort((a, b) => a[0].localeCompare(b[0])),
      readiness: [...readinessSum.entries()]
        .map(([id, v]) => ({ company: companyName.get(id) ?? id, avg: Math.round(v.sum / v.n), n: v.n }))
        .sort((a, b) => b.n - a.n),
      topStreaks: [...rows].filter((r) => r.streak > 0).sort((a, b) => b.streak - a.streak).slice(0, 5)
        .map((r) => ({ name: r.name, streak: r.streak })),
    },
    users: rows,
    experiences: experiences.map((e) => ({
      id: e.id,
      companyName: e.companyName,
      role: e.role,
      driveMonth: e.driveMonth,
      authorName: e.authorName,
      authorYear: YEAR_LABELS[e.authorYear],
      anonymous: e.anonymous,
      difficulty: e.difficulty,
      outcome: e.outcome,
      rounds: e.rounds,
      tips: e.tips,
      status: e.status,
      reviewedBy: e.reviewedBy ?? null,
      createdAt: e.createdAt.toISOString(),
    })),
    admins: {
      superAdmins: [...supers],
      admins: admins.map((a) => ({ email: a.email, addedBy: a.addedBy, addedAt: a.addedAt.toISOString() })),
    },
    audit: audit.map((a) => ({ id: a.id, actorEmail: a.actorEmail, action: a.action, target: a.target, at: a.at.toISOString() })),
  };

}

export default async function AdminPage() {
  const viewer = await getViewer((await getSessionUid()) ?? "");
  if (!viewer || !isAdminRole(viewer.role)) notFound();
  const data = await loadAdminData(viewer);

  return (
    <>
      <PageHeader
        title="Admin console"
        description={`Signed in as ${viewer.email} (${viewer.role === "superadmin" ? "super-admin" : "admin"}).`}
      />
      <AdminClient data={data} />
    </>
  );
}
