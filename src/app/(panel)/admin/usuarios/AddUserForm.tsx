"use client";

import { useActionState } from "react";
import { addUser, type ActionState } from "./actions";

export function AddUserForm() {
  const [state, action, pending] = useActionState<ActionState, FormData>(addUser, null);

  return (
    <form action={action} className="flex flex-col gap-3 sm:flex-row sm:items-end">
      <label className="flex flex-1 flex-col gap-1 text-sm font-medium text-ink">
        Email
        <input
          name="email"
          type="email"
          required
          placeholder="name@gowithpurple.com"
          className="rounded-xl border border-purple-t1 bg-paper px-4 py-2.5 font-normal outline-none focus-visible:ring-2 focus-visible:ring-purple"
        />
      </label>
      <label className="flex flex-col gap-1 text-sm font-medium text-ink">
        Role
        <select
          name="role"
          defaultValue="sales"
          className="rounded-xl border border-purple-t1 bg-paper px-4 py-2.5 font-normal outline-none focus-visible:ring-2 focus-visible:ring-purple"
        >
          <option value="sales">Sales</option>
          <option value="admin">Admin</option>
          <option value="viewer">Viewer</option>
        </select>
      </label>
      <button
        type="submit"
        disabled={pending}
        className="rounded-xl bg-purple px-5 py-2.5 font-extrabold text-paper hover:bg-purple-deep disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-purple"
      >
        {pending ? "Adding..." : "Give access"}
      </button>
      {state ? (
        <p role="status" className={`text-sm sm:basis-full ${state.ok ? "text-purple" : "text-red-700"}`}>
          {state.message}
        </p>
      ) : null}
    </form>
  );
}
