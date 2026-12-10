// Share Interview: 4th-year and placed students record what they were asked (goes to moderation).
import { EmptyState, PageHeader } from "@/components/kit";
import { getCompanies, getUserDoc, listExperiences } from "@/lib/data";
import { SENIOR_YEARS } from "@/lib/schemas";
import { getSessionUid } from "@/lib/server/session";
import { ShareForm } from "./share-form";

export const dynamic = "force-dynamic";

const STATUS_STYLE = {
  pending: "bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300",
  approved: "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300",
  rejected: "bg-muted text-muted-foreground",
} as const;

export default async function ShareInterviewPage() {
  const uid = (await getSessionUid()) ?? "";
  const user = await getUserDoc(uid);
  const year = user?.profile.yearOfStudy;
  const isSenior = year ? SENIOR_YEARS.includes(year) : false;

  if (!isSenior) {
    return (
      <>
        <PageHeader title="Share Interview" />
        <EmptyState
          title="For 4th-year and placed students"
          description="If you're in your final year or already placed, set your year of study in Personal Details to share interview experiences with your juniors."
          href="/personal-details"
          cta="Update year of study"
        />
      </>
    );
  }

  const [companies, mine] = await Promise.all([getCompanies(), listExperiences({ uid })]);
  return (
    <>
      <PageHeader
        title="Share your interview"
        description="Tell your juniors what each round looked like and what you were asked. An admin reviews it, then AI adds it to that company's insights."
      />
      {mine.length > 0 && (
        <section aria-labelledby="mine-heading">
          <h2 id="mine-heading" className="mb-3 text-lg font-semibold">
            Your submissions
          </h2>
          <ul className="divide-y rounded-xl border">
            {mine.map((e) => (
              <li key={e.id} className="flex flex-wrap items-center justify-between gap-2 p-3 text-sm">
                <span>
                  <span className="font-medium">{e.companyName}</span> · {e.role}
                </span>
                <span className={`rounded-full px-2 py-0.5 text-xs font-medium capitalize ${STATUS_STYLE[e.status]}`}>
                  {e.status === "pending" ? "Awaiting review" : e.status}
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}
      <ShareForm companies={companies.map((c) => ({ id: c.id, name: c.name }))} />
    </>
  );
}
