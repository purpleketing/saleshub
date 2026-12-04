"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { formatUsd, strMonthly } from "@/lib/deck/resolve";
import { HOURS_PER_MONTH, MIN_HOURLY_USD, type Overrides } from "@/lib/deck/types";
import { savePresentation } from "./actions";

interface Props {
  presentationId: string;
  initial: Overrides;
  optionalSections: { id: string; label: string }[];
  previewSrc: string;
}

type Status = { kind: "idle" | "saving" | "saved" | "error"; message?: string };

const field =
  "w-full rounded-xl border border-purple-t1 bg-paper px-3 py-2 text-sm font-normal outline-none focus-visible:ring-2 focus-visible:ring-purple";

/**
 * The seller's panel for one client's numbers. Every change is saved on its
 * own after a short pause, and the preview on the right reloads with the
 * saved values, so what they see is what the client will see.
 */
export function PresentationEditor({ presentationId, initial, optionalSections, previewSrc }: Props) {
  const [o, setO] = useState<Overrides>(initial);
  const [status, setStatus] = useState<Status>({ kind: "idle" });
  const [version, setVersion] = useState(0);
  const timer = useRef(0);
  const latest = useRef<Overrides>(initial);

  const commit = useCallback(
    (next: Overrides) => {
      latest.current = next;
      setO(next);
      setStatus({ kind: "saving" });
      window.clearTimeout(timer.current);
      timer.current = window.setTimeout(async () => {
        const snapshot = latest.current;
        const result = await savePresentation(presentationId, snapshot);
        // A newer edit is already on its way; its own save will report.
        if (latest.current !== snapshot) return;
        if (result.ok) {
          setStatus({ kind: "saved" });
          setVersion((v) => v + 1);
        } else {
          setStatus({ kind: "error", message: result.message });
        }
      }, 800);
    },
    [presentationId],
  );

  useEffect(() => () => window.clearTimeout(timer.current), []);

  const patch = (fn: (draft: Overrides) => void) => {
    const draft = structuredClone(o);
    fn(draft);
    commit(draft);
  };

  const num = (e: React.ChangeEvent<HTMLInputElement>, fallback: number) => {
    const v = e.target.valueAsNumber;
    return Number.isFinite(v) ? v : fallback;
  };

  const monthly = strMonthly(o);

  return (
    // minmax(0, 1fr) below lg too: an auto column would grow to the preview's 1440 px and push the page sideways on a phone
    <div className="grid grid-cols-[minmax(0,1fr)] gap-6 lg:grid-cols-[400px_minmax(0,1fr)]">
      <div className="flex flex-col gap-4">
        <div className="flex items-center justify-between rounded-xl bg-paper px-4 py-2.5 text-sm ring-1 ring-purple-t1">
          <span className="font-medium text-ink/70">Changes save on their own</span>
          <span
            role="status"
            className={
              status.kind === "error"
                ? "font-bold text-red-700"
                : status.kind === "saving"
                  ? "font-bold text-ink/50"
                  : "font-bold text-purple"
            }
          >
            {status.kind === "saving" ? "Saving..." : status.kind === "saved" ? "Saved" : status.kind === "error" ? status.message : ""}
          </span>
        </div>

        <Group title="Client" open>
          <Field label="Name on the presentation">
            <input
              className={field}
              value={o.client.displayName}
              maxLength={80}
              onChange={(e) => patch((d) => void (d.client.displayName = e.target.value))}
            />
          </Field>
        </Group>

        <Group title="STR Guest Communications" open>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Hourly rate (USD)" hint={`Minimum $${MIN_HOURLY_USD}`}>
              <input
                type="number"
                min={MIN_HOURLY_USD}
                step="0.5"
                className={field}
                value={o.pricing.str.hourly}
                onChange={(e) => patch((d) => void (d.pricing.str.hourly = num(e, d.pricing.str.hourly)))}
              />
            </Field>
            <Field
              label="Monthly (USD)"
              hint={monthly.auto ? `Automatic: hourly x ${HOURS_PER_MONTH} = $${formatUsd(monthly.value)}` : "Pinned. Clear it to go back to automatic."}
            >
              <input
                type="number"
                min={0}
                step="1"
                className={field}
                placeholder={formatUsd(o.pricing.str.hourly * HOURS_PER_MONTH)}
                value={o.pricing.str.monthlyFullTime ?? ""}
                onChange={(e) =>
                  patch((d) => void (d.pricing.str.monthlyFullTime = e.target.value === "" ? null : num(e, 0)))
                }
              />
            </Field>
          </div>
          <Field label="Hours per week">
            <input
              className={field}
              maxLength={20}
              value={o.pricing.str.hoursPerWeek}
              onChange={(e) => patch((d) => void (d.pricing.str.hoursPerWeek = e.target.value))}
            />
          </Field>
          <label className="flex items-center gap-2 text-sm font-medium text-ink">
            <input
              type="checkbox"
              checked={o.pricing.str.partTimeEnabled}
              onChange={(e) => patch((d) => void (d.pricing.str.partTimeEnabled = e.target.checked))}
            />
            Offer a part-time option
          </label>
          {o.pricing.str.partTimeEnabled ? (
            <Field label="Part time, monthly (USD)">
              <input
                type="number"
                min={0}
                step="1"
                className={field}
                value={o.pricing.str.monthlyPartTime}
                onChange={(e) => patch((d) => void (d.pricing.str.monthlyPartTime = num(e, d.pricing.str.monthlyPartTime)))}
              />
            </Field>
          ) : null}
        </Group>

        <Group title="Outsourcing Virtual Assistants">
          <p className="text-xs text-ink/60">Per hour, in USD.</p>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Entry level, from">
              <input type="number" min={0} step="0.5" className={field} value={o.pricing.va.entryMin} onChange={(e) => patch((d) => void (d.pricing.va.entryMin = num(e, d.pricing.va.entryMin)))} />
            </Field>
            <Field label="Entry level, to">
              <input type="number" min={0} step="0.5" className={field} value={o.pricing.va.entryMax} onChange={(e) => patch((d) => void (d.pricing.va.entryMax = num(e, d.pricing.va.entryMax)))} />
            </Field>
            <Field label="Mid and expert, from">
              <input type="number" min={0} step="0.5" className={field} value={o.pricing.va.midMin} onChange={(e) => patch((d) => void (d.pricing.va.midMin = num(e, d.pricing.va.midMin)))} />
            </Field>
            <Field label="Mid and expert, to">
              <input type="number" min={0} step="0.5" className={field} value={o.pricing.va.midMax} onChange={(e) => patch((d) => void (d.pricing.va.midMax = num(e, d.pricing.va.midMax)))} />
            </Field>
          </div>
        </Group>

        <Group title="Direct Hire">
          <div className="grid grid-cols-2 gap-3">
            <Field label="Deposit (USD)">
              <input type="number" min={0} step="1" className={field} value={o.pricing.directHire.deposit} onChange={(e) => patch((d) => void (d.pricing.directHire.deposit = num(e, d.pricing.directHire.deposit)))} />
            </Field>
            <Field label="Free replacement, days">
              <input type="number" min={0} max={365} step="1" className={field} value={o.pricing.directHire.replacementDays} onChange={(e) => patch((d) => void (d.pricing.directHire.replacementDays = Math.round(num(e, d.pricing.directHire.replacementDays))))} />
            </Field>
          </div>
          <Field label="Placement fee">
            <input className={field} maxLength={80} value={o.pricing.directHire.model} onChange={(e) => patch((d) => void (d.pricing.directHire.model = e.target.value))} />
          </Field>
        </Group>

        <Group title="Time to Hire">
          <Field label="Average time to hire">
            <input className={field} maxLength={40} value={o.timeToHire.weeks} onChange={(e) => patch((d) => void (d.timeToHire.weeks = e.target.value))} />
          </Field>
        </Group>

        <Group title="Sections">
          <p className="text-xs text-ink/60">Optional sections can be left out for this client.</p>
          {optionalSections.map((s) => {
            const shown = !o.sections.hidden.includes(s.id);
            return (
              <label key={s.id} className="flex items-center gap-2 text-sm font-medium text-ink">
                <input
                  type="checkbox"
                  checked={shown}
                  onChange={(e) =>
                    patch((d) => {
                      d.sections.hidden = e.target.checked
                        ? d.sections.hidden.filter((id) => id !== s.id)
                        : [...d.sections.hidden.filter((id) => id !== s.id), s.id];
                    })
                  }
                />
                {s.label}
              </label>
            );
          })}
        </Group>

        <Group title="Sales rep">
          <Field label="Name">
            <input className={field} maxLength={60} value={o.rep.name} onChange={(e) => patch((d) => void (d.rep.name = e.target.value))} />
          </Field>
          <Field label="Email">
            <input type="email" className={field} value={o.rep.email} onChange={(e) => patch((d) => void (d.rep.email = e.target.value))} />
          </Field>
          <Field label="Meeting link">
            <input type="url" className={field} value={o.rep.calendarUrl} onChange={(e) => patch((d) => void (d.rep.calendarUrl = e.target.value))} />
          </Field>
        </Group>
      </div>

      <Preview src={previewSrc} version={version} />
    </div>
  );
}

