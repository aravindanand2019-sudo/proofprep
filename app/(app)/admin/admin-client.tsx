"use client";

import { Check, Search, ShieldCheck, Trash2, UserPlus, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useMemo, useState, type FormEvent } from "react";
import { ErrorAlert } from "@/components/kit";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { api, errorMessage } from "@/lib/client/api";
import { ROUND_KIND_LABELS, type ExperienceRound, type Role } from "@/lib/schemas";

export type AdminData = {
  viewer: { email: string; role: Role };
  stats: {
    total: number;
    active7d: number;
    new7d: number;
    onboarded: number;
    assessed: number;
    practisingToday: number;
    seniors: number;
    pendingExperiences: number;
    approvedExperiences: number;
    funnel: Array<{ label: string; value: number }>;
    byYear: Array<[string, number]>;
    readiness: Array<{ company: string; avg: number; n: number }>;
    topStreaks: Array<{ name: string; streak: number }>;
  };
  users: Array<{
    uid: string;
    name: string;
    email: string;
    year: string;
    role: string;
    onboarding: string;
    assessment: string;
    targets: string[];
    bestReadiness: number | null;
    streak: number;
    longestStreak: number;
    lastActive: string;
    joined: string;
  }>;
  experiences: Array<{
    id: string;
    companyName: string;
    role: string;
    driveMonth: string;
    authorName: string;
    authorYear: string;
    anonymous: boolean;
    difficulty: number;
    outcome: string;
    rounds: ExperienceRound[];
    tips: string;
    status: "pending" | "approved" | "rejected";
    reviewedBy: string | null;
    createdAt: string;
  }>;
  admins: {
    superAdmins: string[];
    admins: Array<{ email: string; addedBy: string; addedAt: string }>;
  };
  audit: Array<{ id: string; actorEmail: string; action: string; target: string; at: string }>;
};

const TABS = ["overview", "users", "experiences", "admins", "audit"] as const;
type Tab = (typeof TABS)[number];
const TAB_LABELS: Record<Tab, string> = {
  overview: "Overview",
  users: "Users",
  experiences: "Experiences",
  admins: "Admins",
  audit: "Audit log",
};
const ACTION_LABELS: Record<string, string> = {
  add_admin: "Added admin",
  remove_admin: "Removed admin",
  approve_experience: "Approved experience",
  reject_experience: "Rejected experience",
};

function ago(iso: string): string {
  const mins = Math.round((Date.now() - new Date(iso).getTime()) / 60000);
  if (mins < 60) return `${Math.max(0, mins)}m ago`;
  const hours = Math.round(mins / 60);
  if (hours < 48) return `${hours}h ago`;
  return `${Math.round(hours / 24)}d ago`;
}

function shortDate(iso: string): string {
  return new Date(iso).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
}

export function AdminClient({ data }: { data: AdminData }) {
  const [tab, setTab] = useState<Tab>("overview");
  return (
    <div className="flex flex-col gap-6">
      <div className="flex gap-1 overflow-x-auto border-b" role="tablist" aria-label="Admin sections">
        {TABS.map((t) => (
          <button
            key={t}
            role="tab"
            aria-selected={tab === t}
            onClick={() => setTab(t)}
            className={`-mb-px shrink-0 border-b-2 px-3 py-2 text-sm font-medium ${
              tab === t
                ? "border-primary text-foreground"
                : "text-muted-foreground hover:text-foreground border-transparent"
            }`}
          >
            {TAB_LABELS[t]}
            {t === "experiences" && data.stats.pendingExperiences > 0 && (
              <span className="ml-1.5 rounded-full bg-amber-500 px-1.5 text-xs text-white">
                {data.stats.pendingExperiences}
              </span>
            )}
          </button>
        ))}
      </div>
      {tab === "overview" && <Overview stats={data.stats} />}
      {tab === "users" && <Users users={data.users} />}
      {tab === "experiences" && <Experiences items={data.experiences} />}
      {tab === "admins" && <Admins initial={data.admins} viewer={data.viewer} />}
      {tab === "audit" && <Audit items={data.audit} />}
    </div>
  );
}

function Stat({ label, value, note }: { label: string; value: number | string; note?: string }) {
  return (
    <div className="bg-card rounded-xl border p-4">
      <p className="text-muted-foreground text-sm">{label}</p>
      <p className="mt-1 text-3xl font-semibold tabular-nums">{value}</p>
      {note && <p className="text-muted-foreground mt-1 text-xs">{note}</p>}
    </div>
  );
}

