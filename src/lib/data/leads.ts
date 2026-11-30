import "server-only";
import { FieldValue, type DocumentSnapshot } from "firebase-admin/firestore";
import { createClient } from "@/lib/data/clients";
import { COLLECTIONS, toDate } from "@/lib/data/collections";
import { formatDate } from "@/lib/format";
import { EMAIL_TEMPLATES, type EmailStep } from "@/lib/leads/emails";
import type { ImportRow } from "@/lib/leads/import";
import { leadName } from "@/lib/leads/name";
import { getDb } from "@/lib/firebase/server";

/**
 * Leads: people we are reaching out to with the three-email sequence. The
 * stage follows the sequence (which email went out) until the lead answers,
 * and from then on it is set by hand. Nothing is hard-deleted.
 */

export const LEADS = "leads";
export const LEAD_NOTES = "notes";

export const LEAD_STAGES = ["new", "email1", "email2", "email3", "replied", "meeting", "won", "lost"] as const;
export type LeadStage = (typeof LEAD_STAGES)[number];

/** Stages set by the seller after the lead answers, not by the sequence. */
export const OUTCOME_STAGES: LeadStage[] = ["replied", "meeting", "won", "lost"];

export interface Lead {
  id: string;
  firstName: string;
  lastName: string | null;
  company: string;
  email: string | null;
  title: string | null;
  website: string | null;
  source: string | null;
  sender: string;
  stage: LeadStage;
  sentAt: Record<EmailStep, Date | null>;
  /** The client this lead became, once it was sent to Clients. */
  clientId: string | null;
  ownerId: string;
  archivedAt: Date | null;
  createdAt: Date | null;
  updatedAt: Date | null;
}

export interface LeadInput {
  firstName: string;
  lastName: string | null;
  company: string;
  email: string | null;
  title: string | null;
  website: string | null;
  source: string | null;
  sender: string;
}

export interface LeadNote {
  id: string;
  authorId: string;
  authorName: string;
  body: string;
  createdAt: Date | null;
}

const str = (v: unknown): string | null => (typeof v === "string" && v.length > 0 ? v : null);

function leadFrom(snap: DocumentSnapshot): Lead {
  const d = snap.data() ?? {};
  const sent = (d.sentAt ?? {}) as Record<string, unknown>;
  return {
    id: snap.id,
    firstName: String(d.firstName ?? ""),
    lastName: str(d.lastName),
    company: String(d.company ?? ""),
    email: str(d.email),
    title: str(d.title),
    website: str(d.website),
    source: str(d.source),
    sender: str(d.sender) ?? "Alex",
    stage: LEAD_STAGES.includes(d.stage) ? (d.stage as LeadStage) : "new",
    sentAt: { 1: toDate(sent["1"]), 2: toDate(sent["2"]), 3: toDate(sent["3"]) },
    clientId: str(d.clientId),
    ownerId: String(d.ownerId ?? ""),
    archivedAt: toDate(d.archivedAt),
    createdAt: toDate(d.createdAt),
    updatedAt: toDate(d.updatedAt),
  };
}

/** What the seller should do next with this lead, and when. */
export function nextStep(lead: Lead): { step: EmailStep; dueAt: Date | null; overdue: boolean } | null {
  if (OUTCOME_STAGES.includes(lead.stage)) return null;
  const pending = ([1, 2, 3] as EmailStep[]).find((s) => lead.sentAt[s] === null);
  if (!pending) return null;
  const first = lead.sentAt[1];
  const template = EMAIL_TEMPLATES.find((t) => t.step === pending);
  if (!first || !template) return { step: pending, dueAt: null, overdue: false };
  const dueAt = new Date(first.getTime() + template.dayOffset * 24 * 60 * 60 * 1000);
  return { step: pending, dueAt, overdue: dueAt.getTime() < Date.now() };
}

export async function listLeads(opts: { q?: string; stage?: LeadStage | null } = {}): Promise<Lead[]> {
  const snap = await getDb().collection(LEADS).orderBy("updatedAt", "desc").limit(500).get();
  const q = opts.q?.trim().toLowerCase() ?? "";
  return snap.docs
    .map(leadFrom)
    .filter((l) => l.archivedAt === null)
    .filter((l) => (opts.stage ? l.stage === opts.stage : true))
    .filter((l) =>
      q ? [l.firstName, l.lastName, l.company, l.email, l.title, l.source].some((v) => v?.toLowerCase().includes(q)) : true,
    );
}

