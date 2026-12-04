import { Pitch } from "@/components/deck/Pitch";
import { requireUser } from "@/lib/dal";
import { loadDeckAssets } from "@/lib/deck/assets";
import { deckContent } from "@/lib/deck/content";
import { visibleSections } from "@/lib/deck/resolve";
import { defaultOverrides } from "@/lib/deck/types";

/** The base presentation with the default Purple numbers and no client attached. */
export default async function DemoPitch() {
  await requireUser();
  const assets = await loadDeckAssets();
  const sections = visibleSections(deckContent, defaultOverrides);
  return <Pitch sections={sections} overrides={defaultOverrides} mapSvg={assets.mapSvg} logos={assets.logos} exitHref="/clientes" />;
}
