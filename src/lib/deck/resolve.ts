import type { DeckContent, DeckSection } from "./content";
import type { Overrides } from "./types";
import { HOURS_PER_MONTH } from "./types";

/** Deep-merge a partial override object over the defaults. Arrays and null are replaced, not merged. */
export function mergeOverrides(base: Overrides, patch: DeepPartial<Overrides>): Overrides {
  return deepMerge(base, patch) as Overrides;
}

export type DeepPartial<T> = {
  [K in keyof T]?: T[K] extends object ? (T[K] extends unknown[] ? T[K] : DeepPartial<T[K]>) : T[K];
};

function isPlainObject(v: unknown): v is Record<string, unknown> {
  return typeof v === "object" && v !== null && !Array.isArray(v);
}

function deepMerge(base: unknown, patch: unknown): unknown {
  if (!isPlainObject(base) || !isPlainObject(patch)) return patch === undefined ? base : patch;
  const out: Record<string, unknown> = { ...base };
  for (const key of Object.keys(patch)) {
    const p = patch[key];
    if (p === undefined) continue;
    out[key] = isPlainObject(base[key]) && isPlainObject(p) ? deepMerge(base[key], p) : p;
  }
  return out;
}

/** The STR monthly rate follows the hourly rate unless the seller pinned a value. */
export function strMonthly(o: Overrides): { value: number; auto: boolean } {
  const pinned = o.pricing.str.monthlyFullTime;
  return pinned === null
    ? { value: o.pricing.str.hourly * HOURS_PER_MONTH, auto: true }
    : { value: pinned, auto: false };
}

/**
 * Sections this client sees, in order. Optional sections the seller turned off
 * disappear, and an explicit order moves the ones it names.
 */
export function visibleSections(content: DeckContent, o: Overrides): DeckSection[] {
  const hidden = new Set(o.sections.hidden);
  const visible = content.sections.filter((s) => !(s.optional && hidden.has(s.id)));
  if (o.sections.order.length === 0) return visible;
  const rank = new Map(o.sections.order.map((id, i) => [id, i]));
  return [...visible].sort((a, b) => {
    const ra = rank.get(a.id);
    const rb = rank.get(b.id);
    if (ra === undefined || rb === undefined) return 0;
    return ra - rb;
  });
}

export function formatUsd(n: number): string {
  return new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 }).format(n);
}
