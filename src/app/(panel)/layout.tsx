import Image from "next/image";
import Link from "next/link";
import { signOut } from "@/auth";
import { Isotype } from "@/components/brand/Brand";
import { requireUser } from "@/lib/dal";
import { SidebarNav, type NavItem } from "./SidebarNav";

/**
 * Panel chrome for every signed-in screen except the fullscreen presenter:
 * a fixed menu on the left, like an app, that turns into a top bar on phones.
 */
export default async function PanelLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser();
  const firstName = user.name?.split(" ")[0] ?? user.email;
  const items: NavItem[] = [
    { href: "/", label: "Dashboard", icon: "dashboard" },
    { href: "/leads", label: "Leads", icon: "leads" },
    { href: "/clientes", label: "Clients", icon: "clients" },
    { href: "/presentar/demo", label: "Demo pitch", icon: "pitch" },
    ...(user.role === "admin" ? [{ href: "/admin/usuarios", label: "Users", icon: "users" as const }] : []),
  ];

  const avatar = user.image ? (
    <Image src={user.image} alt="" width={36} height={36} className="h-9 w-9 shrink-0 rounded-full" unoptimized />
  ) : (
    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-purple-t1 text-sm font-extrabold text-purple">
      {firstName.charAt(0).toUpperCase()}
    </span>
  );
  const signOutForm = (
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
  );

  return (
    <div className="flex min-h-full flex-1 bg-mist">
      {/* Isotype, not the full logo: the full logo's minimum is 236 px (spec 12.3). */}
      <aside className="sticky top-0 hidden h-screen w-60 shrink-0 flex-col border-r border-purple-t1 bg-paper lg:flex">
        <Link href="/" aria-label="Purple Pitch home" className="flex h-16 items-center gap-3 px-5">
          <Isotype size={32} />
          <span className="font-extrabold text-purple">Purple Pitch</span>
        </Link>
        <div className="mt-2 flex-1">
          <SidebarNav items={items} variant="column" />
        </div>
        <div className="border-t border-purple-t1 p-4">
          <div className="flex items-center gap-3">
            {avatar}
            <div className="min-w-0 flex-1">
              {user.name && user.name !== user.email ? (
                <>
                  <p className="truncate text-sm font-bold text-ink">{user.name}</p>
                  <p className="truncate text-xs text-ink/55">{user.email}</p>
                </>
              ) : (
                <p className="truncate text-sm font-bold text-ink" title={user.email}>
                  {user.email}
                </p>
              )}
            </div>
          </div>
          <div className="mt-2 flex justify-end">{signOutForm}</div>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="border-b border-purple-t1 bg-paper lg:hidden">
          <div className="flex h-14 items-center gap-3 px-4">
            <Link href="/" aria-label="Purple Pitch home" className="flex items-center gap-2">
              <Isotype size={28} />
              <span className="font-extrabold text-purple">Purple Pitch</span>
            </Link>
            <div className="ml-auto flex items-center gap-2">
              {avatar}
              {signOutForm}
            </div>
          </div>
          <SidebarNav items={items} variant="row" />
        </header>

        <main className="mx-auto w-full max-w-6xl flex-1 px-5 py-8 sm:px-8 lg:px-10 lg:py-10">{children}</main>
      </div>
    </div>
  );
}
