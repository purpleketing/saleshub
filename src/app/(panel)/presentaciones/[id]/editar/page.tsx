import Link from "next/link";
import { notFound } from "next/navigation";
import { requireRole } from "@/lib/dal";
import { getClient, getPresentation } from "@/lib/data/clients";
import { deckContent } from "@/lib/deck/content";
import { parseOverrides } from "@/lib/deck/overrides-schema";
import { defaultOverrides } from "@/lib/deck/types";
import { PresentationEditor } from "./PresentationEditor";

export const metadata = { title: "Edit presentation | Purple Pitch" };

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
      {client ? (
        <Link href={`/clientes/${client.id}`} className="text-sm font-medium text-purple hover:underline">
          Back to {client.name}
        </Link>
      ) : null}
      <div className="mt-3 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-extrabold text-purple">{presentation.title}</h1>
          <p className="mt-2 text-ink/70">Change the numbers for this client. The rest of the pitch stays the same for everyone.</p>
        </div>
        <a
          href={`/presentar/${presentation.id}`}
          target="_blank"
          rel="noreferrer"
          className="rounded-xl bg-purple px-5 py-3 font-extrabold text-paper hover:bg-purple-deep"
        >
          Present
        </a>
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
