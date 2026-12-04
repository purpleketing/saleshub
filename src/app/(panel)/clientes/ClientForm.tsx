"use client";

import Link from "next/link";
import { useActionState } from "react";
import type { Client } from "@/lib/data/clients";
import { createClientAction, updateClientAction, type ActionState } from "./actions";

const field =
  "rounded-xl border border-purple-t1 bg-paper px-4 py-2.5 font-normal outline-none focus-visible:ring-2 focus-visible:ring-purple";
const label = "flex flex-col gap-1 text-sm font-medium text-ink";

/** One short form for creating and editing. Editing carries the id in a hidden field. */
export function ClientForm({ client }: { client?: Client }) {
  const [state, action, pending] = useActionState<ActionState, FormData>(
    client ? updateClientAction : createClientAction,
    null,
  );

  return (
    <form action={action} className="grid gap-5">
      {client ? <input type="hidden" name="id" value={client.id} /> : null}

      <label className={label}>
        Client name
        <input name="name" required maxLength={80} defaultValue={client?.name ?? ""} placeholder="Stay Conmigo" className={field} />
      </label>

      <label className={label}>
        Company
        <input name="companyName" maxLength={120} defaultValue={client?.companyName ?? ""} className={field} />
      </label>

      <label className={label}>
        Email
        <input name="email" type="email" defaultValue={client?.email ?? ""} className={field} />
      </label>

      <div className="flex flex-wrap items-center gap-3">
        <button
          type="submit"
          disabled={pending}
          className="rounded-xl bg-purple px-5 py-2.5 font-extrabold text-paper hover:bg-purple-deep disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-purple"
        >
          {pending ? "Saving..." : client ? "Save changes" : "Create client"}
        </button>
        <Link href={client ? `/clientes/${client.id}` : "/clientes"} className="rounded-xl px-4 py-2.5 text-sm font-medium text-purple hover:bg-mist">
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
