import Link from "next/link";
import { notFound } from "next/navigation";
import { requireRole } from "@/lib/dal";
import { getClient } from "@/lib/data/clients";
import { ClientForm } from "../../ClientForm";
import { archiveClientAction } from "../../actions";

export const metadata = { title: "Edit client | Purple Sales Presentation" };

export default async function EditClientPage({ params }: { params: Promise<{ id: string }> }) {
  await requireRole("admin", "sales");
  const { id } = await params;
  const client = await getClient(id);
  if (!client) notFound();

  return (
    <div className="mx-auto max-w-xl">
      <Link href={`/clientes/${client.id}`} className="text-sm font-medium text-purple hover:underline">
        Back to {client.name}
      </Link>
      <h1 className="mt-3 text-3xl font-extrabold text-purple">Edit client</h1>
      <section className="mt-8 rounded-2xl bg-paper p-6 ring-1 ring-purple-t1 md:p-8">
        <ClientForm client={client} />
      </section>

      <section className="mt-8 rounded-2xl border border-red-200 bg-paper p-6">
        <h2 className="font-extrabold text-ink">Archive this client</h2>
        <p className="mt-1 text-sm text-ink/60">
          The client and their presentation leave the list. Nothing is deleted, so an admin can bring them back.
        </p>
        <form action={archiveClientAction} className="mt-4">
          <input type="hidden" name="id" value={client.id} />
          <button type="submit" className="rounded-xl border border-red-300 px-4 py-2 text-sm font-bold text-red-700 hover:bg-red-50">
            Archive {client.name}
          </button>
        </form>
      </section>
    </div>
  );
}
