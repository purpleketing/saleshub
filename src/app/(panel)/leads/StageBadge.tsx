import type { LeadStage } from "@/lib/data/leads";

export const STAGE_LABEL: Record<LeadStage, string> = {
  new: "New",
  email1: "Email 1 sent",
  email2: "Email 2 sent",
  email3: "Email 3 sent",
  replied: "Replied",
  meeting: "Meeting booked",
  won: "Won",
  lost: "Lost",
};

const TONE: Record<LeadStage, string> = {
  new: "bg-ink/10 text-ink/70",
  email1: "bg-purple-t1/60 text-purple",
  email2: "bg-purple-t1/80 text-purple",
  email3: "bg-purple-t2/60 text-purple-deep",
  replied: "bg-sky-100 text-sky-800",
  meeting: "bg-amber-100 text-amber-800",
  won: "bg-emerald-100 text-emerald-800",
  lost: "bg-red-100 text-red-800",
};

export function StageBadge({ stage }: { stage: LeadStage }) {
  return <span className={`inline-block rounded-full px-2.5 py-1 text-xs font-bold ${TONE[stage]}`}>{STAGE_LABEL[stage]}</span>;
}
