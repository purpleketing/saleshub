import Link from "next/link";
import { requireRole } from "@/lib/dal";
import { LeadForm } from "../LeadForm";

export const metadata = { title: "New lead | Purple Pitch" };

export default async function NewLeadPage() {
  await requireRole("admin", "sales");
  return (
    <div className="mx-auto max-w-3xl">
      <Link href="/leads" className="text-sm font-medium text-purple hover:underline">
        Back to leads
      </Link>
      <h1 className="mt-3 text-3xl font-extrabold text-purple">New lead</h1>
      <p className="mt-2 text-ink/70">First name and company are what the emails use. The rest helps you remember who they are.</p>
      <section className="mt-8 rounded-2xl bg-paper p-6 ring-1 ring-purple-t1 md:p-8">
        <LeadForm />
      </section>
    </div>
  );
}
