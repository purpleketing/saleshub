/** How a lead is called in lists and titles: the person, or the company when we only have that. */
export function leadName(lead: { firstName: string; lastName: string | null; company: string }): string {
  return `${lead.firstName} ${lead.lastName ?? ""}`.trim() || lead.company;
}
