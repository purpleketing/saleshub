"use client";

import Link from "next/link";
import { useActionState } from "react";
import type { Lead } from "@/lib/data/leads";
import { createLeadAction, updateLeadAction, type ActionState } from "./actions";

const field =
  "rounded-xl border border-purple-t1 bg-paper px-4 py-2.5 font-normal outline-none focus-visible:ring-2 focus-visible:ring-purple";
const label = "flex flex-col gap-1 text-sm font-medium text-ink";

/** One form for creating and editing a lead. Editing carries the id in a hidden field. */
export function LeadForm({ lead }: { lead?: Lead }) {
  const [state, action, pending] = useActionState<ActionState, FormData>(lead ? updateLeadAction : createLeadAction, null);

  return (
    <form action={action} className="grid gap-5 md:grid-cols-2">
      {lead ? <input type="hidden" name="id" value={lead.id} /> : null}

      <label className={label}>
        First name
        <input name="firstName" maxLength={60} defaultValue={lead?.firstName ?? ""} placeholder="Maria" className={field} />
      </label>
      <label className={label}>
        Last name
        <input name="lastName" maxLength={60} defaultValue={lead?.lastName ?? ""} className={field} />
      </label>

      <label className={label}>
        Company
        <input name="company" required maxLength={120} defaultValue={lead?.company ?? ""} placeholder="Stay Conmigo" className={field} />
      </label>
      <label className={label}>
        Title
        <input name="title" maxLength={80} defaultValue={lead?.title ?? ""} placeholder="Owner" className={field} />
      </label>

      <label className={label}>
        Email
        <input name="email" type="email" defaultValue={lead?.email ?? ""} className={field} />
      </label>
      <label className={label}>
        Website
        <input name="website" maxLength={200} defaultValue={lead?.website ?? ""} className={field} />
      </label>

      <label className={label}>
        Source
        <input name="source" maxLength={80} defaultValue={lead?.source ?? ""} placeholder="LinkedIn, referral, event" className={field} />
      </label>
      <label className={label}>
        Emails signed by
        <input name="sender" required maxLength={60} defaultValue={lead?.sender ?? "Alex"} className={field} />
      </label>

      <div className="flex flex-wrap items-center gap-3 md:col-span-2">
        <button
          type="submit"
          disabled={pending}
          className="rounded-xl bg-purple px-5 py-2.5 font-extrabold text-paper hover:bg-purple-deep disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-purple"
        >
          {pending ? "Saving..." : lead ? "Save changes" : "Create lead"}
        </button>
        <Link href={lead ? `/leads/${lead.id}` : "/leads"} className="rounded-xl px-4 py-2.5 text-sm font-medium text-purple hover:bg-mist">
          Cancel
        </Link>
        {state && !state.ok ? (
          <p role="alert" className="text-sm text-red-700">
            {state.message}
          </p>
        ) : null}
      </div>
    </form>
  );
}
