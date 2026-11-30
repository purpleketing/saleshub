import Link from "next/link";
import { notFound } from "next/navigation";
import { requireRole } from "@/lib/dal";
import { getLead } from "@/lib/data/leads";
import { leadName } from "@/lib/leads/name";
import { LeadForm } from "../../LeadForm";
import { archiveLeadAction } from "../../actions";

export const metadata = { title: "Edit lead | Purple Pitch" };

export default async function EditLeadPage({ params }: { params: Promise<{ id: string }> }) {
  await requireRole("admin", "sales");
  const { id } = await params;
  const lead = await getLead(id);
  if (!lead) notFound();

  return (
    <div className="mx-auto max-w-3xl">
      <Link href={`/leads/${lead.id}`} className="text-sm font-medium text-purple hover:underline">
        Back to {leadName(lead)}
      </Link>
      <h1 className="mt-3 text-3xl font-extrabold text-purple">Edit lead</h1>
      <section className="mt-8 rounded-2xl bg-paper p-6 ring-1 ring-purple-t1 md:p-8">
        <LeadForm lead={lead} />
      </section>

      <section className="mt-8 rounded-2xl border border-red-200 bg-paper p-6">
        <h2 className="font-extrabold text-ink">Archive this lead</h2>
        <p className="mt-1 text-sm text-ink/60">The lead leaves the list. Nothing is deleted.</p>
        <form action={archiveLeadAction} className="mt-4">
          <input type="hidden" name="id" value={lead.id} />
          <button type="submit" className="rounded-xl border border-red-300 px-4 py-2 text-sm font-bold text-red-700 hover:bg-red-50">
            Archive {leadName(lead)}
          </button>
        </form>
      </section>
    </div>
  );
}
