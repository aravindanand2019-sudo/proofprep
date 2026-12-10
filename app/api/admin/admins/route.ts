// Admin management. GET: anyone with admin rights. POST/DELETE: super-admins only.
import { NextResponse } from "next/server";
import { z } from "zod";
import { addAdmin, listAdmins, normalizeEmail, removeAdmin, writeAudit } from "@/lib/data";
import { HttpError, parseBody } from "@/lib/server/api";
import {
  isSuperAdminEmail,
  requireAdmin,
  requireSuperAdmin,
  superAdminEmails,
} from "@/lib/server/admin";
import { errorResponse } from "@/lib/server/session";

const EmailBody = z.object({ email: z.email("Enter a valid email address").max(254) });

async function handle(fn: () => Promise<unknown>): Promise<NextResponse> {
  try {
    return NextResponse.json(await fn());
  } catch (error) {
    if (error instanceof HttpError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    return errorResponse(error);
  }
}

async function snapshot() {
  return {
    superAdmins: superAdminEmails(),
    admins: (await listAdmins()).map((a) => ({
      email: a.email,
      addedBy: a.addedBy,
      addedAt: a.addedAt.toISOString(),
    })),
  };
}

export async function GET() {
  return handle(async () => {
    await requireAdmin();
    return snapshot();
  });
}

export async function POST(request: Request) {
  return handle(async () => {
    const actor = await requireSuperAdmin();
    const email = normalizeEmail((await parseBody(request, EmailBody)).email);
    if (isSuperAdminEmail(email)) throw new HttpError(400, "That person is already a super-admin.");
    await addAdmin(email, actor.email);
    await writeAudit({ actorEmail: actor.email, action: "add_admin", target: email });
    return snapshot();
  });
}

export async function DELETE(request: Request) {
  return handle(async () => {
    const actor = await requireSuperAdmin();
    const email = normalizeEmail((await parseBody(request, EmailBody)).email);
    if (isSuperAdminEmail(email)) {
      throw new HttpError(400, "Super-admins are set in the server environment and can't be removed here.");
    }
    if (email === actor.email) throw new HttpError(400, "You can't remove yourself.");
    await removeAdmin(email);
    await writeAudit({ actorEmail: actor.email, action: "remove_admin", target: email });
    return snapshot();
  });
}
