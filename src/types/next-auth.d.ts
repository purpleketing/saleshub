import type { DefaultSession } from "next-auth";

declare module "next-auth" {
  /** The session always carries the user id; role and active are read fresh from the database in the DAL. */
  interface Session {
    user: { id: string } & DefaultSession["user"];
  }
}
