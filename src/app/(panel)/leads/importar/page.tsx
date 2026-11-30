import Link from "next/link";
import { requireRole } from "@/lib/dal";
import { listLeadEmails } from "@/lib/data/leads";
import { ImportLeads } from "./ImportLeads";

export const metadata = { title: "Import leads | Purple Pitch" };

export default async function ImportLeadsPage() {
  await requireRole("admin", "sales");
  const existingEmails = await listLeadEmails();
  return (
    <div className="mx-auto max-w-6xl">
      <Link href="/leads" className="text-sm font-medium text-purple hover:underline">
        Back to leads
      </Link>
      <h1 className="mt-3 text-3xl font-extrabold text-purple">Import leads</h1>
      <p className="mt-2 text-ink/70">
        Paste a table from Excel or Google Sheets, or upload a CSV or Excel file. Purple Pitch works out which column is the name, the
        company, the email and the website; you can correct it before importing.
      </p>
      <div className="mt-8">
        <ImportLeads existingEmails={existingEmails} />
      </div>
    </div>
  );
}
