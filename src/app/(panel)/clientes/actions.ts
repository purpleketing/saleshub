"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { archiveClient, createClient, updateClientBasics, type ClientInput } from "@/lib/data/clients";
import { requireRole } from "@/lib/dal";

export type ActionState = { ok: boolean; message: string } | null;

const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max, { error: `Keep it under ${max} characters.` })
    .transform((v) => (v.length ? v : null));

const ClientSchema = z.object({
  name: z.string().trim().min(2, { error: "Enter the client's name." }).max(80),
  companyName: optionalText(120),
  email: z
    .string()
    .trim()
    .toLowerCase()
    .transform((v) => (v.length ? v : null))
    .pipe(z.email({ error: "Enter a valid email address." }).nullable()),
});

function readClient(formData: FormData): { ok: true; value: ClientInput } | { ok: false; message: string } {
  const parsed = ClientSchema.safeParse({
    name: formData.get("name"),
    companyName: formData.get("companyName") ?? "",
    email: formData.get("email") ?? "",
  });
  if (!parsed.success) return { ok: false, message: parsed.error.issues[0]?.message ?? "Check the form." };
  return { ok: true, value: parsed.data };
}

/** Creates the client together with its presentation, then opens that presentation to edit. */
export async function createClientAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const user = await requireRole("admin", "sales");
  const read = readClient(formData);
  if (!read.ok) return { ok: false, message: read.message };
  const { presentationId } = await createClient(read.value, user.id);
  revalidatePath("/clientes");
  redirect(`/presentaciones/${presentationId}/editar`);
}

export async function updateClientAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  await requireRole("admin", "sales");
  const id = z.string().min(1).parse(formData.get("id"));
  const read = readClient(formData);
  if (!read.ok) return { ok: false, message: read.message };
  await updateClientBasics(id, read.value);
  revalidatePath("/clientes");
  // /clientes/[id] sends the seller on to that client's presentation
  redirect(`/clientes/${id}`);
}

export async function archiveClientAction(formData: FormData): Promise<void> {
  await requireRole("admin", "sales");
  const id = z.string().min(1).parse(formData.get("id"));
  await archiveClient(id);
  revalidatePath("/clientes");
  redirect("/clientes");
}
