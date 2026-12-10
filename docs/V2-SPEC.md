# ProofPrep v2: build prompt

> The working brief for the v2 build. Written as a prompt so any engineer (or AI agent) can pick it up.

You are extending **ProofPrep**, a Next.js 16 App Router + Firebase (Admin SDK only) + Zod app on Vercel.
Follow the existing conventions exactly: data access only through `lib/data` (Zod-validated), routes
wrapped in `withUser()` / `parseBody()`, pure logic in `lib/engine` with unit tests, AI calls only via
`tryLlm()` with a code fallback, and no client writes to Firestore (`firestore.rules` stays read-only).
Keep `tsc`, `eslint` and `vitest` green.

## 1. Admin console and role-based access

**Roles:** `superadmin` › `admin` › `user`. Roles are always checked on the server; hidden buttons are not security.

- **Super-admins** are listed in the server env var `SUPER_ADMIN_EMAILS` (comma-separated Gmail
  addresses, case-insensitive). Because they live in env, the owner can't be locked out or removed from the UI.
- **Admins** are stored in `admins/{lowercased email}` = `{ email, addedBy, addedAt }`. Adding by email works
  before that person has ever signed in; the role applies on their next request.
- `lib/server/admin.ts`: `getRole(uid)`, `requireAdmin()`, `requireSuperAdmin()` (403 otherwise).
- Only **super-admins** can add or remove admins. Nobody can remove a super-admin or themselves.
- Every admin action is written to `adminAudit` = `{ actorEmail, action, target, at }`.
- `/admin` page (server component, `notFound()` for non-admins), with tabs:
  - **Overview:** total enrolled, active in the last 7 days, new this week, onboarding funnel, students by year,
    assessment completion, average readiness per company, pending experiences, top streaks.
  - **Users:** searchable table: name, email, year, role, onboarding step, target companies, best readiness,
    streak, last active.
  - **Experiences:** moderation queue for senior submissions (approve or reject).
  - **Admins:** list super-admins (read-only) and admins; super-admins add or remove admins by Gmail.
  - **Audit log:** the latest 50 admin actions.
- The sidebar shows **Admin** only to admins. After sign-in, an admin who hasn't finished onboarding lands on `/admin`.

## 2. Senior interview experiences → insights

- Profile gets `yearOfStudy`: `"1" | "2" | "3" | "4" | "alumni"`. It's asked in onboarding (target step)
  and editable in Personal Details.
- 4th-years and alumni see **Share Interview**: company (catalog or free text), role, drive month,
  rounds (name, type, questions asked, notes), difficulty 1–5, outcome, tips, and an "post anonymously" option.
  The server enforces the year. Stored in `experiences/{id}` with `status: pending`.
- An admin approves → the server regenerates `insights/{companyKey}` with prompt **P10** (round pattern,
  most-asked topics, sample questions, tips, summary). Fallback without AI: question list only.
- Everyone sees **Interview Insights**: pick a company, read the AI summary and the approved experiences.
  Answer text never includes author email; an anonymous author shows as "A senior".

## 3. Daily streak

- `lib/engine/streak.ts` (pure, tested): days are calendar days in **Asia/Kolkata**. Practising again on the same
  day changes nothing, practising the next day adds 1, and a gap resets to 1. `longest` = max. Keep `recentDays` (last 30).
  `currentStreak(streak, today)` returns 0 when the last practice was before yesterday.
- `users/{uid}.streak = { current, longest, lastDate, recentDays }`, updated in a transaction by
  `recordPractice(uid)` after every daily coding submit, concept-drill submit and speaking submit.
- UI: a streak card on Home and Daily Practice (flame, current, best, last-7-days dots).

## 4. Speaking practice (Daily Practice → "Speaking" tab)

- A topic of the day (deterministic per user and date) from `data/seed/speakingTopics.ts`, with a "different topic" option.
- Record **audio or video** in the browser (MediaRecorder) while the Web Speech API transcribes live.
  Show a timer, playback after stopping, and an editable transcript.
- **Upload** an existing recording (≤ 4 MB): the server transcribes it with Gemini (an audio part in the
  prompt, prompt **P-TRANSCRIBE**). The same endpoint covers browsers without Web Speech.
- Submit → `POST /api/speaking` → `commMetrics` + **P8** (heuristic fallback) → saved as a `commAttempt`
  (`source: "speaking"`), so it feeds communication readiness → `recordPractice`.
- Results: overall score, structure/relevance/clarity/length, WPM, fillers, tips, the restructured answer, and recent attempts.
- Recordings stay on the device; only the transcript and duration are sent (privacy, plus Vercel's 4.5 MB body limit).

## Acceptance

- Non-admins get 404 on `/admin` and 403 on `/api/admin/*`. A super-admin can add/remove an admin and it shows in the audit log.
- A senior submits → it appears in the moderation queue → once approved it shows in Interview Insights.
- Two submits on the same day give streak 1; a submit the next day gives 2; after a missed day it resets to 1.
- A speaking attempt saves, scores, and changes the communication component of readiness.
