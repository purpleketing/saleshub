import "server-only";
import { FieldValue, type DocumentSnapshot } from "firebase-admin/firestore";
import { COLLECTIONS, toDate, type ClientStatus, type PresentationStatus } from "@/lib/data/collections";
import { deckContent } from "@/lib/deck/content";
import { defaultOverrides, type Overrides } from "@/lib/deck/types";
import { getDb } from "@/lib/firebase/server";

/**
 * Clients and their presentation. Every client owns one presentation, created
 * with the client, so there is always something to open. Nothing is
 * hard-deleted: archiving sets `archivedAt`.
 *
 * This light version shares its Firestore collections with the full Sales Hub
 * (`../purple-pitch`). It shows fewer fields, so it must never write the ones
 * it does not show: see `updateClientBasics`.
 */

const CLIENT_STATUSES: ClientStatus[] = ["prospect", "active", "lost", "paused"];

export interface Client {
  id: string;
  name: string;
  companyName: string | null;
  email: string | null;
  status: ClientStatus;
  ownerId: string;
  archivedAt: Date | null;
  createdAt: Date | null;
  updatedAt: Date | null;
}

/** The three fields the light form asks for. */
export interface ClientInput {
  name: string;
  companyName: string | null;
  email: string | null;
}

/** A client plus the id of the presentation to open, for the list. */
export interface ClientRow extends Client {
  presentationId: string | null;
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
    email: str(d.email),
    status: CLIENT_STATUSES.includes(d.status) ? (d.status as ClientStatus) : "prospect",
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

/**
 * Active clients, newest change first, each with its presentation. Search is
 * done in memory and the presentations come in one read: both lists are small.
 */
export async function listClients(opts: { q?: string } = {}): Promise<ClientRow[]> {
  const db = getDb();
  const [clientSnap, presentationSnap] = await Promise.all([
    db.collection(COLLECTIONS.clients).orderBy("updatedAt", "desc").limit(400).get(),
    db.collection(COLLECTIONS.presentations).select("clientId", "archivedAt", "updatedAt").limit(1000).get(),
  ]);

  // newest live presentation per client
  const byClient = new Map<string, { id: string; at: number }>();
  for (const p of presentationSnap.docs) {
    if (toDate(p.get("archivedAt")) !== null) continue;
    const clientId = String(p.get("clientId") ?? "");
    const at = toDate(p.get("updatedAt"))?.getTime() ?? 0;
    const current = byClient.get(clientId);
    if (!current || at > current.at) byClient.set(clientId, { id: p.id, at });
  }

  const q = opts.q?.trim().toLowerCase() ?? "";
  return clientSnap.docs
    .map(clientFrom)
    .filter((c) => c.archivedAt === null)
    .filter((c) => (q ? [c.name, c.companyName, c.email].some((v) => v?.toLowerCase().includes(q)) : true))
    .map((c) => ({ ...c, presentationId: byClient.get(c.id)?.id ?? null }));
}

export async function getClient(id: string): Promise<Client | null> {
  const snap = await getDb().collection(COLLECTIONS.clients).doc(id).get();
  if (!snap.exists) return null;
  const client = clientFrom(snap);
  return client.archivedAt ? null : client;
}

/**
 * Creates the client and its presentation together. The document carries every
 * field the full Sales Hub expects, empty, so both apps read it the same way.
 */
export async function createClient(input: ClientInput, ownerId: string): Promise<{ clientId: string; presentationId: string }> {
  const db = getDb();
  const clientRef = db.collection(COLLECTIONS.clients).doc();
  const presentationRef = db.collection(COLLECTIONS.presentations).doc();
  const now = FieldValue.serverTimestamp();
  const batch = db.batch();
  batch.create(clientRef, {
    ...input,
    industry: null,
    website: null,
    phone: null,
    country: null,
    timezone: null,
    status: "prospect",
    logoUrl: null,
    leadId: null,
    ownerId,
    archivedAt: null,
    createdAt: now,
    updatedAt: now,
  });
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

/**
 * Saves only the three fields this version shows. Industry, phone, status and
 * the rest may have been filled in the full Sales Hub and are left untouched.
 *
 * A rename also follows through to the presentation, but only where it still
 * carried the old name: a name someone typed by hand in the editor stays.
 */
export async function updateClientBasics(id: string, input: ClientInput): Promise<void> {
  const db = getDb();
  const clientRef = db.collection(COLLECTIONS.clients).doc(id);
  const [clientSnap, presentationSnap] = await Promise.all([
    clientRef.get(),
    db.collection(COLLECTIONS.presentations).where("clientId", "==", id).get(),
  ]);
  const oldName = String(clientSnap.get("name") ?? "");
  const now = FieldValue.serverTimestamp();
  const batch = db.batch();
  batch.update(clientRef, { name: input.name, companyName: input.companyName, email: input.email, updatedAt: now });

  if (oldName && oldName !== input.name) {
    for (const p of presentationSnap.docs) {
      const changes: Record<string, unknown> = {};
      if (p.get("overrides.client.displayName") === oldName) changes["overrides.client.displayName"] = input.name;
      if (p.get("title") === `${oldName} pitch`) changes.title = `${input.name} pitch`;
      if (Object.keys(changes).length) batch.update(p.ref, { ...changes, updatedAt: now });
    }
  }
  await batch.commit();
}

export async function archiveClient(id: string): Promise<void> {
  await getDb()
    .collection(COLLECTIONS.clients)
    .doc(id)
    .update({ archivedAt: FieldValue.serverTimestamp(), updatedAt: FieldValue.serverTimestamp() });
}

/** The client's live presentations, newest change first. In practice there is one. */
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

/** Records that the presentation was opened in presentation mode. */
export async function markPresented(id: string): Promise<void> {
  await getDb()
    .collection(COLLECTIONS.presentations)
    .doc(id)
    .update({ status: "presented", lastPresentedAt: FieldValue.serverTimestamp() });
}
