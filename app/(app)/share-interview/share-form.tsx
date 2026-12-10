"use client";

import { Plus, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { ErrorAlert } from "@/components/kit";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { api, errorMessage } from "@/lib/client/api";
import { ROUND_KIND_LABELS, type ExperienceInput, type RoundKind } from "@/lib/schemas";

type RoundDraft = { name: string; kind: RoundKind; questions: string; notes: string };
const OTHER = "__other";
const selectClass = "border-input bg-background h-9 w-full rounded-md border px-3 text-sm";

const emptyRound = (n: number): RoundDraft => ({
  name: n === 1 ? "Online assessment" : `Round ${n}`,
  kind: n === 1 ? "aptitude" : "technical",
  questions: "",
  notes: "",
});

export function ShareForm({ companies }: { companies: Array<{ id: string; name: string }> }) {
  const router = useRouter();
  const [companyId, setCompanyId] = useState(companies[0]?.id ?? OTHER);
  const [companyName, setCompanyName] = useState("");
  const [role, setRole] = useState("");
  const [driveMonth, setDriveMonth] = useState(new Date().toISOString().slice(0, 7));
  const [rounds, setRounds] = useState<RoundDraft[]>([emptyRound(1)]);
  const [difficulty, setDifficulty] = useState(3);
  const [outcome, setOutcome] = useState<ExperienceInput["outcome"]>("selected");
  const [tips, setTips] = useState("");
  const [anonymous, setAnonymous] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  const setRound = (i: number, patch: Partial<RoundDraft>) =>
    setRounds((rs) => rs.map((r, j) => (j === i ? { ...r, ...patch } : r)));

  async function submit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    const parsedRounds = rounds.map((r) => ({
      name: r.name.trim(),
      kind: r.kind,
      questions: r.questions
        .split("\n")
        .map((q) => q.replace(/^\s*[-*•\d.)]+\s*/, "").trim())
        .filter(Boolean),
      notes: r.notes.trim(),
    }));
    const empty = parsedRounds.findIndex((r) => r.questions.length === 0);
    if (empty >= 0) {
      setError(`Add at least one question for round ${empty + 1} (one per line).`);
      return;
    }
    const isOther = companyId === OTHER;
    const body: ExperienceInput = {
      companyId: isOther ? null : companyId,
      companyName: isOther ? companyName.trim() : (companies.find((c) => c.id === companyId)?.name ?? ""),
      role: role.trim(),
      driveMonth,
      rounds: parsedRounds,
      difficulty,
      outcome,
      tips: tips.trim(),
      anonymous,
    };
    setSaving(true);
    try {
      await api("/api/experiences", { body });
      setDone(true);
      router.refresh();
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setSaving(false);
    }
  }

  if (done) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Thank you! Your experience is awaiting review.</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-3 text-sm">
          <p className="text-muted-foreground">
            Once an admin approves it, it appears in Interview Insights and the company summary is
            updated.
          </p>
          <Button
            variant="outline"
            className="self-start"
            onClick={() => {
              setDone(false);
              setRounds([emptyRound(1)]);
              setTips("");
              setRole("");
            }}
          >
            Share another interview
          </Button>
        </CardContent>
      </Card>
    );
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-6">
      <Card>
        <CardHeader>
          <CardTitle>The drive</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-2">
          <div className="grid gap-2">
            <Label htmlFor="company">Company</Label>
            <select id="company" className={selectClass} value={companyId} onChange={(e) => setCompanyId(e.target.value)}>
              {companies.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
              <option value={OTHER}>Other company…</option>
            </select>
          </div>
          {companyId === OTHER && (
            <div className="grid gap-2">
              <Label htmlFor="companyName">Company name</Label>
              <Input id="companyName" required minLength={2} maxLength={80} value={companyName} onChange={(e) => setCompanyName(e.target.value)} placeholder="e.g. Cognizant" />
            </div>
          )}
          <div className="grid gap-2">
            <Label htmlFor="role">Role</Label>
            <Input id="role" required minLength={2} maxLength={80} value={role} onChange={(e) => setRole(e.target.value)} placeholder="e.g. Software Engineer Trainee" />
          </div>
          <div className="grid gap-2">
            <Label htmlFor="month">Month of the drive</Label>
            <Input id="month" type="month" required value={driveMonth} onChange={(e) => setDriveMonth(e.target.value)} />
          </div>
          <div className="grid gap-2">
            <Label htmlFor="difficulty">Overall difficulty: {difficulty}/5</Label>
            <input id="difficulty" type="range" min={1} max={5} value={difficulty} onChange={(e) => setDifficulty(Number(e.target.value))} />
          </div>
          <div className="grid gap-2">
            <Label htmlFor="outcome">Outcome</Label>
            <select id="outcome" className={selectClass} value={outcome} onChange={(e) => setOutcome(e.target.value as ExperienceInput["outcome"])}>
              <option value="selected">Selected</option>
              <option value="rejected">Not selected</option>
              <option value="waiting">Awaiting result</option>
            </select>
          </div>
        </CardContent>
      </Card>

      {rounds.map((r, i) => (
        <Card key={i}>
          <CardHeader className="flex flex-row items-center justify-between gap-2">
            <CardTitle>Round {i + 1}</CardTitle>
            {rounds.length > 1 && (
              <Button type="button" variant="ghost" size="sm" onClick={() => setRounds((rs) => rs.filter((_, j) => j !== i))}>
                <Trash2 className="size-4" aria-hidden />
                Remove
              </Button>
            )}
          </CardHeader>
          <CardContent className="grid gap-4 sm:grid-cols-2">
            <div className="grid gap-2">
              <Label htmlFor={`rname-${i}`}>Round name</Label>
              <Input id={`rname-${i}`} required maxLength={80} value={r.name} onChange={(e) => setRound(i, { name: e.target.value })} />
            </div>
            <div className="grid gap-2">
              <Label htmlFor={`rkind-${i}`}>Type</Label>
              <select id={`rkind-${i}`} className={selectClass} value={r.kind} onChange={(e) => setRound(i, { kind: e.target.value as RoundKind })}>
                {(Object.keys(ROUND_KIND_LABELS) as RoundKind[]).map((k) => (
                  <option key={k} value={k}>
                    {ROUND_KIND_LABELS[k]}
                  </option>
                ))}
              </select>
            </div>
            <div className="grid gap-2 sm:col-span-2">
              <Label htmlFor={`rq-${i}`}>Questions you were asked (one per line)</Label>
              <Textarea id={`rq-${i}`} rows={5} value={r.questions} onChange={(e) => setRound(i, { questions: e.target.value })} placeholder={"Reverse a linked list\nExplain normalisation with an example\nTell me about your final-year project"} />
            </div>
            <div className="grid gap-2 sm:col-span-2">
              <Label htmlFor={`rn-${i}`}>Notes (optional)</Label>
              <Input id={`rn-${i}`} maxLength={1000} value={r.notes} onChange={(e) => setRound(i, { notes: e.target.value })} placeholder="Duration, platform, what the interviewer focused on" />
            </div>
          </CardContent>
        </Card>
      ))}
      {rounds.length < 8 && (
        <Button type="button" variant="outline" className="self-start" onClick={() => setRounds((rs) => [...rs, emptyRound(rs.length + 1)])}>
          <Plus className="size-4" aria-hidden />
          Add a round
        </Button>
      )}

      <Card>
        <CardHeader>
          <CardTitle>Advice for juniors</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <Textarea rows={4} maxLength={2000} value={tips} onChange={(e) => setTips(e.target.value)} placeholder="What would you do differently? What should juniors prepare first?" aria-label="Tips" />
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={anonymous} onChange={(e) => setAnonymous(e.target.checked)} />
            Post anonymously (juniors see “A senior” instead of your name)
          </label>
        </CardContent>
      </Card>

      {error && <ErrorAlert message={error} />}
      <Button type="submit" className="self-start" disabled={saving}>
        {saving ? "Submitting..." : "Submit for review"}
      </Button>
    </form>
  );
}
