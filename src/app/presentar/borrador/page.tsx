import { Pitch } from "@/components/deck/Pitch";
import { requireUser } from "@/lib/dal";
import { loadDeckAssets } from "@/lib/deck/assets";
import { deckContentDraft } from "@/lib/deck/content-draft";
import { visibleSections } from "@/lib/deck/resolve";
import { defaultOverrides } from "@/lib/deck/types";

export const metadata = { title: "Draft presentation | Purple Sales Presentation" };

/**
 * The draft of the presentation, with the default Purple numbers: the changes
 * waiting for Alex's review, shown beside the base one at /presentar/demo, which
 * stays as it is until the draft is approved.
 */
export default async function DraftPresentation() {
  await requireUser();
  const assets = await loadDeckAssets();
  const sections = visibleSections(deckContentDraft, defaultOverrides);
  return <Pitch sections={sections} overrides={defaultOverrides} mapSvg={assets.mapSvg} logos={assets.logos} exitHref="/clientes" variant="draft" />;
}
