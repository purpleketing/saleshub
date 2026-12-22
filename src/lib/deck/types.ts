/**
 * Per-client values and the business rules around them. The pitch content
 * lives in `content.ts`; everything a seller can change for one client lives
 * here, gets stored as a small JSON object per presentation, and is merged
 * over the defaults at render time.
 */

/** Which pricing block a section renders. Values come from overrides. */
export type PricingKind = "str" | "va" | "direct-hire";

export interface Overrides {
  client: { displayName: string; logoUrl: string | null };
  pricing: {
    str: {
      hourly: number;
      /** null means automatic: hourly x 165 */
      monthlyFullTime: number | null;
      hoursPerWeek: string;
      partTimeEnabled: boolean;
      monthlyPartTime: number;
    };
    va: { entryMin: number; entryMax: number; midMin: number; midMax: number };
    directHire: { deposit: number; model: string; replacementDays: number };
  };
  timeToHire: { weeks: string };
  rep: { name: string; email: string; calendarUrl: string };
  /** Section ids hidden for this client, and an optional custom order. */
  sections: { hidden: string[]; order: string[] };
  customSection: { title: string; bullets: string[] } | null;
}

/** Business rule: Purple never quotes below 9 USD per hour. */
export const MIN_HOURLY_USD = 9;
/** Full-time capacity per month (Tarek, 2026-12-22; it was 160). The onboarding presentation and the client guide say the same. */
export const HOURS_PER_MONTH = 165;

/** Default per-client values, taken from the current deck. */
export const defaultOverrides: Overrides = {
  client: { displayName: "", logoUrl: null },
  pricing: {
    str: { hourly: 9, monthlyFullTime: null, hoursPerWeek: "35-40", partTimeEnabled: false, monthlyPartTime: 720 },
    va: { entryMin: 8, entryMax: 10, midMin: 11, midMax: 15 },
    directHire: { deposit: 250, model: "VA's First Monthly Salary", replacementDays: 90 },
  },
  timeToHire: { weeks: "~2 weeks" },
  rep: { name: "Alex", email: "alex@gowithpurple.com", calendarUrl: "https://gowithpurple.com" },
  sections: { hidden: [], order: [] },
  customSection: null,
};