function Group({ title, open = false, children }: { title: string; open?: boolean; children: React.ReactNode }) {
  return (
    <details open={open} className="group rounded-2xl bg-paper ring-1 ring-purple-t1">
      <summary className="cursor-pointer list-none px-5 py-3.5 font-extrabold text-ink marker:content-none [&::-webkit-details-marker]:hidden">
        <span className="mr-2 inline-block text-purple transition-transform group-open:rotate-90">&#9656;</span>
        {title}
      </summary>
      <div className="flex flex-col gap-3 border-t border-purple-t1/60 px-5 py-4">{children}</div>
    </details>
  );
}

function Field({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <label className="flex flex-col gap-1 text-sm font-medium text-ink">
      {label}
      {children}
      {hint ? <span className="text-xs font-normal text-ink/55">{hint}</span> : null}
    </label>
  );
}

/** The real pitch, scaled down to fit the column. Reloads after each save. */
function Preview({ src, version }: { src: string; version: number }) {
  const box = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(0.5);
  const W = 1440;
  const H = 900;

  useEffect(() => {
    const el = box.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(() => setScale(el.clientWidth / W));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  return (
    <div className="lg:sticky lg:top-6 lg:self-start">
      <div className="mb-2 flex items-center justify-between text-xs text-ink/60">
        <span>Live preview, exactly what the client sees</span>
        <a href={src.replace("?embed=1", "")} target="_blank" rel="noreferrer" className="font-bold text-purple hover:underline">
          Open full size
        </a>
      </div>
      <div
        ref={box}
        className="relative w-full overflow-hidden rounded-2xl bg-paper ring-1 ring-purple-t1"
        style={{ aspectRatio: `${W} / ${H}` }}
      >
        <iframe
          key={version}
          src={src}
          title="Presentation preview"
          style={{ width: W, height: H, transform: `scale(${scale})`, transformOrigin: "top left", border: 0, pointerEvents: "none" }}
        />
      </div>
    </div>
  );
}
