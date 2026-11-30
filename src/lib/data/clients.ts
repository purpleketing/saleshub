import "server-only";
import { FieldValue, type DocumentSnapshot } from "firebase-admin/firestore";
import { COLLECTIONS, toDate, type ClientStatus, type PresentationStatus } from "@/lib/data/collections";
import { deckContent } from "@/lib/deck/content";
import { defaultOverrides, type Overrides } from "@/lib/deck/types";
import { getDb } from "@/lib/firebase/server";

/**
 * Clients and their presentations. Every client owns at least one
 * presentation, created with the client, so the seller always has something
 * to open. Nothing is hard-deleted: archiving sets `archivedAt`.
 */

export const CLIENT_STATUSES: ClientStatus[] = ["prospect", "active", "lost", "paused"];

export interface Client {
  id: string;
  name: string;
  companyName: string | null;
  industry: string | null;
  website: string | null;
  email: string | null;
  phone: string | null;
  country: string | null;
  timezone: string | null;
  status: ClientStatus;
  leadId: string | null;
  ownerId: string;
  archivedAt: Date | null;
  createdAt: Date | null;
  updatedAt: Date | null;
}

export interface ClientInput {
  name: string;
  companyName: string | null;
  industry: string | null;
  website: string | null;
  email: string | null;
  phone: string | null;
  country: string | null;
  timezone: string | null;
  status: ClientStatus;
}

export interface ClientNote {
  id: string;
  authorId: string;
  authorName: string;
  body: string;
  pinned: boolean;
  createdAt: Date | null;
}

export interface Presentation {
  id: string;
  clientId: string;
  title: string;
  templateVersion: number;
  overrides: Record<string, unknown>;
  status: PresentationStatus;
  lastPresentedAt: Date | null;
  createdById: string;
  archivedAt: Date | null;
  createdAt: Date | null;
  updatedAt: Date | null;
}

const str = (v: unknown): string | null => (typeof v === "string" && v.length > 0 ? v : null);

function clientFrom(snap: DocumentSnapshot): Client {
  const d = snap.data() ?? {};
  return {
    id: snap.id,
    name: String(d.name ?? ""),
    companyName: str(d.companyName),
    industry: str(d.industry),
    website: str(d.website),
    email: str(d.email),
    phone: str(d.phone),
    country: str(d.country),
    timezone: str(d.timezone),
    status: CLIENT_STATUSES.includes(d.status) ? (d.status as ClientStatus) : "prospect",
    leadId: str(d.leadId),
    ownerId: String(d.ownerId ?? ""),
    archivedAt: toDate(d.archivedAt),
    createdAt: toDate(d.createdAt),
    updatedAt: toDate(d.updatedAt),
  };
}

function presentationFrom(snap: DocumentSnapshot): Presentation {
  const d = snap.data() ?? {};
  return {
    id: snap.id,
    clientId: String(d.clientId ?? ""),
    title: String(d.title ?? ""),
    templateVersion: Number(d.templateVersion ?? deckContent.version),
    overrides: (d.overrides ?? {}) as Record<string, unknown>,
    status: (["draft", "ready", "presented"] as const).includes(d.status) ? (d.status as PresentationStatus) : "draft",
    lastPresentedAt: toDate(d.lastPresentedAt),
    createdById: String(d.createdById ?? ""),
    archivedAt: toDate(d.archivedAt),
    createdAt: toDate(d.createdAt),
    updatedAt: toDate(d.updatedAt),
  };
}

/** Active clients, newest change first. Search is done in memory: the list is small. */
export async function listClients(opts: { q?: string; status?: ClientStatus | null; limit?: number } = {}): Promise<Client[]> {
  const snap = await getDb().collection(COLLECTIONS.clients).orderBy("updatedAt", "desc").limit(400).get();
  const q = opts.q?.trim().toLowerCase() ?? "";
  const rows = snap.docs
    .map(clientFrom)
    .filter((c) => c.archivedAt === null)
    .filter((c) => (opts.status ? c.status === opts.status : true))
    .filter((c) =>
      q ? [c.name, c.companyName, c.email, c.industry, c.country].some((v) => v?.toLowerCase().includes(q)) : true,
    );
  return opts.limit ? rows.slice(0, opts.limit) : rows;
}

export async function getClient(id: string): Promise<Client | null> {
  const snap = await getDb().collection(COLLECTIONS.clients).doc(id).get();
  if (!snap.exists) return null;
  const client = clientFrom(snap);
  return client.archivedAt ? null : client;
}

