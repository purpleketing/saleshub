"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { addNote, archiveClient, CLIENT_STATUSES, createClient, updateClient, type ClientInput } from "@/lib/data/clients";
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
  industry: optionalText(80),
  website: optionalText(200),
  email: z
    .string()
    .trim()
    .toLowerCase()
    .transform((v) => (v.length ? v : null))
    .pipe(z.email({ error: "Enter a valid email address." }).nullable()),
  phone: optionalText(40),
  country: optionalText(60),
  timezone: optionalText(60),
  status: z.enum(CLIENT_STATUSES),
});

function readClient(formData: FormData): { ok: true; value: ClientInput } | { ok: false; message: string } {
  const parsed = ClientSchema.safeParse({
    name: formData.get("name"),
    companyName: formData.get("companyName") ?? "",
    industry: formData.get("industry") ?? "",
    website: formData.get("website") ?? "",
    email: formData.get("email") ?? "",
    phone: formData.get("phone") ?? "",
    country: formData.get("country") ?? "",
    timezone: formData.get("timezone") ?? "",
    status: formData.get("status") ?? "prospect",
  });
  if (!parsed.success) return { ok: false, message: parsed.error.issues[0]?.message ?? "Check the form." };
  return { ok: true, value: parsed.data };
}

/** Creates the client together with its first presentation, then opens the client. */
export async function createClientAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const user = await requireRole("admin", "sales");
  const read = readClient(formData);
  if (!read.ok) return { ok: false, message: read.message };
  const { clientId } = await createClient(read.value, user.id);
  revalidatePath("/");
  revalidatePath("/clientes");
  redirect(`/clientes/${clientId}`);
}

export async function updateClientAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  await requireRole("admin", "sales");
  const id = z.string().min(1).parse(formData.get("id"));
  const read = readClient(formData);
  if (!read.ok) return { ok: false, message: read.message };
  await updateClient(id, read.value);
  revalidatePath("/");
  revalidatePath("/clientes");
  revalidatePath(`/clientes/${id}`);
  redirect(`/clientes/${id}`);
}

export async function addNoteAction(formData: FormData): Promise<void> {
  const user = await requireRole("admin", "sales");
  const clientId = z.string().min(1).parse(formData.get("clientId"));
  const body = z.string().trim().min(1).max(2000).safeParse(formData.get("body"));
  if (!body.success) return;
  await addNote(clientId, user.id, body.data);
  revalidatePath(`/clientes/${clientId}`);
}

export async function archiveClientAction(formData: FormData): Promise<void> {
  await requireRole("admin", "sales");
  const id = z.string().min(1).parse(formData.get("id"));
  await archiveClient(id);
  revalidatePath("/");
  revalidatePath("/clientes");
  redirect("/clientes");
}
