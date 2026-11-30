import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { COLLECTIONS, parseRole, type Role } from "@/lib/data/collections";
import { getDb } from "@/lib/firebase/server";

/**
 * Data access layer: the real authorization check (the proxy is only optimistic).
 * Every page, Server Action and Route Handler that touches data calls one of these.
 * Role and active status are read from Firestore on each request, so an admin
 * deactivating someone takes effect immediately, not when their session expires.
 */

export interface CurrentUser {
  id: string;
  email: string;
  name: string | null;
  image: string | null;
  role: Role;
}

type Lookup = { state: "signed-out" } | { state: "inactive" } | { state: "ok"; user: CurrentUser };

const lookupCurrentUser = cache(async (): Promise<Lookup> => {
  const session = await auth();
  const id = session?.user?.id;
  if (!id) return { state: "signed-out" };

  const snap = await getDb().collection(COLLECTIONS.users).doc(id).get();
  if (!snap.exists) return { state: "signed-out" };
  if (snap.get("active") !== true) return { state: "inactive" };

  const name = snap.get("name");
  const image = snap.get("image");
  return {
    state: "ok",
    user: {
      id: snap.id,
      email: String(snap.get("email")),
      name: typeof name === "string" ? name : null,
      image: typeof image === "string" ? image : null,
      role: parseRole(snap.get("role")),
    },
  };
});

/** Returns the signed-in, active user, or null. Never redirects. */
export async function getCurrentUser(): Promise<CurrentUser | null> {
  const result = await lookupCurrentUser();
  return result.state === "ok" ? result.user : null;
}

/** Redirects to /login when signed out and to /sin-acceso when deactivated. */
export async function requireUser(): Promise<CurrentUser> {
  const result = await lookupCurrentUser();
  if (result.state === "signed-out") redirect("/login");
  if (result.state === "inactive") redirect("/sin-acceso");
  return result.user;
}

/** Same as requireUser, and also sends users without one of the roles back to the dashboard. */
export async function requireRole(...roles: Role[]): Promise<CurrentUser> {
  const user = await requireUser();
  if (!roles.includes(user.role)) redirect("/");
  return user;
}
