import Link from "next/link";
import { notFound } from "next/navigation";
import { requireUser } from "@/lib/dal";
import { getLead, listLeadNotes, nextStep, OUTCOME_STAGES } from "@/lib/data/leads";
import { renderSequence } from "@/lib/leads/emails";
import { formatDate, formatDateTime } from "@/lib/format";
import { leadName } from "@/lib/leads/name";
import { StageBadge, STAGE_LABEL } from "../StageBadge";
import { addLeadNoteAction, markEmailSentAction, sendToClientsAction, setLeadStageAction } from "../actions";
import { CopyButtons } from "./EmailCard";

export const metadata = { title: "Lead | Purple Pitch" };

/** One lead: their details, the three emails ready to copy, where they stand and the notes. */
export default async function LeadPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireUser();
  const { id } = await params;
  const lead = await getLead(id);
  if (!lead) notFound();
  const notes = await listLeadNotes(id);
  const canEdit = user.role !== "viewer";
  const emails = renderSequence({ firstName: lead.firstName, company: lead.company, sender: lead.sender });
  const next = nextStep(lead);

  const details: [string, string | null][] = [
    ["Company", lead.company],
    ["Title", lead.title],
    ["Email", lead.email],
    ["Website", lead.website],
    ["Source", lead.source],
    ["Signed by", lead.sender],
    ["Added", formatDate(lead.createdAt)],
  ];

  return (
    <div>
      <Link href="/leads" className="text-sm font-medium text-purple hover:underline">
        Back to leads
      </Link>

      <div className="mt-3 flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex items-center gap-3">
            <h1 className="text-3xl font-extrabold text-purple">{leadName(lead)}</h1>
            <StageBadge stage={lead.stage} />
          </div>
          <p className="mt-1 text-ink/70">{[lead.company, lead.title].filter(Boolean).join(" · ")}</p>
          {next ? (
            <p className={`mt-2 text-sm font-bold ${next.overdue ? "text-red-700" : "text-purple"}`}>
              Next: Email {next.step}
              {next.dueAt ? ` · ${next.overdue ? "was due" : "due"} ${formatDate(next.dueAt)}` : ", ready to send"}
            </p>
          ) : null}
          {lead.clientId ? (
            <p className="mt-2 text-sm font-bold text-emerald-700">
              In Clients as {lead.company} ·{" "}
              <Link href={`/clientes/${lead.clientId}`} className="underline hover:text-emerald-900">
                Open client
              </Link>
            </p>
          ) : null}
        </div>
        {canEdit ? (
          <div className="flex flex-wrap gap-2">
            {!lead.clientId ? (
              <form action={sendToClientsAction}>
                <input type="hidden" name="id" value={lead.id} />
                <button type="submit" className="rounded-xl border border-purple px-5 py-2.5 font-extrabold text-purple hover:bg-mist">
                  Send to Clients
                </button>
              </form>
            ) : null}
            <Link href={`/leads/${lead.id}/editar`} className="rounded-xl px-4 py-2.5 font-medium text-purple hover:bg-mist">
              Edit lead
            </Link>
          </div>
        ) : null}
      </div>

      <div className="mt-8 grid gap-6 lg:grid-cols-3">
        <div className="flex flex-col gap-6 lg:col-span-2">
          {emails.map((email) => {
            const sentAt = lead.sentAt[email.step];
            const isNext = next?.step === email.step;
            return (
              <section
                key={email.step}
                className={`rounded-2xl bg-paper p-6 ring-1 ${isNext ? "ring-2 ring-purple" : "ring-purple-t1"}`}
              >
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="font-extrabold text-ink">
                      {email.label}
                      <span className="ml-2 text-sm font-medium text-ink/50">
                        {email.dayOffset === 0 ? "Day 0" : `Day +${email.dayOffset}`}
                      </span>
                    </h2>
                    {sentAt ? (
                      <p className="mt-1 text-xs font-bold text-emerald-700">Sent {formatDateTime(sentAt)}</p>
                    ) : isNext ? (
                      <p className="mt-1 text-xs font-bold text-purple">This is the next one</p>
                    ) : null}
                  </div>
                  {canEdit ? (
                    <form action={markEmailSentAction}>
                      <input type="hidden" name="id" value={lead.id} />
                      <input type="hidden" name="step" value={email.step} />
                      <input type="hidden" name="sent" value={sentAt ? "false" : "true"} />
                      <button
                        type="submit"
                        className={
                          sentAt
                            ? "rounded-lg px-3 py-1.5 text-xs font-bold text-ink/60 hover:bg-mist"
                            : "rounded-lg bg-purple px-3 py-1.5 text-xs font-bold text-paper hover:bg-purple-deep"
                        }
                      >
                        {sentAt ? "Undo sent" : "Mark as sent"}
                      </button>
                    </form>
                  ) : null}
                </div>

                <div className="mt-4 rounded-xl bg-mist px-5 py-4">
                  <p className="text-xs font-bold uppercase tracking-wider text-ink/50">Subject</p>
                  <p className="mt-1 font-medium text-ink">{email.subject}</p>
                </div>
                <div className="mt-3 rounded-xl border border-purple-t1/60 bg-paper px-5 py-4 text-sm leading-relaxed text-ink">
                  <p className="whitespace-pre-line">{email.text}</p>
                  {email.links.length ? (
                    <p className="mt-4 flex flex-wrap gap-2">
                      {email.links.map((l, i) => (
                        <a
                          key={l.label}
                          href={l.url}
                          target="_blank"
                          rel="noreferrer"
                          title={l.url}
                          className={
                            i === email.links.length - 1
                              ? "rounded-lg bg-purple px-4 py-2 text-xs font-bold text-paper"
                              : "rounded-lg border border-purple px-4 py-2 text-xs font-bold text-purple"
                          }
                        >
                          {l.label}
                        </a>
                      ))}
                    </p>
                  ) : null}
                </div>
                <div className="mt-4">
                  <CopyButtons subject={email.subject} text={email.text} links={email.links} body={email.body} />
                </div>
              </section>
            );
          })}
        </div>

        <div className="flex flex-col gap-6">
          <section className="rounded-2xl bg-paper p-6 ring-1 ring-purple-t1">
            <h2 className="font-extrabold text-ink">Where they stand</h2>
            <p className="mt-1 text-xs text-ink/60">
              The stage follows the emails until they answer. Then set it here. Meeting booked or Won sends the lead to Clients on its own.
            </p>
            {canEdit ? (
              <form action={setLeadStageAction} className="mt-4 flex gap-2">
                <input type="hidden" name="id" value={lead.id} />
                <select
                  name="stage"
                  defaultValue={lead.stage}
                  className="flex-1 rounded-xl border border-purple-t1 bg-paper px-3 py-2 text-sm outline-none focus-visible:ring-2 focus-visible:ring-purple"
                >
                  <optgroup label="Sequence">
                    {(["new", "email1", "email2", "email3"] as const).map((s) => (
                      <option key={s} value={s}>
                        {STAGE_LABEL[s]}
                      </option>
                    ))}
                  </optgroup>
                  <optgroup label="Outcome">
                    {OUTCOME_STAGES.map((s) => (
                      <option key={s} value={s}>
                        {STAGE_LABEL[s]}
                      </option>
                    ))}
                  </optgroup>
                </select>
                <button type="submit" className="rounded-xl bg-purple px-4 py-2 text-sm font-extrabold text-paper hover:bg-purple-deep">
                  Set
                </button>
              </form>
            ) : null}
          </section>

          <section className="rounded-2xl bg-paper p-6 ring-1 ring-purple-t1">
            <h2 className="font-extrabold text-ink">Details</h2>
            <dl className="mt-4 grid gap-3 text-sm">
              {details.map(([k, v]) => (
                <div key={k} className="grid grid-cols-[92px_1fr] gap-2">
                  <dt className="text-ink/60">{k}</dt>
                  <dd className="break-words font-medium text-ink">{v ?? <span className="text-ink/40">Not set</span>}</dd>
                </div>
              ))}
            </dl>
          </section>

          <section className="rounded-2xl bg-paper p-6 ring-1 ring-purple-t1">
            <h2 className="font-extrabold text-ink">How they responded</h2>
            {canEdit ? (
              <form action={addLeadNoteAction} className="mt-4 flex flex-col gap-2">
                <input type="hidden" name="id" value={lead.id} />
                <textarea
                  name="body"
                  required
                  maxLength={2000}
                  rows={3}
                  placeholder="Replied on Tuesday, asked about pricing for two VAs"
                  className="rounded-xl border border-purple-t1 bg-paper px-4 py-2.5 text-sm outline-none focus-visible:ring-2 focus-visible:ring-purple"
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
      </div>
    </div>
  );
}
