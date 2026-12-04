import Image from "next/image";
import Link from "next/link";
import { signOut } from "@/auth";
import { Isotype } from "@/components/brand/Brand";
import { requireUser } from "@/lib/dal";
import { TopNav } from "./TopNav";

/**
 * Panel chrome for the light version: one top bar with the places the app has
 * (clients, the base presentation and the draft), the signed-in user and Sign out. The fullscreen presenter sits outside it.
 */
export default async function PanelLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser();
  const firstName = user.name?.split(" ")[0] ?? user.email;

  return (
    <div className="flex min-h-full flex-1 flex-col bg-mist">
      <header className="sticky top-0 z-10 border-b border-purple-t1 bg-paper">
        <div className="mx-auto flex w-full max-w-6xl flex-wrap items-center gap-x-6 gap-y-2 px-5 py-3 sm:px-8">
          {/* Isotype, not the full logo: the full logo's minimum is 236 px (spec 12.3). */}
          <Link href="/clientes" aria-label="Sales Presentation home" className="flex items-center gap-2.5">
            <Isotype size={30} />
            <span className="font-extrabold text-purple">Sales Presentation</span>
          </Link>

          <div className="order-last w-full sm:order-none sm:w-auto">
            <TopNav />
          </div>

          <div className="ml-auto flex items-center gap-2">
            {user.image ? (
              <Image src={user.image} alt="" width={32} height={32} className="h-8 w-8 shrink-0 rounded-full" unoptimized />
            ) : (
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-purple-t1 text-sm font-extrabold text-purple">
                {firstName.charAt(0).toUpperCase()}
              </span>
            )}
            <span className="hidden max-w-40 truncate text-sm font-medium text-ink/75 md:block" title={user.email}>
              {firstName}
            </span>
            <form
              action={async () => {
                "use server";
                await signOut({ redirectTo: "/login" });
              }}
            >
              <button
                type="submit"
                className="rounded-lg px-2.5 py-1.5 text-xs font-bold text-purple hover:bg-mist focus-visible:outline-2 focus-visible:outline-purple"
              >
                Sign out
              </button>
            </form>
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-6xl flex-1 px-5 py-8 sm:px-8 lg:py-10">{children}</main>
    </div>
  );
}
