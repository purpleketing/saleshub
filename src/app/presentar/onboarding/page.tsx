import { Pitch } from "@/components/deck/Pitch";
import { requireUser } from "@/lib/dal";
import { onboardingContent } from "@/lib/deck/content-onboarding";
import { defaultOverrides } from "@/lib/deck/types";

export const metadata = { title: "Onboarding | Purple Sales Presentation" };

/** What a new client sees in the onboarding call. The same for every client, so it needs no map, logos or prices. */
export default async function OnboardingPresentation() {
  await requireUser();
  return <Pitch sections={onboardingContent.sections} overrides={defaultOverrides} mapSvg="" logos={[]} exitHref="/clientes" variant="onboarding" />;
}
