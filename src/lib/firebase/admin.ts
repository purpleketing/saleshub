import { cert, getApps, initializeApp, type App } from "firebase-admin/app";
import { getFirestore, type Firestore } from "firebase-admin/firestore";

/**
 * Firebase Admin initialization shared by the app and scripts (seed).
 * No `server-only` import here so tsx scripts can use it; app code must import
 * `@/lib/firebase/server` instead, which adds that guard.
 *
 * Everything is lazy: `next build` evaluates route modules and must work on a
 * machine without Firebase credentials.
 */

const APP_NAME = "purple-pitch";

interface ServiceAccount {
  projectId: string;
  clientEmail: string;
  privateKey: string;
}

function readServiceAccount(): ServiceAccount {
  const projectId = process.env.FIREBASE_PROJECT_ID;
  const clientEmail = process.env.FIREBASE_CLIENT_EMAIL;
  // .env files store the key on one line with literal \n sequences.
  const privateKey = process.env.FIREBASE_PRIVATE_KEY?.replace(/\\n/g, "\n");
  if (!projectId || !clientEmail || !privateKey) {
    throw new Error(
      "Firebase is not configured. Set FIREBASE_PROJECT_ID, FIREBASE_CLIENT_EMAIL and FIREBASE_PRIVATE_KEY in .env.",
    );
  }
  return { projectId, clientEmail, privateKey };
}

export function getFirebaseApp(): App {
  const existing = getApps().find((app) => app.name === APP_NAME);
  if (existing) return existing;
  const account = readServiceAccount();
  return initializeApp(
    {
      credential: cert(account),
      projectId: account.projectId,
      storageBucket: process.env.FIREBASE_STORAGE_BUCKET,
    },
    APP_NAME,
  );
}

// Firestore.settings() may run only once per instance, and dev hot reload
// re-evaluates this module, so the configured instance lives on globalThis.
const cache = globalThis as unknown as { purplePitchDb?: Firestore };

export function getDb(): Firestore {
  if (cache.purplePitchDb) return cache.purplePitchDb;
  const db = getFirestore(getFirebaseApp());
  db.settings({ ignoreUndefinedProperties: true });
  cache.purplePitchDb = db;
  return db;
}
