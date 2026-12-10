// POST: a 4th-year / placed student shares an interview experience (goes to moderation).
// GET: the signed-in user's own submissions with their status.
import { listExperiences } from "@/lib/data";
import { ExperienceInputSchema } from "@/lib/schemas";
import { parseBody, withUser } from "@/lib/server/api";
import { submitExperience } from "@/lib/server/experiences";

export async function POST(request: Request) {
  return withUser(async (uid) => {
    const id = await submitExperience(uid, await parseBody(request, ExperienceInputSchema));
    return { id, status: "pending" };
  });
}

export async function GET() {
  return withUser(async (uid) => ({
    experiences: (await listExperiences({ uid })).map((e) => ({
      id: e.id,
      companyName: e.companyName,
      role: e.role,
      status: e.status,
      createdAt: e.createdAt.toISOString(),
    })),
  }));
}
