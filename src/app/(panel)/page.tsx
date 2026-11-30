import Link from "next/link";
import { requireUser } from "@/lib/dal";
import { listClients } from "@/lib/data/clients";
import { listLeads, nextStep } from "@/lib/data/leads";
import { formatDate } from "@/lib/format";
import { leadName } from "@/lib/leads/name";
import { StatusBadge } from "./clientes/StatusBadge";
import { StageBadge } from "./leads/StageBadge";

export const metadata = { title: "Dashboard | Purple Pitch" };

/** The hub's front door: the latest clients and the base pitch. */
export default async function DashboardPage() {
  const user = await requireUser();
  const firstName = user.name?.split(" ")[0];
  const [clients, leads] = await Promise.all([listClients({ limit: 6 }), listLeads()]);
  const canEdit = user.role !== "viewer";
  // Leads with an email due, the overdue ones first, then by due date.
  const due = leads
    .map((l) => ({ lead: l, next: nextStep(l) }))
    .filter((x): x is { lead: (typeof leads)[number]; next: NonNullable<ReturnType<typeof nextStep>> } => x.next !== null)
    .sort((a, b) => (a.next.dueAt?.getTime() ?? 0) - (b.next.dueAt?.getTime() ?? 0))
    .slice(0, 6);

  return (
    <div>
      <h1 className="text-3xl font-extrabold text-purple">{firstName ? `Welcome, ${firstName}.` : "Welcome."}</h1>
      <p className="mt-2 text-ink/70">Prepare a pitch for a client, then present it or export it as a PDF.</p>

      <div className="mt-10 grid gap-6 md:grid-cols-3">
        <section className="rounded-2xl bg-paper p-6 ring-1 ring-purple-t1 md:col-span-3">
          <div className="flex items-center justify-between gap-4">
            <h2 className="font-extrabold text-ink">Leads to email</h2>
            <div className="flex items-center gap-3 text-sm">
              <Link href="/leads" className="font-medium text-purple hover:underline">
                All leads
              </Link>
              {canEdit ? (
                <Link href="/leads/nuevo" className="rounded-lg bg-purple px-3 py-1.5 font-bold text-paper hover:bg-purple-deep">
                  New lead
                </Link>
              ) : null}
            </div>
          </div>
          {due.length === 0 ? (
            <p className="mt-4 text-sm text-ink/60">Nothing waiting. Add a lead and its three emails are ready to copy.</p>
          ) : (
            <ul className="mt-5 divide-y divide-purple-t1/60">
              {due.map(({ lead, next }) => (
                <li key={lead.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                  <div className="min-w-0">
                    <Link href={`/leads/${lead.id}`} className="font-extrabold text-purple hover:underline">
                      {leadName(lead)}
                    </Link>
                    <span className="ml-2 text-sm text-ink/60">{lead.company}</span>
                  </div>
                  <div className="flex items-center gap-3 text-sm">
                    <span className={next.overdue ? "font-bold text-red-700" : "text-ink/80"}>
                      Email {next.step}
                      {next.dueAt ? ` · ${next.overdue ? "was due" : "due"} ${formatDate(next.dueAt)}` : " · send now"}
                    </span>
                    <StageBadge stage={lead.stage} />
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="rounded-2xl bg-paper p-6 ring-1 ring-purple-t1 md:col-span-2">
          <div className="flex items-center justify-between gap-4">
            <h2 className="font-extrabold text-ink">Recent clients</h2>
            <div className="flex items-center gap-3 text-sm">
              <Link href="/clientes" className="font-medium text-purple hover:underline">
                All clients
              </Link>
              {canEdit ? (
                <Link
                  href="/clientes/nuevo"
                  className="rounded-lg bg-purple px-3 py-1.5 font-bold text-paper hover:bg-purple-deep"
                >
                  New client
                </Link>
              ) : null}
            </div>
          </div>

          {clients.length === 0 ? (
            <div className="mt-6 rounded-xl border border-dashed border-purple-t2 px-6 py-10 text-center">
              <p className="font-medium text-ink">You have no clients yet.</p>
              <p className="mt-1 text-sm text-ink/60">Create the first one and its presentation is ready to edit right away.</p>
            </div>
          ) : (
            <ul className="mt-5 divide-y divide-purple-t1/60">
              {clients.map((c) => (
                <li key={c.id} className="flex items-center justify-between gap-4 py-3">
                  <div className="min-w-0">
                    <Link href={`/clientes/${c.id}`} className="font-extrabold text-purple hover:underline">
                      {c.name}
                    </Link>
                    <div className="truncate text-sm text-ink/60">
                      {[c.companyName, c.industry].filter(Boolean).join(" · ") || "Updated " + formatDate(c.updatedAt)}
                    </div>
                  </div>
                  <StatusBadge status={c.status} />
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="rounded-2xl bg-paper p-6 ring-1 ring-purple-t1">
          <h2 className="font-extrabold text-ink">Quick access</h2>
          <p className="mt-2 text-sm text-ink/60">The base pitch with the default Purple prices.</p>
          <Link
            href="/presentar/demo"
            className="mt-6 inline-block rounded-xl bg-purple px-5 py-3 font-extrabold text-paper hover:bg-purple-deep focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-purple"
          >
            Present the demo pitch
          </Link>
          <Link
            href="/presentar/borrador"
            className="mt-3 ml-0 inline-block rounded-xl px-5 py-3 font-extrabold text-purple ring-1 ring-purple-t2 hover:bg-mist focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-purple sm:ml-3"
          >
            View the draft pitch
          </Link>
          <p className="mt-3 text-xs text-ink/50">Down or space to move, 1 to 9 to jump to a section, F for fullscreen.</p>
        </section>
      </div>
    </div>
  );
}