export async function getLead(id: string): Promise<Lead | null> {
  const snap = await getDb().collection(LEADS).doc(id).get();
  if (!snap.exists) return null;
  const lead = leadFrom(snap);
  return lead.archivedAt ? null : lead;
}

export async function createLead(input: LeadInput, ownerId: string): Promise<string> {
  const now = FieldValue.serverTimestamp();
  const ref = await getDb()
    .collection(LEADS)
    .add({ ...input, stage: "new", sentAt: { 1: null, 2: null, 3: null }, clientId: null, ownerId, archivedAt: null, createdAt: now, updatedAt: now });
  return ref.id;
}

/** Bulk import: each row becomes a lead, and its note (when it brings one) the lead's first note. */
export async function createLeads(rows: ImportRow[], ownerId: string): Promise<number> {
  const db = getDb();
  const now = FieldValue.serverTimestamp();
  // a batch takes 500 writes; a row is at most two
  for (let i = 0; i < rows.length; i += 200) {
    const batch = db.batch();
    for (const { note, ...input } of rows.slice(i, i + 200)) {
      const ref = db.collection(LEADS).doc();
      batch.create(ref, { ...input, stage: "new", sentAt: { 1: null, 2: null, 3: null }, clientId: null, ownerId, archivedAt: null, createdAt: now, updatedAt: now });
      if (note) batch.create(ref.collection(LEAD_NOTES).doc(), { authorId: ownerId, body: note, createdAt: now, updatedAt: now });
    }
    await batch.commit();
  }
  return rows.length;
}

/** Emails of every active lead, lowercased, so an import can skip the ones we already have. */
export async function listLeadEmails(): Promise<string[]> {
  const snap = await getDb().collection(LEADS).select("email", "archivedAt").limit(5000).get();
  return snap.docs
    .filter((d) => !d.get("archivedAt"))
    .map((d) => str(d.get("email")))
    .filter((e): e is string => e !== null)
    .map((e) => e.toLowerCase());
}

export async function updateLead(id: string, input: LeadInput): Promise<void> {
  await getDb()
    .collection(LEADS)
    .doc(id)
    .update({ ...input, updatedAt: FieldValue.serverTimestamp() });
}

export async function archiveLead(id: string): Promise<void> {
  await getDb()
    .collection(LEADS)
    .doc(id)
    .update({ archivedAt: FieldValue.serverTimestamp(), updatedAt: FieldValue.serverTimestamp() });
}

/** Records that an email went out. The stage follows the sequence unless the lead already answered. */
export async function markEmailSent(id: string, step: EmailStep, sent: boolean): Promise<void> {
  const db = getDb();
  const ref = db.collection(LEADS).doc(id);
  await db.runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    if (!snap.exists) return;
    const lead = leadFrom(snap);
    const sentAt = { ...lead.sentAt, [step]: sent ? new Date() : null };
    let stage = lead.stage;
    if (!OUTCOME_STAGES.includes(stage)) {
      const last = ([3, 2, 1] as EmailStep[]).find((s) => sentAt[s] !== null);
      stage = last ? (`email${last}` as LeadStage) : "new";
    }
    tx.update(ref, { sentAt, stage, updatedAt: FieldValue.serverTimestamp() });
  });
}

/**
 * Sets the stage by hand. A meeting on the calendar (or a win) sends the lead
 * to Clients on its own; won and lost then follow through on the client's status.
 */
export async function setLeadStage(id: string, stage: LeadStage, userId: string): Promise<{ clientId: string | null }> {
  const db = getDb();
  const ref = db.collection(LEADS).doc(id);
  await ref.update({ stage, updatedAt: FieldValue.serverTimestamp() });
  let clientId = str((await ref.get()).get("clientId"));
  if ((stage === "meeting" || stage === "won") && !clientId) clientId = await convertLeadToClient(id, userId);
  if (clientId && (stage === "won" || stage === "lost")) {
    await db
      .collection(COLLECTIONS.clients)
      .doc(clientId)
      .update({ status: stage === "won" ? "active" : "lost", updatedAt: FieldValue.serverTimestamp() });
  }
  return { clientId };
}

