import "server-only";

/** App entry point for Firebase Admin. Importing this from a Client Component fails the build on purpose. */
export { getDb, getFirebaseApp } from "./admin";
