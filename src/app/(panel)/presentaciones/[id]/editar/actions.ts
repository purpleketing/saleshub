"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireRole } from "@/lib/dal";
import { getPresentation, savePresentationOverrides } from "@/lib/data/clients";
import { parseOverrides } from "@/lib/deck/overrides-schema";

export type SaveResult = { ok: boolean; message: string };

/** Autosave from the editor. Validates, stores, and refreshes the pitch. */
export async function savePresentation(id: unknown, input: unknown): Promise<SaveResult> {
  await requireRole("admin", "sales");
  const presentationId = z.string().min(1).safeParse(id);
  if (!presentationId.success) return { ok: false, message: "Missing presentation." };

  const parsed = parseOverrides(input);
  if (!parsed.ok) return { ok: false, message: parsed.message };

  const existing = await getPresentation(presentationId.data);
  if (!existing) return { ok: false, message: "This presentation no longer exists." };

  await savePresentationOverrides(presentationId.data, parsed.value);
  revalidatePath(`/presentar/${presentationId.data}`);
  revalidatePath(`/clientes/${existing.clientId}`);
  return { ok: true, message: "Saved" };
}
