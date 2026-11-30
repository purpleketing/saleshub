"use server";

import { revalidatePath } from "next/cache";
import { FieldValue } from "firebase-admin/firestore";
import { z } from "zod";
import { COLLECTIONS, ROLES } from "@/lib/data/collections";
import { requireRole } from "@/lib/dal";
import { getDb } from "@/lib/firebase/server";

export type ActionState = { ok: boolean; message: string } | null;

const RoleSchema = z.enum(ROLES);

const AddUserSchema = z.object({
  email: z.string().trim().toLowerCase().pipe(z.email({ error: "Enter a valid email address." })),
  role: RoleSchema,
});

/**
 * Admins pre-approve an email so that person can sign in with Google (spec section 4.5).
 * Firestore has no unique constraints, so the check and the write run in one
 * transaction to avoid two documents with the same email.
 */
export async function addUser(_prev: ActionState, formData: FormData): Promise<ActionState> {
  await requireRole("admin");
  const parsed = AddUserSchema.safeParse({ email: formData.get("email"), role: formData.get("role") });
  if (!parsed.success) return { ok: false, message: parsed.error.issues[0]?.message ?? "Check the form." };
  const { email, role } = parsed.data;

  const db = getDb();
  const users = db.collection(COLLECTIONS.users);

  const outcome = await db.runTransaction(async (tx) => {
    const existing = await tx.get(users.where("email", "==", email).limit(1));
    const doc = existing.docs[0];
    if (doc?.get("active") === true) return "exists" as const;
    if (doc) {
      tx.update(doc.ref, { role, active: true, updatedAt: FieldValue.serverTimestamp() });
      return "restored" as const;
    }
    tx.create(users.doc(), {
      email,
      name: null,
      image: null,
      emailVerified: null,
      role,
      active: true,
      createdAt: FieldValue.serverTimestamp(),
      updatedAt: FieldValue.serverTimestamp(),
    });
    return "created" as const;
  });

  if (outcome === "exists") return { ok: false, message: "That email already has access." };
  revalidatePath("/admin/usuarios");
  return { ok: true, message: `${email} can now sign in.` };
}

const IdSchema = z.string().min(1);

export async function setUserActive(formData: FormData): Promise<void> {
  const admin = await requireRole("admin");
  const id = IdSchema.parse(formData.get("id"));
  const active = formData.get("active") === "true";
  // An admin cannot lock themselves out.
  if (id === admin.id && !active) return;

  const db = getDb();
  await db.collection(COLLECTIONS.users).doc(id).update({ active, updatedAt: FieldValue.serverTimestamp() });

  // Deactivating also ends every open session right away.
  if (!active) {
    const sessions = await db.collection(COLLECTIONS.sessions).where("userId", "==", id).get();
    const batch = db.batch();
    sessions.docs.forEach((s) => batch.delete(s.ref));
    await batch.commit();
  }
  revalidatePath("/admin/usuarios");
}

export async function setUserRole(formData: FormData): Promise<void> {
  const admin = await requireRole("admin");
  const id = IdSchema.parse(formData.get("id"));
  const role = RoleSchema.parse(formData.get("role"));
  // An admin cannot remove their own admin role.
  if (id === admin.id && role !== "admin") return;

  await getDb().collection(COLLECTIONS.users).doc(id).update({ role, updatedAt: FieldValue.serverTimestamp() });
  revalidatePath("/admin/usuarios");
}