function Bars({ rows, max }: { rows: Array<{ label: string; value: number; suffix?: string }>; max: number }) {
  return (
    <ul className="flex flex-col gap-2.5 text-sm">
      {rows.map((r) => (
        <li key={r.label} className="grid grid-cols-[9rem_1fr_3.5rem] items-center gap-3">
          <span className="truncate">{r.label}</span>
          <span className="bg-muted h-2 rounded-full">
            <span
              className="bg-primary block h-2 rounded-full"
              style={{ width: `${max ? (r.value / max) * 100 : 0}%` }}
            />
          </span>
          <span className="text-right tabular-nums">
            {r.value}
            {r.suffix}
          </span>
        </li>
      ))}
    </ul>
  );
}

function Overview({ stats }: { stats: AdminData["stats"] }) {
  const pct = (n: number) => (stats.total ? `${Math.round((n / stats.total) * 100)}% of students` : undefined);
  return (
    <div className="flex flex-col gap-6">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Stat label="Students enrolled" value={stats.total} note={`${stats.new7d} new this week`} />
        <Stat label="Active in last 7 days" value={stats.active7d} note={pct(stats.active7d)} />
        <Stat label="Took the assessment" value={stats.assessed} note={pct(stats.assessed)} />
        <Stat label="Practised today" value={stats.practisingToday} note="kept their streak" />
        <Stat label="Finished onboarding" value={stats.onboarded} note={pct(stats.onboarded)} />
        <Stat label="Seniors (4th year / placed)" value={stats.seniors} />
        <Stat label="Experiences to review" value={stats.pendingExperiences} />
        <Stat label="Approved experiences" value={stats.approvedExperiences} />
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Onboarding funnel</CardTitle>
            <CardDescription>Where students drop off.</CardDescription>
          </CardHeader>
          <CardContent>
            <Bars rows={stats.funnel} max={stats.total} />
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Students by year</CardTitle>
          </CardHeader>
          <CardContent>
            <Bars
              rows={stats.byYear.map(([label, value]) => ({ label, value }))}
              max={Math.max(1, ...stats.byYear.map(([, v]) => v))}
            />
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Average readiness by company</CardTitle>
            <CardDescription>Across students targeting each company.</CardDescription>
          </CardHeader>
          <CardContent>
            {stats.readiness.length === 0 ? (
              <p className="text-muted-foreground text-sm">No readiness scores yet.</p>
            ) : (
              <Bars
                rows={stats.readiness.map((r) => ({ label: `${r.company} (${r.n})`, value: r.avg }))}
                max={100}
              />
            )}
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Top streaks</CardTitle>
          </CardHeader>
          <CardContent>
            {stats.topStreaks.length === 0 ? (
              <p className="text-muted-foreground text-sm">No active streaks yet.</p>
            ) : (
              <ol className="flex flex-col gap-2 text-sm">
                {stats.topStreaks.map((s, i) => (
                  <li key={`${s.name}-${i}`} className="flex justify-between">
                    <span>
                      {i + 1}. {s.name}
                    </span>
                    <span className="font-medium tabular-nums">{s.streak} days</span>
                  </li>
                ))}
              </ol>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

function Users({ users }: { users: AdminData["users"] }) {
  const [query, setQuery] = useState("");
  const [year, setYear] = useState("all");
  const years = useMemo(() => [...new Set(users.map((u) => u.year))].sort(), [users]);
  const shown = users.filter((u) => {
    const q = query.trim().toLowerCase();
    return (
      (year === "all" || u.year === year) &&
      (!q || u.name.toLowerCase().includes(q) || u.email.toLowerCase().includes(q))
    );
  });

  function exportCsv() {
    const head = ["Name", "Email", "Year", "Role", "Onboarding", "Assessment", "Targets", "Best readiness", "Streak", "Last active", "Joined"];
    const lines = shown.map((u) =>
      [u.name, u.email, u.year, u.role, u.onboarding, u.assessment, u.targets.join("; "), u.bestReadiness ?? "", u.streak, u.lastActive, u.joined]
        .map((v) => `"${String(v).replace(/"/g, '""')}"`)
        .join(","),
    );
    const url = URL.createObjectURL(new Blob([[head.join(","), ...lines].join("\n")], { type: "text/csv" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = "proofprep-students.csv";
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-3">
        <div className="relative min-w-56 flex-1">
          <Search className="text-muted-foreground absolute top-2.5 left-2.5 size-4" aria-hidden />
          <Input
            className="pl-8"
            placeholder="Search name or email"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            aria-label="Search students"
          />
        </div>
        <select
          value={year}
          onChange={(e) => setYear(e.target.value)}
          className="border-input bg-background h-9 rounded-md border px-3 text-sm"
          aria-label="Filter by year"
        >
          <option value="all">All years</option>
          {years.map((y) => (
            <option key={y} value={y}>
              {y}
            </option>
          ))}
        </select>
        <Button variant="outline" size="sm" onClick={exportCsv}>
          Export CSV
        </Button>
      </div>
      <p className="text-muted-foreground text-sm">
        {shown.length} of {users.length} students
      </p>
      <div className="overflow-x-auto rounded-xl border">
        <table className="w-full text-sm">
          <thead className="bg-muted/50 text-left">
            <tr>
              {["Student", "Year", "Onboarding", "Targets", "Best readiness", "Streak", "Last active"].map((h) => (
                <th key={h} className="px-3 py-2 font-medium whitespace-nowrap">
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y">
            {shown.map((u) => (
              <tr key={u.uid}>
                <td className="px-3 py-2">
                  <div className="flex items-center gap-1.5 font-medium">
                    {u.name}
                    {u.role !== "user" && (
                      <Badge variant="secondary" className="text-[10px]">
                        {u.role === "superadmin" ? "super-admin" : "admin"}
                      </Badge>
                    )}
                  </div>
                  <div className="text-muted-foreground text-xs">{u.email}</div>
                </td>
                <td className="px-3 py-2 whitespace-nowrap">{u.year}</td>
                <td className="px-3 py-2 whitespace-nowrap capitalize">
                  {u.onboarding === "done" ? "Done" : u.onboarding}
                  {u.assessment === "done" && <span className="text-muted-foreground"> · assessed</span>}
                </td>
                <td className="text-muted-foreground px-3 py-2">{u.targets.join(", ") || "—"}</td>
                <td className="px-3 py-2 tabular-nums">{u.bestReadiness ?? "—"}</td>
                <td className="px-3 py-2 tabular-nums whitespace-nowrap">
                  {u.streak > 0 ? `🔥 ${u.streak}` : "0"}
                  <span className="text-muted-foreground"> / best {u.longestStreak}</span>
                </td>
                <td className="text-muted-foreground px-3 py-2 whitespace-nowrap">{ago(u.lastActive)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function Experiences({ items }: { items: AdminData["experiences"] }) {
  const router = useRouter();
  const [filter, setFilter] = useState<"pending" | "approved" | "rejected">("pending");
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const shown = items.filter((e) => e.status === filter);

  async function review(id: string, status: "approved" | "rejected") {
    setBusy(id);
    setError(null);
    try {
      await api(`/api/admin/experiences/${id}`, { method: "PATCH", body: { status } });
      router.refresh();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex gap-2">
        {(["pending", "approved", "rejected"] as const).map((s) => (
          <button
            key={s}
            onClick={() => setFilter(s)}
            aria-pressed={filter === s}
            className={`rounded-full border px-3 py-1.5 text-sm capitalize ${
              filter === s ? "border-primary bg-primary text-primary-foreground" : "hover:bg-muted"
            }`}
          >
            {s} ({items.filter((e) => e.status === s).length})
          </button>
        ))}
      </div>
      {error && <ErrorAlert message={error} />}
      {shown.length === 0 && (
        <p className="text-muted-foreground rounded-xl border border-dashed p-8 text-center text-sm">
          Nothing {filter} right now.
        </p>
      )}
      {shown.map((e) => (
        <Card key={e.id}>
          <CardHeader>
            <CardTitle>
              {e.companyName} · {e.role}
            </CardTitle>
            <CardDescription>
              {e.authorName} ({e.authorYear}){e.anonymous ? ", posting anonymously" : ""} · drive {e.driveMonth} ·
              difficulty {e.difficulty}/5 · {e.outcome} · submitted {shortDate(e.createdAt)}
              {e.reviewedBy && ` · reviewed by ${e.reviewedBy}`}
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-4">
            {e.rounds.map((r, i) => (
              <div key={`${r.name}-${i}`} className="text-sm">
                <p className="font-medium">
                  {i + 1}. {r.name} <span className="text-muted-foreground font-normal">({ROUND_KIND_LABELS[r.kind]})</span>
                </p>
                <ul className="mt-1 list-disc pl-5">
                  {r.questions.map((q) => (
                    <li key={q}>{q}</li>
                  ))}
                </ul>
                {r.notes && <p className="text-muted-foreground mt-1">{r.notes}</p>}
              </div>
            ))}
            {e.tips && <p className="bg-muted/50 rounded-lg p-3 text-sm">{e.tips}</p>}
            <div className="flex gap-2">
              {e.status !== "approved" && (
                <Button size="sm" disabled={busy !== null} onClick={() => void review(e.id, "approved")}>
                  <Check className="size-4" aria-hidden />
                  {busy === e.id ? "Saving..." : "Approve"}
                </Button>
              )}
              {e.status !== "rejected" && (
                <Button size="sm" variant="outline" disabled={busy !== null} onClick={() => void review(e.id, "rejected")}>
                  <X className="size-4" aria-hidden />
                  Reject
                </Button>
              )}
            </div>
          </CardContent>
        </Card>
      ))}
    </div>
  );
}

function Admins({ initial, viewer }: { initial: AdminData["admins"]; viewer: AdminData["viewer"] }) {
  const router = useRouter();
  const [state, setState] = useState(initial);
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirming, setConfirming] = useState<string | null>(null);
  const canManage = viewer.role === "superadmin";

  async function add(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      setState(await api<AdminData["admins"]>("/api/admin/admins", { body: { email } }));
      setEmail("");
      router.refresh();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  async function remove(target: string) {
    setBusy(true);
    setError(null);
    try {
      setState(await api<AdminData["admins"]>("/api/admin/admins", { method: "DELETE", body: { email: target } }));
      setConfirming(null);
      router.refresh();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex flex-col gap-6">
      {canManage ? (
        <Card>
          <CardHeader>
            <CardTitle>Add an admin</CardTitle>
            <CardDescription>
              Enter their Google (Gmail) address. They get admin rights the next time they open
              ProofPrep, even if they haven&apos;t signed up yet.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={add} className="flex flex-wrap gap-2">
              <Input
                type="email"
                required
                placeholder="name@gmail.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="max-w-sm"
                aria-label="Admin email"
              />
              <Button type="submit" disabled={busy}>
                <UserPlus className="size-4" aria-hidden />
                Add admin
              </Button>
            </form>
          </CardContent>
        </Card>
      ) : (
        <p className="text-muted-foreground text-sm">Only super-admins can add or remove admins.</p>
      )}
      {error && <ErrorAlert message={error} />}

      <Card>
        <CardHeader>
          <CardTitle>Who has access</CardTitle>
          <CardDescription>
            Admins can see all students, moderate experiences and read the audit log. Super-admins
            can also add and remove admins.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <ul className="divide-y rounded-lg border text-sm">
            {state.superAdmins.map((e) => (
              <li key={e} className="flex flex-wrap items-center justify-between gap-2 p-3">
                <span className="flex items-center gap-2">
                  <ShieldCheck className="size-4 text-emerald-600" aria-hidden />
                  {e}
                  {e === viewer.email && <span className="text-muted-foreground">(you)</span>}
                </span>
                <Badge>Super-admin · set on server</Badge>
              </li>
            ))}
            {state.admins.map((a) => (
              <li key={a.email} className="flex flex-wrap items-center justify-between gap-2 p-3">
                <span>
                  {a.email}
                  {a.email === viewer.email && <span className="text-muted-foreground"> (you)</span>}
                  <span className="text-muted-foreground block text-xs">
                    Added by {a.addedBy} on {shortDate(a.addedAt)}
                  </span>
                </span>
                <span className="flex items-center gap-2">
                  <Badge variant="secondary">Admin</Badge>
                  {canManage && a.email !== viewer.email &&
                    (confirming === a.email ? (
                      <>
                        <Button size="sm" variant="destructive" disabled={busy} onClick={() => void remove(a.email)}>
                          Confirm remove
                        </Button>
                        <Button size="sm" variant="ghost" onClick={() => setConfirming(null)}>
                          Cancel
                        </Button>
                      </>
                    ) : (
                      <Button size="sm" variant="ghost" onClick={() => setConfirming(a.email)} aria-label={`Remove ${a.email}`}>
                        <Trash2 className="size-4" aria-hidden />
                      </Button>
                    ))}
                </span>
              </li>
            ))}
            {state.superAdmins.length === 0 && state.admins.length === 0 && (
              <li className="text-muted-foreground p-3">No admins configured.</li>
            )}
          </ul>
        </CardContent>
      </Card>
    </div>
  );
}

function Audit({ items }: { items: AdminData["audit"] }) {
  if (items.length === 0) {
    return <p className="text-muted-foreground text-sm">No admin actions yet.</p>;
  }
  return (
    <ul className="divide-y rounded-xl border text-sm">
      {items.map((a) => (
        <li key={a.id} className="flex flex-wrap items-center justify-between gap-2 p-3">
          <span>
            <span className="font-medium">{ACTION_LABELS[a.action] ?? a.action}</span>{" "}
            <span className="text-muted-foreground">·</span> {a.target}
          </span>
          <span className="text-muted-foreground">
            {a.actorEmail} · {new Date(a.at).toLocaleString("en-IN")}
          </span>
        </li>
      ))}
    </ul>
  );
}
