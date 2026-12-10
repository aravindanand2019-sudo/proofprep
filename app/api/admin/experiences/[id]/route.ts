// PATCH { status }: approve or reject a senior's experience, then rebuild that company's insight.
import { NextResponse } from "next/server";
import { z } from "zod";
import { getExperience, setExperienceStatus, writeAudit } from "@/lib/data";
import { HttpError, parseBody } from "@/lib/server/api";
import { requireAdmin } from "@/lib/server/admin";
import { rebuildInsight } from "@/lib/server/experiences";
import { errorResponse } from "@/lib/server/session";

const Body = z.object({ status: z.enum(["approved", "rejected"]) });

export async function PATCH(request: Request, ctx: { params: Promise<{ id: string }> }) {
  try {
    const actor = await requireAdmin();
    const { id } = await ctx.params;
    const { status } = await parseBody(request, Body);
    const experience = await getExperience(id);
    if (!experience) throw new HttpError(404, "Experience not found.");
    const wasApproved = experience.status === "approved";
    await setExperienceStatus(id, status, actor.email);
    await writeAudit({
      actorEmail: actor.email,
      action: status === "approved" ? "approve_experience" : "reject_experience",
      target: `${experience.companyName} · ${experience.role} (${id})`,
    });
    if (status === "approved" || wasApproved) await rebuildInsight(experience.companyKey);
    return NextResponse.json({ ok: true });
  } catch (error) {
    if (error instanceof HttpError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    return errorResponse(error);
  }
}
