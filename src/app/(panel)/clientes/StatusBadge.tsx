import { STATUS_LABEL } from "@/lib/format";

const TONE: Record<string, string> = {
  prospect: "bg-purple-t1/60 text-purple",
  active: "bg-emerald-100 text-emerald-800",
  paused: "bg-amber-100 text-amber-800",
  lost: "bg-ink/10 text-ink/70",
  draft: "bg-purple-t1/60 text-purple",
  ready: "bg-emerald-100 text-emerald-800",
  presented: "bg-sky-100 text-sky-800",
};

export function StatusBadge({ status }: { status: string }) {
  return (
    <span className={`inline-block rounded-full px-2.5 py-1 text-xs font-bold ${TONE[status] ?? TONE.prospect}`}>
      {STATUS_LABEL[status] ?? status}
    </span>
  );
}
