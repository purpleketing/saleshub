import { notFound, redirect } from "next/navigation";
import { requireRole } from "@/lib/dal";
import { getClient, listPresentations } from "@/lib/data/clients";

/**
 * A client has no record page in this version: their presentation's editor is
 * their home. This route keeps a stable address per client and sends it there.
 */
export default async function ClientPage({ params }: { params: Promise<{ id: string }> }) {
  await requireRole("admin", "sales");
  const { id } = await params;
  const client = await getClient(id);
  if (!client) notFound();
  const [main] = await listPresentations(id);
  redirect(main ? `/presentaciones/${main.id}/editar` : `/clientes/${id}/editar`);
}
