import Link from "next/link";
import { Logo } from "@/components/brand/Brand";

export const metadata = { title: "No access | Purple Pitch" };

/** Shown when a Google account signs in but is not in the users table, or is inactive. */
export default function NoAccessPage() {
  return (
    <main className="flex flex-1 items-center justify-center bg-mist px-6 py-16">
      <div className="w-full max-w-md rounded-3xl bg-paper p-10 text-center shadow-sm ring-1 ring-purple-t1">
        <div className="mx-auto w-fit">
          <Logo variant="color" width={140} />
        </div>
        <h1 className="mt-8 text-3xl font-extrabold text-purple">Your account does not have access.</h1>
        <p className="mt-4 leading-relaxed text-ink/75">
          Ask an administrator to add your email to Purple Pitch, then sign in again.
        </p>
        <Link
          href="/login"
          className="mt-8 inline-block rounded-xl bg-purple px-6 py-3 font-extrabold text-paper hover:bg-purple-deep focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-purple"
        >
          Back to sign in
        </Link>
      </div>
    </main>
  );
}
