import Link from "next/link";
import { notFound } from "next/navigation";
import { requireUser } from "@/lib/dal";
import { getClient, listNotes, listPresentations } from "@/lib/data/clients";
import { formatDate, formatDateTime } from "@/lib/format";
import { StatusBadge } from "../StatusBadge";
import { addNoteAction } from "../actions";

export const metadata = { title: "Client | Purple Pitch" };

/** The client's record: details, notes and their presentations. */
export default async function ClientPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireUser();
  const { id } = await params;
  const client = await getClient(id);
  if (!client) notFound();
  const [notes, presentations] = await Promise.all([listNotes(id), listPresentations(id)]);
  const main = presentations[0];
  const canEdit = user.role !== "viewer";

  const details: [string, string | null][] = [
    ["Company", client.companyName],
    ["Industry", client.industry],
    ["Website", client.website],
    ["Email", client.email],
    ["Phone", client.phone],
    ["Country", client.country],
    ["Time zone", client.timezone],
    ["Created", formatDate(client.createdAt)],
  ];

  return (
    <div>
      <Link href="/clientes" className="text-sm font-medium text-purple hover:underline">
        Back to clients
      </Link>

      <div className="mt-3 flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex items-center gap-3">
            <h1 className="text-3xl font-extrabold text-purple">{client.name}</h1>
            <StatusBadge status={client.status} />
          </div>
          {client.companyName ? <p className="mt-1 text-ink/70">{client.companyName}</p> : null}
          {client.leadId ? (
            <p className="mt-1 text-sm text-ink/60">
              Came in as a lead ·{" "}
              <Link href={`/leads/${client.leadId}`} className="font-medium text-purple hover:underline">
                Open lead
              </Link>
            </p>
          ) : null}
        </div>
        <div className="flex flex-wrap gap-2">
          {main ? (
            <>
              <a
                href={`/presentar/${main.id}`}
                target="_blank"
                rel="noreferrer"
                className="rounded-xl bg-purple px-5 py-2.5 font-extrabold text-paper hover:bg-purple-deep"
              >
                Present
              </a>
              {canEdit ? (
                <Link
                  href={`/presentaciones/${main.id}/editar`}
                  className="rounded-xl border border-purple px-5 py-2.5 font-extrabold text-purple hover:bg-mist"
                >
                  Edit numbers
                </Link>
              ) : null}
            </>
          ) : null}
          {canEdit ? (
            <Link href={`/clientes/${client.id}/editar`} className="rounded-xl px-4 py-2.5 font-medium text-purple hover:bg-mist">
              Edit client
            </Link>
          ) : null}
        </div>
      </div>

      <div className="mt-8 grid gap-6 lg:grid-cols-3">
        <section className="rounded-2xl bg-paper p-6 ring-1 ring-purple-t1">
          <h2 className="font-extrabold text-ink">Details</h2>
          <dl className="mt-4 grid gap-3 text-sm">
            {details.map(([k, v]) => (
              <div key={k} className="grid grid-cols-[110px_1fr] gap-2">
                <dt className="text-ink/60">{k}</dt>
                <dd className="font-medium text-ink">
                  {k === "Website" && v ? (
                    <a href={v.startsWith("http") ? v : `https://${v}`} target="_blank" rel="noreferrer" className="text-purple hover:underline">
                      {v}
                    </a>
                  ) : (
                    (v ?? <span className="text-ink/40">Not set</span>)
                  )}
                </dd>
              </div>
            ))}
          </dl>
        </section>

        <section className="rounded-2xl bg-paper p-6 ring-1 ring-purple-t1 lg:col-span-2">
          <h2 className="font-extrabold text-ink">Notes</h2>
          {canEdit ? (
            <form action={addNoteAction} className="mt-4 flex flex-col gap-2">
              <input type="hidden" name="clientId" value={client.id} />
              <textarea
                name="body"
                required
                maxLength={2000}
                rows={3}
                placeholder="What was said, what they need, what comes next"
                className="rounded-xl border border-purple-t1 bg-paper px-4 py-2.5 outline-none focus-visible:ring-2 focus-visible:ring-purple"
              />
              <div>
                <button type="submit" className="rounded-xl bg-purple px-4 py-2 text-sm font-extrabold text-paper hover:bg-purple-deep">
                  Add note
                </button>
              </div>
            </form>
          ) : null}
          <ul className="mt-5 flex flex-col gap-3">
            {notes.length === 0 ? <li className="text-sm text-ink/50">No notes yet.</li> : null}
            {notes.map((n) => (
              <li key={n.id} className="rounded-xl bg-mist px-4 py-3">
                <p className="whitespace-pre-line text-sm text-ink">{n.body}</p>
                <p className="mt-2 text-xs text-ink/50">
                  {n.authorName} · {formatDateTime(n.createdAt)}
                </p>
              </li>
            ))}
          </ul>
        </section>
      </div>

      <section className="mt-6 overflow-x-auto rounded-2xl bg-paper ring-1 ring-purple-t1">
        <div className="px-6 pt-6">
          <h2 className="font-extrabold text-ink">Presentations</h2>
        </div>
        <table className="mt-4 w-full min-w-[640px] text-left text-sm">
          <thead className="bg-mist text-xs uppercase tracking-wider text-ink/60">
            <tr>
              <th className="px-6 py-3 font-semibold">Title</th>
              <th className="px-6 py-3 font-semibold">Status</th>
              <th className="px-6 py-3 font-semibold">Last presented</th>
              <th className="px-6 py-3 font-semibold">Updated</th>
              <th className="px-6 py-3 font-semibold"></th>
            </tr>
          </thead>
          <tbody className="divide-y divide-purple-t1/60">
            {presentations.map((p) => (
              <tr key={p.id}>
                <td className="px-6 py-4 font-medium text-ink">{p.title}</td>
                <td className="px-6 py-4">
                  <StatusBadge status={p.status} />
                </td>
                <td className="px-6 py-4 text-ink/60">{p.lastPresentedAt ? formatDateTime(p.lastPresentedAt) : "Not yet"}</td>
                <td className="px-6 py-4 text-ink/60">{formatDate(p.updatedAt)}</td>
                <td className="px-6 py-4 text-right">
                  <div className="flex justify-end gap-4">
                    {canEdit ? (
                      <Link href={`/presentaciones/${p.id}/editar`} className="font-medium text-purple hover:underline">
                        Edit numbers
                      </Link>
                    ) : null}
                    <a href={`/presentar/${p.id}`} target="_blank" rel="noreferrer" className="font-medium text-purple hover:underline">
                      Present
                    </a>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    </div>
  );
}
