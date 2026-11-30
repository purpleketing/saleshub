import Link from "next/link";
import { requireUser } from "@/lib/dal";
import { LEAD_STAGES, listLeads, nextStep, OUTCOME_STAGES, type LeadStage } from "@/lib/data/leads";
import { formatDate } from "@/lib/format";
import { leadName } from "@/lib/leads/name";
import { StageBadge, STAGE_LABEL } from "./StageBadge";

export const metadata = { title: "Leads | Purple Pitch" };

/** Everyone we are reaching out to, with what comes next for each one. */
export default async function LeadsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await requireUser();
  const sp = await searchParams;
  const q = typeof sp.q === "string" ? sp.q : "";
  const stage = typeof sp.stage === "string" && LEAD_STAGES.includes(sp.stage as LeadStage) ? (sp.stage as LeadStage) : null;
  const leads = await listLeads({ q, stage });

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-extrabold text-purple">Leads</h1>
          <p className="mt-2 text-ink/70">Three emails per lead, filled in with their details, and where each one stands.</p>
        </div>
        <div className="flex flex-wrap gap-3">
          <Link href="/leads/importar" className="rounded-xl border border-purple-t1 bg-paper px-5 py-3 font-medium text-purple hover:bg-mist">
            Import from a sheet
          </Link>
          <Link
            href="/leads/nuevo"
            className="rounded-xl bg-purple px-5 py-3 font-extrabold text-paper hover:bg-purple-deep focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-purple"
          >
            New lead
          </Link>
        </div>
      </div>

      <form className="mt-8 flex flex-wrap gap-3" role="search">
        <input
          name="q"
          defaultValue={q}
          placeholder="Search by name, company, email"
          className="min-w-64 flex-1 rounded-xl border border-purple-t1 bg-paper px-4 py-2.5 outline-none focus-visible:ring-2 focus-visible:ring-purple"
        />
        <select
          name="stage"
          defaultValue={stage ?? ""}
          className="rounded-xl border border-purple-t1 bg-paper px-4 py-2.5 outline-none focus-visible:ring-2 focus-visible:ring-purple"
        >
          <option value="">All stages</option>
          {LEAD_STAGES.map((s) => (
            <option key={s} value={s}>
              {STAGE_LABEL[s]}
            </option>
          ))}
        </select>
        <button type="submit" className="rounded-xl border border-purple-t1 bg-paper px-5 py-2.5 font-medium text-purple hover:bg-mist">
          Filter
        </button>
      </form>

      <section className="mt-6 overflow-x-auto rounded-2xl bg-paper ring-1 ring-purple-t1">
        {leads.length === 0 ? (
          <div className="px-6 py-14 text-center">
            <p className="font-medium text-ink">{q || stage ? "No leads match that search." : "No leads yet."}</p>
            <p className="mt-1 text-sm text-ink/60">Add one, or import a whole sheet, and the three emails are ready to copy.</p>
          </div>
        ) : (
          <table className="w-full min-w-[640px] text-left text-sm">
            <thead className="bg-mist text-xs uppercase tracking-wider text-ink/60">
              <tr>
                <th className="px-6 py-3 font-semibold">Lead</th>
                <th className="px-6 py-3 font-semibold">Stage</th>
                <th className="px-6 py-3 font-semibold">Next</th>
                <th className="px-6 py-3 font-semibold">Updated</th>
                <th className="px-6 py-3 font-semibold"></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-purple-t1/60">
              {leads.map((l) => {
                const next = nextStep(l);
                return (
                  <tr key={l.id} className="hover:bg-mist/60">
                    <td className="px-6 py-4">
                      <Link href={`/leads/${l.id}`} className="font-extrabold text-purple hover:underline">
                        {leadName(l)}
                      </Link>
                      <div className="text-ink/60">
                        {[l.company, l.title].filter(Boolean).join(" · ")}
                        {l.clientId ? (
                          <>
                            {" · "}
                            <Link href={`/clientes/${l.clientId}`} className="font-medium text-emerald-700 hover:underline">
                              In Clients
                            </Link>
                          </>
                        ) : null}
                      </div>
                    </td>
                    <td className="px-6 py-4">
                      <StageBadge stage={l.stage} />
                    </td>
                    <td className="px-6 py-4">
                      {next ? (
                        <span className={next.overdue ? "font-bold text-red-700" : "text-ink/80"}>
                          Email {next.step}
                          {next.dueAt ? ` · ${next.overdue ? "was due" : "due"} ${formatDate(next.dueAt)}` : " · send now"}
                        </span>
                      ) : (
                        <span className="text-ink/50">{OUTCOME_STAGES.includes(l.stage) ? "No email pending" : "Sequence done"}</span>
                      )}
                    </td>
                    <td className="px-6 py-4 text-ink/60">{formatDate(l.updatedAt)}</td>
                    <td className="px-6 py-4 text-right">
                      <Link href={`/leads/${l.id}`} className="font-medium text-purple hover:underline">
                        Open
                      </Link>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </section>
    </div>
  );
}
