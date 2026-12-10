import { PageHeader } from "@/components/kit";
import { RefreshOnPractice } from "@/components/refresh-on-practice";
import { StreakCard } from "@/components/streak-card";
import { getSessionUid } from "@/lib/server/session";
import { getStreakView } from "@/lib/server/streak";
import { PracticeTabs } from "./practice-tabs";

export const dynamic = "force-dynamic";

export default async function DailyPracticePage() {
  const streak = await getStreakView((await getSessionUid()) ?? "");
  return (
    <>
      <PageHeader
        title="Daily Practice"
        description="Three coding problems, a concept drill and a speaking topic every day, picked for your domain and weakest skills. Any one of them keeps your streak going."
      />
      <RefreshOnPractice />
      <StreakCard streak={streak} compact />
      <PracticeTabs />
    </>
  );
}
