import { z } from "zod";
import { mergeOverrides } from "./resolve";
import { defaultOverrides, MIN_HOURLY_USD, type Overrides } from "./types";

/**
 * What a seller may change for one client, validated before it is stored.
 * Whatever the client sent is first laid over the defaults, so an older
 * presentation missing a newer field still parses.
 */
const money = (max: number) => z.number().finite().min(0).max(max);

export const OverridesSchema = z.object({
  client: z.object({
    displayName: z.string().trim().max(80),
    logoUrl: z.string().trim().max(500).nullable(),
  }),
  pricing: z.object({
    str: z.object({
      hourly: z
        .number()
        .finite()
        .min(MIN_HOURLY_USD, { error: `Purple never quotes below $${MIN_HOURLY_USD} per hour.` })
        .max(500),
      monthlyFullTime: money(100000).nullable(),
      hoursPerWeek: z.string().trim().min(1).max(20),
      partTimeEnabled: z.boolean(),
      monthlyPartTime: money(100000),
    }),
    va: z
      .object({
        entryMin: money(500),
        entryMax: money(500),
        midMin: money(500),
        midMax: money(500),
      })
      .refine((v) => v.entryMin <= v.entryMax, { error: "Entry level: the low end must not exceed the high end." })
      .refine((v) => v.midMin <= v.midMax, { error: "Mid and expert level: the low end must not exceed the high end." }),
    directHire: z.object({
      deposit: money(100000),
      model: z.string().trim().min(1).max(80),
      replacementDays: z.number().int().min(0).max(365),
    }),
  }),
  timeToHire: z.object({ weeks: z.string().trim().min(1).max(40) }),
  rep: z.object({
    name: z.string().trim().max(60),
    email: z.string().trim().toLowerCase().pipe(z.email({ error: "Enter a valid email for the rep." })),
    calendarUrl: z.string().trim().pipe(z.url({ error: "Enter a valid link for the rep." })),
  }),
  sections: z.object({
    hidden: z.array(z.string().max(60)).max(50),
    order: z.array(z.string().max(60)).max(50),
  }),
  customSection: z
    .object({ title: z.string().trim().max(120), bullets: z.array(z.string().trim().max(200)).max(12) })
    .nullable(),
});

export type OverridesInput = z.input<typeof OverridesSchema>;

/** Lays the stored (possibly partial) values over the defaults and validates. */
export function parseOverrides(stored: unknown): { ok: true; value: Overrides } | { ok: false; message: string } {
  const merged = mergeOverrides(defaultOverrides, (stored ?? {}) as Parameters<typeof mergeOverrides>[1]);
  const result = OverridesSchema.safeParse(merged);
  if (!result.success) return { ok: false, message: result.error.issues[0]?.message ?? "Check the values." };
  return { ok: true, value: result.data as Overrides };
}
