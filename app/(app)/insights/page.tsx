// Interview Insights: what seniors were asked, per company, summarised by P10.
import { EmptyState, PageHeader } from "@/components/kit";
import { getInsight, getUserDoc, listExperiences } from "@/lib/data";
import { SENIOR_YEARS } from "@/lib/schemas";
import { publicExperience } from "@/lib/server/experiences";
import { getSessionUid } from "@/lib/server/session";
import { InsightsClient, type CompanyInsights } from "./insights-client";

export const dynamic = "force-dynamic";

export default async function InsightsPage() {
  const uid = (await getSessionUid()) ?? "";
  const [user, approved] = await Promise.all([
    getUserDoc(uid),
    listExperiences({ status: "approved" }),
  ]);
  const year = user?.profile.yearOfStudy;
  const isSenior = year ? SENIOR_YEARS.includes(year) : false;

  const byCompany = new Map<string, typeof approved>();
  for (const e of approved) byCompany.set(e.companyKey, [...(byCompany.get(e.companyKey) ?? []), e]);
  const targets = new Set(user?.profile.targetCompanies ?? []);
  const companies: CompanyInsights[] = await Promise.all(
    [...byCompany.entries()].map(async ([key, list]) => {
      const insight = await getInsight(key);
      return {
        key,
        name: list[0]?.companyName ?? key,
        isTarget: targets.has(key),
        insight: insight ? { ...insight, updatedAt: insight.updatedAt.toISOString() } : null,
        experiences: list.map(publicExperience),
      };
    }),
  );
  companies.sort((a, b) => Number(b.isTarget) - Number(a.isTarget) || b.experiences.length - a.experiences.length);

  return (
    <>
      <PageHeader
        title="Interview Insights"
        description="Real questions from seniors who sat these drives, checked by admins and summarised by AI."
      />
      {companies.length === 0 ? (
        <EmptyState
          title="No experiences shared yet"
          description={
            isSenior
              ? "Be the first: share what you were asked so your juniors know what to expect."
              : "When 4th-year and placed seniors share their interview experiences, a summary per company appears here."
          }
          href={isSenior ? "/share-interview" : undefined}
          cta={isSenior ? "Share your interview" : undefined}
        />
      ) : (
        <InsightsClient companies={companies} canShare={isSenior} />
      )}
    </>
  );
}