/** Creates the client and its first presentation together. `leadId` links back to the lead it came from. */
export async function createClient(
  input: ClientInput,
  ownerId: string,
  leadId: string | null = null,
): Promise<{ clientId: string; presentationId: string }> {
  const db = getDb();
  const clientRef = db.collection(COLLECTIONS.clients).doc();
  const presentationRef = db.collection(COLLECTIONS.presentations).doc();
  const now = FieldValue.serverTimestamp();
  const batch = db.batch();
  batch.create(clientRef, { ...input, logoUrl: null, leadId, ownerId, archivedAt: null, createdAt: now, updatedAt: now });
  batch.create(presentationRef, {
    clientId: clientRef.id,
    title: `${input.name} pitch`,
    templateVersion: deckContent.version,
    overrides: { ...defaultOverrides, client: { displayName: input.name, logoUrl: null } },
    status: "draft",
    lastPresentedAt: null,
    createdById: ownerId,
    archivedAt: null,
    createdAt: now,
    updatedAt: now,
  });
  await batch.commit();
  return { clientId: clientRef.id, presentationId: presentationRef.id };
}

export async function updateClient(id: string, input: ClientInput): Promise<void> {
  await getDb()
    .collection(COLLECTIONS.clients)
    .doc(id)
    .update({ ...input, updatedAt: FieldValue.serverTimestamp() });
}

export async function archiveClient(id: string): Promise<void> {
  await getDb()
    .collection(COLLECTIONS.clients)
    .doc(id)
    .update({ archivedAt: FieldValue.serverTimestamp(), updatedAt: FieldValue.serverTimestamp() });
}

export async function listNotes(clientId: string): Promise<ClientNote[]> {
  const db = getDb();
  const snap = await db
    .collection(COLLECTIONS.clients)
    .doc(clientId)
    .collection(COLLECTIONS.clientNotes)
    .orderBy("createdAt", "desc")
    .limit(100)
    .get();
  const authorIds = [...new Set(snap.docs.map((n) => String(n.get("authorId") ?? "")))].filter(Boolean);
  const authors = new Map<string, string>();
  await Promise.all(
    authorIds.map(async (id) => {
      const u = await db.collection(COLLECTIONS.users).doc(id).get();
      const name = u.get("name");
      authors.set(id, typeof name === "string" && name ? name : String(u.get("email") ?? "Purple"));
    }),
  );
  const notes = snap.docs.map((n) => ({
    id: n.id,
    authorId: String(n.get("authorId") ?? ""),
    authorName: authors.get(String(n.get("authorId") ?? "")) ?? "Purple",
    body: String(n.get("body") ?? ""),
    pinned: n.get("pinned") === true,
    createdAt: toDate(n.get("createdAt")),
  }));
  // pinned first, then newest
  return notes.sort((a, b) => Number(b.pinned) - Number(a.pinned));
}

export async function addNote(clientId: string, authorId: string, body: string): Promise<void> {
  const db = getDb();
  const now = FieldValue.serverTimestamp();
  const clientRef = db.collection(COLLECTIONS.clients).doc(clientId);
  const batch = db.batch();
  batch.create(clientRef.collection(COLLECTIONS.clientNotes).doc(), { authorId, body, pinned: false, createdAt: now, updatedAt: now });
  batch.update(clientRef, { updatedAt: now });
  await batch.commit();
}

export async function listPresentations(clientId: string): Promise<Presentation[]> {
  const snap = await getDb().collection(COLLECTIONS.presentations).where("clientId", "==", clientId).get();
  return snap.docs
    .map(presentationFrom)
    .filter((p) => p.archivedAt === null)
    .sort((a, b) => (b.updatedAt?.getTime() ?? 0) - (a.updatedAt?.getTime() ?? 0));
}

export async function getPresentation(id: string): Promise<Presentation | null> {
  const snap = await getDb().collection(COLLECTIONS.presentations).doc(id).get();
  if (!snap.exists) return null;
  const p = presentationFrom(snap);
  return p.archivedAt ? null : p;
}

export async function savePresentationOverrides(id: string, overrides: Overrides): Promise<void> {
  const db = getDb();
  const ref = db.collection(COLLECTIONS.presentations).doc(id);
  const snap = await ref.get();
  const now = FieldValue.serverTimestamp();
  const batch = db.batch();
  batch.update(ref, { overrides, templateVersion: deckContent.version, updatedAt: now });
  const clientId = snap.get("clientId");
  if (typeof clientId === "string" && clientId) batch.update(db.collection(COLLECTIONS.clients).doc(clientId), { updatedAt: now });
  await batch.commit();
}

/** Records that the deck was opened in presentation mode. */
export async function markPresented(id: string): Promise<void> {
  await getDb()
    .collection(COLLECTIONS.presentations)
    .doc(id)
    .update({ status: "presented", lastPresentedAt: FieldValue.serverTimestamp() });
}
