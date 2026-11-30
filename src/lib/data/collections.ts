import { Timestamp } from "firebase-admin/firestore";

/**
 * Firestore data model (spec section 5).
 *
 * Firestore has no schema, so this file is the schema: collection names and
 * the shape of every document. Relations are stored as ids. Client notes live
 * in the subcollection clients/{clientId}/notes. The Auth.js collections
 * (accounts, sessions, verificationTokens) are written by @auth/firebase-adapter
 * with its default naming, and the users collection is shared with it.
 *
 * No `server-only` here: the seed script imports it too.
 */

export const COLLECTIONS = {
  users: "users",
  accounts: "accounts",
  sessions: "sessions",
  verificationTokens: "verificationTokens",
  clients: "clients",
  clientNotes: "notes", // subcollection of clients/{clientId}
  presentations: "presentations",
  presentationViews: "presentationViews",
  pdfExports: "pdfExports",
  shareLinks: "shareLinks",
  deckTemplates: "deckTemplates", // doc id is the version number, which keeps versions unique
} as const;

export const ROLES = ["admin", "sales", "viewer"] as const;
export type Role = (typeof ROLES)[number];

export function parseRole(value: unknown): Role {
  return ROLES.includes(value as Role) ? (value as Role) : "viewer";
}

/** Firestore returns Timestamps; the adapter and our code work with Dates. */
export function toDate(value: unknown): Date | null {
  if (value instanceof Timestamp) return value.toDate();
  if (value instanceof Date) return value;
  return null;
}

/** users/{id}. Shared with Auth.js: it reads email, name, image and emailVerified. */
export interface UserDoc {
  email: string; // always lowercase, unique by application logic
  name: string | null;
  image: string | null;
  emailVerified: Date | null;
  role: Role;
  active: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export type ClientStatus = "prospect" | "active" | "lost" | "paused";

/** clients/{id} */
export interface ClientDoc {
  name: string;
  companyName: string | null;
  industry: string | null;
  website: string | null;
  email: string | null;
  phone: string | null;
  country: string | null;
  timezone: string | null;
  logoUrl: string | null;
  leadId: string | null; // set when the client came in through the leads sequence
  status: ClientStatus;
  ownerId: string;
  archivedAt: Date | null; // soft delete, nothing is hard-deleted
  createdAt: Date;
  updatedAt: Date;
}

/** clients/{clientId}/notes/{id} */
export interface ClientNoteDoc {
  authorId: string;
  body: string;
  pinned: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export type PresentationStatus = "draft" | "ready" | "presented";

/** presentations/{id}. Stores only the overrides diff over the template (spec 6). */
export interface PresentationDoc {
  clientId: string;
  title: string;
  templateVersion: number;
  overrides: Record<string, unknown>;
  status: PresentationStatus;
  lastPresentedAt: Date | null;
  createdById: string;
  archivedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

/** presentationViews/{id} */
export interface PresentationViewDoc {
  presentationId: string;
  slideId: string;
  enteredAt: Date;
  durationMs: number;
  viewerType: "internal" | "shared";
  createdAt: Date;
  updatedAt: Date;
}

/** pdfExports/{id}. snapshot freezes the overrides used, so a sent PDF stays auditable. */
export interface PdfExportDoc {
  presentationId: string;
  clientId: string;
  fileUrl: string;
  fileSize: number;
  snapshot: Record<string, unknown>;
  createdById: string;
  sentAt: Date | null;
  sentTo: string | null;
  createdAt: Date;
  updatedAt: Date;
}

/** shareLinks/{id}. Phase 5, optional. */
export interface ShareLinkDoc {
  presentationId: string;
  token: string;
  expiresAt: Date;
  revoked: boolean;
  openedCount: number;
  createdAt: Date;
  updatedAt: Date;
}

/** deckTemplates/{version} */
export interface DeckTemplateDoc {
  version: number;
  content: Record<string, unknown>;
  publishedAt: Date | null;
  createdById: string;
  createdAt: Date;
  updatedAt: Date;
}
