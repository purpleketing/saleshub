import Link from "next/link";
import { notFound } from "next/navigation";
import { requireRole } from "@/lib/dal";
import { getClient, getPresentation } from "@/lib/data/clients";
import { deckContent } from "@/lib/deck/content";
import { parseOverrides } from "@/lib/deck/overrides-schema";
import { defaultOverrides } from "@/lib/deck/types";
import { PresentationEditor } from "./PresentationEditor";

export const metadata = { title: "Edit presentation | Purple Sales Presentation" };

export default async function EditPresentationPage({ params }: { params: Promise<{ id: string }> }) {
  await requireRole("admin", "sales");
  const { id } = await params;
  const presentation = await getPresentation(id);
  if (!presentation) notFound();
  const client = await getClient(presentation.clientId);

  const parsed = parseOverrides(presentation.overrides);
  const initial = parsed.ok ? parsed.value : { ...defaultOverrides, client: { displayName: client?.name ?? "", logoUrl: null } };
  const optionalSections = deckContent.sections.filter((s) => s.optional).map((s) => ({ id: s.id, label: s.label }));

  return (
    <div>
      <Link href="/clientes" className="text-sm font-medium text-purple hover:underline">
        Back to clients
      </Link>
      <div className="mt-3 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-extrabold text-purple">{client?.name ?? presentation.title}</h1>
          <p className="mt-2 text-ink/70">Change the numbers for this client. The rest of the presentation stays the same for everyone.</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {client ? (
            <Link href={`/clientes/${client.id}/editar`} className="rounded-xl px-4 py-3 font-medium text-purple hover:bg-mist">
              Edit client
            </Link>
          ) : null}
          <a
            href={`/presentar/${presentation.id}`}
            target="_blank"
            rel="noreferrer"
            className="rounded-xl bg-purple px-5 py-3 font-extrabold text-paper hover:bg-purple-deep"
          >
            Present
          </a>
        </div>
      </div>

      <div className="mt-8">
        <PresentationEditor
          presentationId={presentation.id}
          initial={initial}
          optionalSections={optionalSections}
          previewSrc={`/presentar/${presentation.id}?embed=1`}
        />
      </div>
    </div>
  );
}
