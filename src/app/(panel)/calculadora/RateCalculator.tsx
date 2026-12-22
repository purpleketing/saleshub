"use client";

import { useState } from "react";

type Field = "hours" | "amount" | "rate";
type Entry = { field: Field; text: string };

const FIELDS: { id: Field; label: string; money: boolean }[] = [
  { id: "hours", label: "Monthly hours", money: false },
  { id: "amount", label: "Monthly amount", money: true },
  { id: "rate", label: "Hourly rate", money: true },
];

/** Reads "2000", "2,000", "12.5" and also "12,5" (decimal comma). Null when it is not a number yet. */
function parse(text: string): number | null {
  const plain = /^\d*,\d{1,2}$/.test(text) ? text.replace(",", ".") : text.replace(/,/g, "");
  if (!/\d/.test(plain)) return null;
  const value = Number(plain);
  return Number.isFinite(value) ? value : null;
}

function format(value: number, money: boolean, maxDecimals = 2): string {
  return new Intl.NumberFormat("en-US", {
    minimumFractionDigits: money ? 2 : 0,
    maximumFractionDigits: maxDecimals,
  }).format(value);
}

/** The field the person did not type, or null while two valid numbers are missing. */
function solve(typed: Entry[]): { field: Field; value: number } | null {
  if (typed.length < 2) return null;
  const known: Partial<Record<Field, number>> = {};
  for (const entry of typed) {
    const value = parse(entry.text);
    if (!value) return null; // empty, unfinished or zero
    known[entry.field] = value;
  }
  const { hours, amount, rate } = known;
  if (hours && amount) return { field: "rate", value: amount / hours };
  if (hours && rate) return { field: "amount", value: hours * rate };
  if (amount && rate) return { field: "hours", value: amount / rate };
  return null;
}

/**
 * `typed` holds the last two fields the person filled, newest first; the other
 * one is the result. While a field has the focus, every keystroke is applied to
 * `base`, the entries as they were when it got the focus. So deleting a result
 * to type over it does not throw away the other two numbers.
 */
export function RateCalculator() {
  const [typed, setTyped] = useState<Entry[]>([]);
  const [editing, setEditing] = useState<{ field: Field; base: Entry[]; text: string | null } | null>(null);
  const result = solve(typed);

  function change(field: Field, raw: string) {
    const text = raw.replace(/[^\d.,]/g, "");
    const base = editing?.field === field ? editing.base : typed;
    const others = base.filter((entry) => entry.field !== field);
    setTyped(text ? [{ field, text }, ...others].slice(0, 2) : others);
    setEditing({ field, base, text });
  }

  function shown(field: Field, money: boolean): string {
    if (editing?.field === field && editing.text !== null) return editing.text;
    if (result?.field === field) return format(result.value, money);
    const text = typed.find((entry) => entry.field === field)?.text ?? "";
    const value = parse(text);
    return value === null ? text : format(value, money, 4);
  }

  return (
    <section className="mt-8 rounded-2xl bg-paper p-6 ring-1 ring-purple-t1 sm:p-8">
      <div className="grid gap-6 md:grid-cols-3">
        {FIELDS.map(({ id, label, money }) => {
          const isResult = result?.field === id;
          return (
            <div key={id}>
              <div className="flex h-7 items-center justify-between gap-2">
                <label htmlFor={`calc-${id}`} className="font-medium text-ink">
                  {label}
                </label>
                {isResult ? (
                  <span id={`calc-${id}-note`} className="rounded-full bg-purple px-3 py-1 text-xs font-bold text-paper">
                    Calculated
                  </span>
                ) : null}
              </div>
              <div
                className={`mt-2 flex items-center gap-2 rounded-xl border px-4 focus-within:ring-2 focus-within:ring-purple ${
                  isResult ? "border-purple bg-purple-t1/30" : "border-purple-t1 bg-paper"
                }`}
              >
                {money ? (
                  <span aria-hidden="true" className="text-2xl font-medium text-ink/60">
                    $
                  </span>
                ) : null}
                <input
                  id={`calc-${id}`}
                  type="text"
                  inputMode="decimal"
                  autoComplete="off"
                  maxLength={12}
                  value={shown(id, money)}
                  aria-describedby={isResult ? `calc-${id}-note` : undefined}
                  onFocus={(event) => {
                    setEditing({ field: id, base: typed, text: null });
                    event.currentTarget.select();
                  }}
                  onChange={(event) => change(id, event.target.value)}
                  onBlur={() => setEditing(null)}
                  className={`w-full min-w-0 bg-transparent py-4 text-3xl font-extrabold outline-none ${
                    isResult ? "text-purple" : "text-ink"
                  }`}
                />
              </div>
            </div>
          );
        })}
      </div>

      <button
        type="button"
        onClick={() => {
          setTyped([]);
          setEditing(null);
        }}
        className="mt-6 rounded-xl border border-purple-t1 bg-paper px-5 py-2.5 font-medium text-purple hover:bg-mist focus-visible:outline-2 focus-visible:outline-purple"
      >
        Clear
      </button>

      <p aria-live="polite" className="sr-only">
        {result
          ? `${FIELDS.find((f) => f.id === result.field)?.label}: ${format(result.value, result.field !== "hours")}`
          : ""}
      </p>
    </section>
  );
}
