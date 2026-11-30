import { Pitch } from "@/components/deck/Pitch";
import { requireUser } from "@/lib/dal";
import { loadDeckAssets } from "@/lib/deck/assets";
import { deckContentDraft } from "@/lib/deck/content-draft";
import { visibleSections } from "@/lib/deck/resolve";
import { defaultOverrides } from "@/lib/deck/types";

/**
 * The draft of the pitch, with the default Purple numbers: the changes waiting
 * for Alex's review, shown beside the live deck at /presentar/demo, which stays
 * as it is until the draft is approved.
 */
export default async function DraftPitch() {
  await requireUser();
  const assets = await loadDeckAssets();
  const sections = visibleSections(deckContentDraft, defaultOverrides);
  return <Pitch sections={sections} overrides={defaultOverrides} mapSvg={assets.mapSvg} logos={assets.logos} exitHref="/" variant="draft" />;
}
