/** Dates as the panel shows them. Everything visible is in English. */
export function formatDate(date: Date | null, style: "medium" | "long" = "medium"): string {
  if (!date) return "";
  return new Intl.DateTimeFormat("en-US", { dateStyle: style }).format(date);
}

export function formatDateTime(date: Date | null): string {
  if (!date) return "";
  return new Intl.DateTimeFormat("en-US", { dateStyle: "medium", timeStyle: "short" }).format(date);
}

export const STATUS_LABEL: Record<string, string> = {
  prospect: "Prospect",
  active: "Active",
  paused: "Paused",
  lost: "Lost",
  draft: "Draft",
  ready: "Ready",
  presented: "Presented",
};
