/**
 * Seed Firestore with the Purple users and deck template version 1.
 * Run with `npm run db:seed`.
 *
 * Emails come from the environment so nobody's address is hard-coded:
 *   SEED_ADMIN_EMAILS="tarek@gowithpurple.com,ceo@gowithpurple.com"
 *   SEED_SALES_EMAILS="alex@gowithpurple.com"
 * Safe to run more than once: users are matched by email and v1 is only created if missing.
 */
import "dotenv/config";
import { FieldValue } from "firebase-admin/firestore";
import { COLLECTIONS, type Role } from "../src/lib/data/collections";
import { deckContent } from "../src/lib/deck/content";
import { getDb } from "../src/lib/firebase/admin";

function emails(variable: string): string[] {
  return (process.env[variable] ?? "")
    .split(",")
    .map((e) => e.trim().toLowerCase())
    .filter((e) => e.includes("@"));
}

async function main() {
  const plan: { email: string; role: Role }[] = [
    ...emails("SEED_ADMIN_EMAILS").map((email) => ({ email, role: "admin" as const })),
    ...emails("SEED_SALES_EMAILS").map((email) => ({ email, role: "sales" as const })),
  ];
  if (!plan.some((p) => p.role === "admin")) {
    throw new Error("SEED_ADMIN_EMAILS is empty. At least one admin is needed to manage access.");
  }

  const db = getDb();
  const users = db.collection(COLLECTIONS.users);
  let firstAdminId: string | null = null;

  for (const { email, role } of plan) {
    const id = await db.runTransaction(async (tx) => {
      const existing = await tx.get(users.where("email", "==", email).limit(1));
      const doc = existing.docs[0];
      if (doc) {
        tx.update(doc.ref, { role, active: true, updatedAt: FieldValue.serverTimestamp() });
        return doc.id;
      }
      const ref = users.doc();
      tx.create(ref, {
        email,
        name: null,
        image: null,
        emailVerified: null,
        role,
        active: true,
        createdAt: FieldValue.serverTimestamp(),
        updatedAt: FieldValue.serverTimestamp(),
      });
      return ref.id;
    });
    if (role === "admin" && !firstAdminId) firstAdminId = id;
    console.log(`user  ${role.padEnd(6)} ${email}`);
  }

  const templateRef = db.collection(COLLECTIONS.deckTemplates).doc(String(deckContent.version));
  const template = await templateRef.get();
  if (template.exists) {
    console.log(`deck  template v${deckContent.version} already published, left unchanged`);
  } else {
    await templateRef.create({
      version: deckContent.version,
      // JSON round trip drops undefined values, which Firestore rejects.
      content: JSON.parse(JSON.stringify(deckContent)) as Record<string, unknown>,
      publishedAt: FieldValue.serverTimestamp(),
      createdById: firstAdminId,
      createdAt: FieldValue.serverTimestamp(),
      updatedAt: FieldValue.serverTimestamp(),
    });
    console.log(`deck  template v${deckContent.version} published`);
  }
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
