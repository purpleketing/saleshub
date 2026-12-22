import { requireUser } from "@/lib/dal";
import { RateCalculator } from "./RateCalculator";

export const metadata = { title: "Calculator | Purple Sales Presentation" };

/** Monthly hours, monthly amount and hourly rate: any two give the third. Nothing is saved. */
export default async function CalculatorPage() {
  await requireUser();

  return (
    <div>
      <h1 className="text-3xl font-extrabold text-purple">Calculator</h1>
      <p className="mt-2 text-ink/70">Fill in any two fields and the third one is calculated for you.</p>
      <RateCalculator />
    </div>
  );
}
