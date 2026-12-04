import Link from "next/link";
import { requireRole } from "@/lib/dal";
import { ClientForm } from "../ClientForm";

export const metadata = { title: "New client | Purple Sales Presentation" };

export default async function NewClientPage() {
  await requireRole("admin", "sales");
  return (
    <div className="mx-auto max-w-xl">
      <Link href="/clientes" className="text-sm font-medium text-purple hover:underline">
        Back to clients
      </Link>
      <h1 className="mt-3 text-3xl font-extrabold text-purple">New client</h1>
      <p className="mt-2 text-ink/70">The presentation is created with the client, using the default Purple numbers.</p>
      <section className="mt-8 rounded-2xl bg-paper p-6 ring-1 ring-purple-t1 md:p-8">
        <ClientForm />
      </section>
    </div>
  );
}
