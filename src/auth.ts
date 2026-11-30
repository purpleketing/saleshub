import NextAuth from "next-auth";
import Google from "next-auth/providers/google";
import { FirestoreAdapter } from "@auth/firebase-adapter";
import { FieldValue } from "firebase-admin/firestore";
import { COLLECTIONS } from "@/lib/data/collections";
import { getDb } from "@/lib/firebase/server";

const PURPLE_DOMAIN = "@gowithpurple.com";

/**
 * Auth.js v5, Google only, database sessions stored in Firestore (spec section 4).
 *
 * Access rule: nobody gets a session unless their email is already in the
 * users collection with active = true. The Google button never creates accounts.
 *
 * Why allowDangerousEmailAccountLinking is on: admins create users by email
 * before they ever sign in, so on the first Google sign-in the user document
 * exists but has no linked account. Without linking, Auth.js rejects that login
 * with OAuthAccountNotLinked. It is safe here because the signIn callback below
 * only lets through emails Google has verified AND an admin has pre-approved.
 *
 * The config is a function so Firebase is initialized lazily at request time,
 * never during `next build`.
 */
export const { handlers, auth, signIn, signOut } = NextAuth(() => {
  const db = getDb();
  const users = db.collection(COLLECTIONS.users);

  return {
    adapter: FirestoreAdapter(db),
    session: { strategy: "database", maxAge: 60 * 60 * 24 * 30 },
    providers: [Google({ allowDangerousEmailAccountLinking: true })],
    pages: { signIn: "/login", error: "/login" },
    callbacks: {
      async signIn({ account, profile }) {
        if (account?.provider !== "google") return false;

        const email = profile?.email?.trim().toLowerCase();
        if (!email || profile?.email_verified !== true) return "/sin-acceso";

        const match = await users.where("email", "==", email).limit(1).get();
        const doc = match.docs[0];

        if (doc && doc.get("active") === true) {
          // Keep the name and photo in sync with Google on every sign-in.
          await doc.ref.update({
            name: typeof profile.name === "string" ? profile.name : doc.get("name") ?? null,
            image: typeof profile.picture === "string" ? profile.picture : doc.get("image") ?? null,
            emailVerified: new Date(),
            updatedAt: FieldValue.serverTimestamp(),
          });
          return true;
        }

        // Optional: Purple addresses can request access, pending admin approval.
        if (!doc && process.env.ALLOW_DOMAIN_SIGNUP === "true" && email.endsWith(PURPLE_DOMAIN)) {
          await users.add({
            email,
            name: typeof profile.name === "string" ? profile.name : null,
            image: null,
            emailVerified: null,
            role: "sales",
            active: false,
            createdAt: FieldValue.serverTimestamp(),
            updatedAt: FieldValue.serverTimestamp(),
          });
        }

        return "/sin-acceso";
      },
      session({ session, user }) {
        session.user.id = user.id;
        return session;
      },
    },
  };
});
