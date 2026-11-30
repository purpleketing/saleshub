"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { requireRole } from "@/lib/dal";
import {
  addLeadNote,
  archiveLead,
  convertLeadToClient,
  createLead,
  createLeads,
  LEAD_STAGES,
  listLeadEmails,
  markEmailSent,
  setLeadStage,
  updateLead,
  type LeadInput,
} from "@/lib/data/leads";
import { MAX_IMPORT_ROWS, type ImportRow } from "@/lib/leads/import";

export type ActionState = { ok: boolean; message: string } | null;

const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max, { error: `Keep it under ${max} characters.` })
    .transform((v) => (v.length ? v : null));

const LeadSchema = z.object({
  // a lead can come without a first name (info@ addresses); the emails then open with "Hi there"
  firstName: z.string().trim().max(60),
  lastName: optionalText(60),
  company: z.string().trim().min(1, { error: "Enter the company." }).max(120),
  email: z
    .string()
    .trim()
    .toLowerCase()
    .transform((v) => (v.length ? v : null))
    .pipe(z.email({ error: "Enter a valid email address." }).nullable()),
  title: optionalText(80),
  website: optionalText(200),
  source: optionalText(80),
  sender: z.string().trim().min(1, { error: "Who signs the emails?" }).max(60),
});

function readLead(formData: FormData): { ok: true; value: LeadInput } | { ok: false; message: string } {
  const get = (k: string) => formData.get(k) ?? "";
  const parsed = LeadSchema.safeParse({
    firstName: get("firstName"),
    lastName: get("lastName"),
    company: get("company"),
    email: get("email"),
    title: get("title"),
    website: get("website"),
    source: get("source"),
    sender: get("sender") || "Alex",
  });
  if (!parsed.success) return { ok: false, message: parsed.error.issues[0]?.message ?? "Check the form." };
  return { ok: true, value: parsed.data };
}

export async function createLeadAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const user = await requireRole("admin", "sales");
  const read = readLead(formData);
  if (!read.ok) return { ok: false, message: read.message };
  const id = await createLead(read.value, user.id);
  revalidatePath("/");
  revalidatePath("/leads");
  redirect(`/leads/${id}`);
}

export async function updateLeadAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  await requireRole("admin", "sales");
  const id = z.string().min(1).parse(formData.get("id"));
  const read = readLead(formData);
  if (!read.ok) return { ok: false, message: read.message };
  await updateLead(id, read.value);
  revalidatePath("/");
  revalidatePath("/leads");
  revalidatePath(`/leads/${id}`);
  redirect(`/leads/${id}`);
}

const StepSchema = z.coerce.number().int().min(1).max(3);

/** "Mark as sent" and "Undo" on an email card. */
export async function markEmailSentAction(formData: FormData): Promise<void> {
  await requireRole("admin", "sales");
  const id = z.string().min(1).parse(formData.get("id"));
  const step = StepSchema.parse(formData.get("step")) as 1 | 2 | 3;
  const sent = formData.get("sent") !== "false";
  await markEmailSent(id, step, sent);
  revalidatePath("/");
  revalidatePath("/leads");
  revalidatePath(`/leads/${id}`);
}

export async function setLeadStageAction(formData: FormData): Promise<void> {
  const user = await requireRole("admin", "sales");
  const id = z.string().min(1).parse(formData.get("id"));
  const stage = z.enum(LEAD_STAGES).parse(formData.get("stage"));
  const { clientId } = await setLeadStage(id, stage, user.id);
  revalidatePath("/");
  revalidatePath("/leads");
  revalidatePath(`/leads/${id}`);
  if (clientId) {
    revalidatePath("/clientes");
    revalidatePath(`/clientes/${clientId}`);
  }
}

/** The "Send to Clients" button: creates the client from the lead and opens it. */
export async function sendToClientsAction(formData: FormData): Promise<void> {
  const user = await requireRole("admin", "sales");
  const id = z.string().min(1).parse(formData.get("id"));
  const clientId = await convertLeadToClient(id, user.id);
  revalidatePath("/");
  revalidatePath("/leads");
  revalidatePath(`/leads/${id}`);
  revalidatePath("/clientes");
  redirect(`/clientes/${clientId}`);
}

export async function addLeadNoteAction(formData: FormData): Promise<void> {
  const user = await requireRole("admin", "sales");
  const id = z.string().min(1).parse(formData.get("id"));
  const body = z.string().trim().min(1).max(2000).safeParse(formData.get("body"));
  if (!body.success) return;
  await addLeadNote(id, user.id, body.data);
  revalidatePath(`/leads/${id}`);
}

export async function archiveLeadAction(formData: FormData): Promise<void> {
  await requireRole("admin", "sales");
  const id = z.string().min(1).parse(formData.get("id"));
  await archiveLead(id);
  revalidatePath("/");
  revalidatePath("/leads");
  redirect("/leads");
}

const nullableText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .transform((v) => (v.length ? v : null))
    .nullable();

/** One row of a bulk import, already tidied by the browser; validated again here. */
const ImportRowSchema = z.object({
  firstName: z.string().trim().max(60),
  lastName: nullableText(60),
  company: z.string().trim().min(1, { error: "Every lead needs a company." }).max(120),
  email: z.string().trim().toLowerCase().pipe(z.email({ error: "One of the emails is not valid." })).nullable(),
  website: nullableText(200),
  title: nullableText(80),
  source: nullableText(80),
  sender: z.string().trim().min(1, { error: "Who signs the emails?" }).max(60),
  note: nullableText(2000),
});

export type ImportResult = { ok: true; created: number; duplicates: number } | { ok: false; message: string };

/** Creates many leads at once. Rows whose email is already in the leads are left out. */
export async function importLeadsAction(rows: unknown): Promise<ImportResult> {
  const user = await requireRole("admin", "sales");
  const parsed = z.array(ImportRowSchema).min(1, { error: "Nothing to import." }).max(MAX_IMPORT_ROWS).safeParse(rows);
  if (!parsed.success) return { ok: false, message: parsed.error.issues[0]?.message ?? "Check the rows." };
  const existing = new Set(await listLeadEmails());
  const toCreate: ImportRow[] = [];
  let duplicates = 0;
  for (const row of parsed.data) {
    if (row.email && existing.has(row.email)) {
      duplicates++;
      continue;
    }
    if (row.email) existing.add(row.email);
    toCreate.push(row);
  }
  const created = toCreate.length ? await createLeads(toCreate, user.id) : 0;
  revalidatePath("/");
  revalidatePath("/leads");
  return { ok: true, created, duplicates };
}
