import { notFound } from "next/navigation";
import { Pitch } from "@/components/deck/Pitch";
import { requireUser } from "@/lib/dal";
import { getClient, getPresentation, markPresented } from "@/lib/data/clients";
import { loadDeckAssets } from "@/lib/deck/assets";
import { deckContent } from "@/lib/deck/content";
import { parseOverrides } from "@/lib/deck/overrides-schema";
import { visibleSections } from "@/lib/deck/resolve";
import { defaultOverrides } from "@/lib/deck/types";

/**
 * One client's pitch: the shared content with that client's numbers laid over
 * it. `?embed=1` is the editor's live preview, which must not count as a
 * presentation.
 */
export default async function PresentClient({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const user = await requireUser();
  const [{ id }, sp] = await Promise.all([params, searchParams]);
  const presentation = await getPresentation(id);
  if (!presentation) notFound();

  const client = await getClient(presentation.clientId);
  const parsed = parseOverrides(presentation.overrides);
  const overrides = parsed.ok ? parsed.value : structuredClone(defaultOverrides);
  if (!overrides.client.displayName && client) overrides.client.displayName = client.name;

  const embed = sp.embed === "1";
  if (!embed) await markPresented(presentation.id);

  const [assets, sections] = [await loadDeckAssets(), visibleSections(deckContent, overrides)];
  return (
    <Pitch
      sections={sections}
      overrides={overrides}
      mapSvg={assets.mapSvg}
      logos={assets.logos}
      exitHref={user.role === "viewer" ? "/clientes" : `/presentaciones/${presentation.id}/editar`}
    />
  );
}
