import Link from "next/link";
import { requireUser } from "@/lib/dal";
import { CLIENT_STATUSES, listClients } from "@/lib/data/clients";
import type { ClientStatus } from "@/lib/data/collections";
import { formatDate, STATUS_LABEL } from "@/lib/format";
import { StatusBadge } from "./StatusBadge";

export const metadata = { title: "Clients | Purple Pitch" };

/** Every active client, with a search box and a status filter. */
export default async function ClientsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await requireUser();
  const sp = await searchParams;
  const q = typeof sp.q === "string" ? sp.q : "";
  const status = typeof sp.status === "string" && CLIENT_STATUSES.includes(sp.status as ClientStatus) ? (sp.status as ClientStatus) : null;
  const clients = await listClients({ q, status });

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-extrabold text-purple">Clients</h1>
          <p className="mt-2 text-ink/70">Each client has their own presentation with their own numbers.</p>
        </div>
        <Link
          href="/clientes/nuevo"
          className="rounded-xl bg-purple px-5 py-3 font-extrabold text-paper hover:bg-purple-deep focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-purple"
        >
          New client
        </Link>
      </div>

      <form className="mt-8 flex flex-wrap gap-3" role="search">
        <input
          name="q"
          defaultValue={q}
          placeholder="Search by name, company, email"
          className="min-w-64 flex-1 rounded-xl border border-purple-t1 bg-paper px-4 py-2.5 outline-none focus-visible:ring-2 focus-visible:ring-purple"
        />
        <select
          name="status"
          defaultValue={status ?? ""}
          className="rounded-xl border border-purple-t1 bg-paper px-4 py-2.5 outline-none focus-visible:ring-2 focus-visible:ring-purple"
        >
          <option value="">All statuses</option>
          {CLIENT_STATUSES.map((s) => (
            <option key={s} value={s}>
              {STATUS_LABEL[s]}
            </option>
          ))}
        </select>
        <button type="submit" className="rounded-xl border border-purple-t1 bg-paper px-5 py-2.5 font-medium text-purple hover:bg-mist">
          Filter
        </button>
      </form>

      <section className="mt-6 overflow-x-auto rounded-2xl bg-paper ring-1 ring-purple-t1">
        {clients.length === 0 ? (
          <div className="px-6 py-14 text-center">
            <p className="font-medium text-ink">{q || status ? "No clients match that search." : "You have no clients yet."}</p>
            <p className="mt-1 text-sm text-ink/60">Create one and its presentation is ready to edit right away.</p>
          </div>
        ) : (
          <table className="w-full min-w-[640px] text-left text-sm">
            <thead className="bg-mist text-xs uppercase tracking-wider text-ink/60">
              <tr>
                <th className="px-6 py-3 font-semibold">Client</th>
                <th className="px-6 py-3 font-semibold">Industry</th>
                <th className="px-6 py-3 font-semibold">Status</th>
                <th className="px-6 py-3 font-semibold">Updated</th>
                <th className="px-6 py-3 font-semibold"></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-purple-t1/60">
              {clients.map((c) => (
                <tr key={c.id} className="hover:bg-mist/60">
                  <td className="px-6 py-4">
                    <Link href={`/clientes/${c.id}`} className="font-extrabold text-purple hover:underline">
                      {c.name}
                    </Link>
                    {c.companyName ? <div className="text-ink/60">{c.companyName}</div> : null}
                  </td>
                  <td className="px-6 py-4 text-ink/80">{c.industry ?? ""}</td>
                  <td className="px-6 py-4">
                    <StatusBadge status={c.status} />
                  </td>
                  <td className="px-6 py-4 text-ink/60">{formatDate(c.updatedAt)}</td>
                  <td className="px-6 py-4 text-right">
                    <Link href={`/clientes/${c.id}`} className="font-medium text-purple hover:underline">
                      Open
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>
    </div>
  );
}
