"use client";

import Link from "next/link";
import { useState } from "react";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { ROUND_KIND_LABELS, type RoundKind } from "@/lib/schemas";
import type { PublicExperience } from "@/lib/server/experiences";

export type CompanyInsights = {
  key: string;
  name: string;
  isTarget: boolean;
  insight: {
    summary: string;
    roundPattern: string[];
    topTopics: Array<{ topic: string; mentions: number }>;
    sampleQuestions: Array<{ question: string; round: string }>;
    tips: string[];
    basedOn: number;
    generatedBy: "ai" | "fallback";
    updatedAt: string;
  } | null;
  experiences: PublicExperience[];
};

const OUTCOME: Record<string, string> = {
  selected: "Selected",
  rejected: "Not selected",
  waiting: "Awaiting result",
};

function monthLabel(ym: string): string {
  return new Date(`${ym}-01T00:00:00Z`).toLocaleDateString("en-IN", {
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  });
}

export function InsightsClient({
  companies,
  canShare,
}: {
  companies: CompanyInsights[];
  canShare: boolean;
}) {
  const [key, setKey] = useState(companies[0]?.key ?? "");
  const company = companies.find((c) => c.key === key) ?? companies[0];
  if (!company) return null;
  const { insight } = company;
  const maxMentions = Math.max(1, ...(insight?.topTopics.map((t) => t.mentions) ?? [1]));

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center gap-2" role="tablist" aria-label="Company">
        {companies.map((c) => (
          <button
            key={c.key}
            role="tab"
            aria-selected={c.key === company.key}
            onClick={() => setKey(c.key)}
            className={`rounded-full border px-3 py-1.5 text-sm ${
              c.key === company.key ? "border-primary bg-primary text-primary-foreground" : "hover:bg-muted"
            }`}
          >
            {c.name}
            <span className="ml-1.5 opacity-70">{c.experiences.length}</span>
            {c.isTarget && <span className="ml-1.5" aria-label="your target">★</span>}
          </button>
        ))}
        {canShare && (
          <Link href="/share-interview" className={`${buttonVariants({ variant: "outline", size: "sm" })} ml-auto`}>
            Share your interview
          </Link>
        )}
      </div>

      {insight && (
        <Card>
          <CardHeader>
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="secondary">
                {insight.generatedBy === "ai" ? "AI summary" : "Summary"} of {insight.basedOn}{" "}
                experience{insight.basedOn === 1 ? "" : "s"}
              </Badge>
            </div>
            <CardTitle className="mt-2">{company.name}: what to expect</CardTitle>
            <CardDescription className="text-foreground/80 text-base">{insight.summary}</CardDescription>
          </CardHeader>
          <CardContent className="grid gap-6 md:grid-cols-2">
            {insight.roundPattern.length > 0 && (
              <div>
                <h3 className="mb-2 font-medium">Round pattern</h3>
                <ol className="space-y-1.5 text-sm">
                  {insight.roundPattern.map((r, i) => (
                    <li key={r} className="flex gap-2">
                      <span className="bg-muted flex size-5 shrink-0 items-center justify-center rounded-full text-xs">
                        {i + 1}
                      </span>
                      {r}
                    </li>
                  ))}
                </ol>
              </div>
            )}
            {insight.topTopics.length > 0 && (
              <div>
                <h3 className="mb-2 font-medium">Most-asked topics</h3>
                <ul className="space-y-1.5 text-sm">
                  {insight.topTopics.map((t) => (
                    <li key={t.topic} className="grid grid-cols-[1fr_auto] items-center gap-x-3">
                      <span>{t.topic}</span>
                      <span className="text-muted-foreground tabular-nums">{t.mentions}</span>
                      <span className="bg-muted col-span-2 h-1.5 rounded-full">
                        <span
                          className="bg-primary block h-1.5 rounded-full"
                          style={{ width: `${(t.mentions / maxMentions) * 100}%` }}
                        />
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
            {insight.sampleQuestions.length > 0 && (
              <div className="md:col-span-2">
                <h3 className="mb-2 font-medium">Questions seniors were asked</h3>
                <ul className="divide-y rounded-lg border text-sm">
                  {insight.sampleQuestions.map((q) => (
                    <li key={`${q.round}-${q.question}`} className="flex flex-wrap items-start justify-between gap-2 p-2.5">
                      <span className="min-w-0 flex-1">{q.question}</span>
                      <Badge variant="outline">{q.round}</Badge>
                    </li>
                  ))}
                </ul>
              </div>
            )}
            {insight.tips.length > 0 && (
              <div className="md:col-span-2">
                <h3 className="mb-2 font-medium">Tips from seniors</h3>
                <ul className="list-disc space-y-1 pl-5 text-sm">
                  {insight.tips.map((t) => (
                    <li key={t}>{t}</li>
                  ))}
                </ul>
              </div>
            )}
          </CardContent>
        </Card>
      )}

      <section aria-labelledby="experiences-heading" className="flex flex-col gap-3">
        <h2 id="experiences-heading" className="text-lg font-semibold">
          Experiences ({company.experiences.length})
        </h2>
        {company.experiences.map((e) => (
          <details key={e.id} className="bg-card rounded-xl border p-4">
            <summary className="flex cursor-pointer flex-wrap items-center gap-2">
              <span className="font-medium">{e.role}</span>
              <span className="text-muted-foreground text-sm">
                · {monthLabel(e.driveMonth)} · {e.author} · difficulty {e.difficulty}/5
              </span>
              <Badge variant={e.outcome === "selected" ? "secondary" : "outline"} className="ml-auto">
                {OUTCOME[e.outcome]}
              </Badge>
            </summary>
            <div className="mt-4 flex flex-col gap-4">
              {e.rounds.map((r, i) => (
                <div key={`${r.name}-${i}`}>
                  <p className="text-sm font-medium">
                    Round {i + 1}: {r.name}{" "}
                    <span className="text-muted-foreground font-normal">
                      ({ROUND_KIND_LABELS[r.kind as RoundKind]})
                    </span>
                  </p>
                  <ul className="mt-1 list-disc space-y-0.5 pl-5 text-sm">
                    {r.questions.map((q) => (
                      <li key={q}>{q}</li>
                    ))}
                  </ul>
                  {r.notes && <p className="text-muted-foreground mt-1 text-sm">{r.notes}</p>}
                </div>
              ))}
              {e.tips && (
                <p className="bg-muted/50 rounded-lg p-3 text-sm">
                  <span className="font-medium">Tip: </span>
                  {e.tips}
                </p>
              )}
            </div>
          </details>
        ))}
      </section>
    </div>
  );
}
