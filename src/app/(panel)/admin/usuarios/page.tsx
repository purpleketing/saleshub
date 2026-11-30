import { COLLECTIONS, parseRole, toDate } from "@/lib/data/collections";
import { requireRole } from "@/lib/dal";
import { getDb } from "@/lib/firebase/server";
import { setUserActive, setUserRole } from "./actions";
import { AddUserForm } from "./AddUserForm";

export const metadata = { title: "Users | Purple Pitch" };

const dateFormat = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", year: "numeric" });

export default async function UsersPage() {
  const admin = await requireRole("admin");
  const db = getDb();

  // A handful of users: read them all and sort in memory, no composite index needed.
  const [usersSnap, accountsSnap] = await Promise.all([
    db.collection(COLLECTIONS.users).get(),
    db.collection(COLLECTIONS.accounts).select("userId").get(),
  ]);
  const signedInOnce = new Set(accountsSnap.docs.map((d) => String(d.get("userId"))));

  const users = usersSnap.docs
    .map((d) => {
      const name = d.get("name");
      return {
        id: d.id,
        email: String(d.get("email")),
        name: typeof name === "string" ? name : null,
        role: parseRole(d.get("role")),
        active: d.get("active") === true,
        createdAt: toDate(d.get("createdAt")),
        linked: signedInOnce.has(d.id),
      };
    })
    .sort((a, b) => Number(b.active) - Number(a.active) || (a.createdAt?.getTime() ?? 0) - (b.createdAt?.getTime() ?? 0));

  return (
    <div>
      <h1 className="text-3xl font-extrabold text-purple">Users.</h1>
      <p className="mt-2 text-ink/70">
        Only people on this list can sign in. Add their email before they try Google sign-in.
      </p>

      <section className="mt-8 rounded-2xl bg-paper p-6 ring-1 ring-purple-t1">
        <h2 className="mb-4 font-extrabold text-ink">Give someone access</h2>
        <AddUserForm />
      </section>

      <section className="mt-8 overflow-x-auto rounded-2xl bg-paper ring-1 ring-purple-t1">
        <table className="w-full min-w-[640px] text-left text-sm">
          <thead className="border-b border-purple-t1 text-ink/60">
            <tr>
              <th className="px-6 py-3 font-medium">Person</th>
              <th className="px-6 py-3 font-medium">Role</th>
              <th className="px-6 py-3 font-medium">Status</th>
              <th className="px-6 py-3 font-medium">Added</th>
              <th className="px-6 py-3" />
            </tr>
          </thead>
          <tbody>
            {users.map((u) => {
              const isSelf = u.id === admin.id;
              return (
                <tr key={u.id} className="border-b border-mist last:border-0">
                  <td className="px-6 py-4">
                    <div className="font-medium text-ink">{u.name ?? u.email}</div>
                    {u.name ? <div className="text-ink/60">{u.email}</div> : null}
                  </td>
                  <td className="px-6 py-4">
                    <form action={setUserRole} className="flex items-center gap-2">
                      <input type="hidden" name="id" value={u.id} />
                      <select
                        name="role"
                        defaultValue={u.role}
                        disabled={isSelf}
                        aria-label={`Role for ${u.email}`}
                        className="rounded-lg border border-purple-t1 bg-paper px-2 py-1 disabled:opacity-60"
                      >
                        <option value="admin">Admin</option>
                        <option value="sales">Sales</option>
                        <option value="viewer">Viewer</option>
                      </select>
                      {isSelf ? null : (
                        <button type="submit" className="rounded-lg px-2 py-1 text-purple hover:bg-mist">
                          Save
                        </button>
                      )}
                    </form>
                  </td>
                  <td className="px-6 py-4">
                    {!u.active ? (
                      <span className="text-ink/50">No access</span>
                    ) : u.linked ? (
                      <span className="text-purple">Active</span>
                    ) : (
                      <span className="text-ink/70">Invited, not signed in yet</span>
                    )}
                  </td>
                  <td className="px-6 py-4 text-ink/60">{u.createdAt ? dateFormat.format(u.createdAt) : "Unknown"}</td>
                  <td className="px-6 py-4 text-right">
                    {isSelf ? (
                      <span className="text-ink/40">You</span>
                    ) : (
                      <form action={setUserActive}>
                        <input type="hidden" name="id" value={u.id} />
                        <input type="hidden" name="active" value={u.active ? "false" : "true"} />
                        <button type="submit" className="rounded-lg px-3 py-1 font-medium text-purple hover:bg-mist">
                          {u.active ? "Remove access" : "Restore access"}
                        </button>
                      </form>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </section>
    </div>
  );
}
