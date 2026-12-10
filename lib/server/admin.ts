// Roles and admin checks. Super-admins come from the SUPER_ADMIN_EMAILS env var (so the owner
// can never be locked out); admins live in admins/{email}. Always checked on the server.
import { DEMO_UID } from "@/lib/auth/constants";
import { getAdminDoc, getUserDoc, normalizeEmail } from "@/lib/data";
import type { Role } from "@/lib/schemas";
import { HttpError } from "./api";
import { requireUid } from "./session";

export function superAdminEmails(): string[] {
  return (process.env.SUPER_ADMIN_EMAILS ?? "")
    .split(",")
    .map(normalizeEmail)
    .filter((e) => e.includes("@"));
}

export function isSuperAdminEmail(email: string): boolean {
  return superAdminEmails().includes(normalizeEmail(email));
}

export async function roleForEmail(email: string): Promise<Role> {
  if (isSuperAdminEmail(email)) return "superadmin";
  return (await getAdminDoc(email)) ? "admin" : "user";
}

export type Viewer = { uid: string; email: string; name: string; role: Role };

/** The signed-in user with their role, or null. The shared demo account is never an admin. */
export async function getViewer(uid: string): Promise<Viewer | null> {
  const user = await getUserDoc(uid);
  if (!user) return null;
  const role = uid === DEMO_UID ? "user" : await roleForEmail(user.email);
  return { uid, email: normalizeEmail(user.email), name: user.name, role };
}

export function isAdminRole(role: Role): boolean {
  return role === "admin" || role === "superadmin";
}

/** For routes: the signed-in admin, or throws 401/403. */
export async function requireAdmin(): Promise<Viewer> {
  const viewer = await getViewer(await requireUid());
  if (!viewer || !isAdminRole(viewer.role)) throw new HttpError(403, "Admins only.");
  return viewer;
}

/** For routes that manage admins. */
export async function requireSuperAdmin(): Promise<Viewer> {
  const viewer = await requireAdmin();
  if (viewer.role !== "superadmin") throw new HttpError(403, "Only super-admins can manage admins.");
  return viewer;
}