/** The pinned note the client starts with: who the contact is and what was sent. */
function outreachSummary(lead: Lead): string {
  const contact = [leadName(lead), lead.title].filter(Boolean).join(", ") + (lead.email ? ` (${lead.email})` : "");
  const sent = ([1, 2, 3] as EmailStep[])
    .filter((s) => lead.sentAt[s])
    .map((s) => `Email ${s} on ${formatDate(lead.sentAt[s])}`);
  return [
    "Came in as a lead.",
    `Contact: ${contact}`,
    lead.source ? `Source: ${lead.source}` : null,
    `Emails sent: ${sent.length ? sent.join(", ") : "none"}`,
  ]
    .filter(Boolean)
    .join("\n");
}

/**
 * Sends a lead to Clients: creates the client (with its presentation) from the
 * lead's data, copies the lead's notes over, pins a summary of the outreach,
 * and links both records. Running it twice returns the same client.
 */
export async function convertLeadToClient(leadId: string, userId: string): Promise<string> {
  const db = getDb();
  const ref = db.collection(LEADS).doc(leadId);
  const snap = await ref.get();
  if (!snap.exists) throw new Error("Lead not found");
  const lead = leadFrom(snap);
  if (lead.clientId) return lead.clientId;

  const { clientId } = await createClient(
    {
      name: lead.company,
      companyName: lead.company,
      industry: null,
      website: lead.website,
      email: lead.email,
      phone: null,
      country: null,
      timezone: null,
      status: lead.stage === "won" ? "active" : "prospect",
    },
    lead.ownerId || userId,
    leadId,
  );

  const clientNotes = db.collection(COLLECTIONS.clients).doc(clientId).collection(COLLECTIONS.clientNotes);
  const notes = await ref.collection(LEAD_NOTES).orderBy("createdAt", "asc").get();
  const now = FieldValue.serverTimestamp();
  const batch = db.batch();
  batch.create(clientNotes.doc(), { authorId: userId, body: outreachSummary(lead), pinned: true, createdAt: now, updatedAt: now });
  for (const n of notes.docs) {
    batch.create(clientNotes.doc(), {
      authorId: String(n.get("authorId") ?? userId),
      body: String(n.get("body") ?? ""),
      pinned: false,
      createdAt: n.get("createdAt") ?? now,
      updatedAt: n.get("updatedAt") ?? n.get("createdAt") ?? now,
    });
  }
  batch.update(ref, { clientId, updatedAt: now });
  await batch.commit();
  return clientId;
}

export async function listLeadNotes(leadId: string): Promise<LeadNote[]> {
  const db = getDb();
  const snap = await db.collection(LEADS).doc(leadId).collection(LEAD_NOTES).orderBy("createdAt", "desc").limit(100).get();
  const authorIds = [...new Set(snap.docs.map((n) => String(n.get("authorId") ?? "")))].filter(Boolean);
  const authors = new Map<string, string>();
  await Promise.all(
    authorIds.map(async (uid) => {
      const u = await db.collection(COLLECTIONS.users).doc(uid).get();
      const name = u.get("name");
      authors.set(uid, typeof name === "string" && name ? name : String(u.get("email") ?? "Purple"));
    }),
  );
  return snap.docs.map((n) => ({
    id: n.id,
    authorId: String(n.get("authorId") ?? ""),
    authorName: authors.get(String(n.get("authorId") ?? "")) ?? "Purple",
    body: String(n.get("body") ?? ""),
    createdAt: toDate(n.get("createdAt")),
  }));
}

export async function addLeadNote(leadId: string, authorId: string, body: string): Promise<void> {
  const db = getDb();
  const now = FieldValue.serverTimestamp();
  const ref = db.collection(LEADS).doc(leadId);
  const batch = db.batch();
  batch.create(ref.collection(LEAD_NOTES).doc(), { authorId, body, createdAt: now, updatedAt: now });
  batch.update(ref, { updatedAt: now });
  await batch.commit();
}
