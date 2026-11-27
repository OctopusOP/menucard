import { requireAdmin } from "@/lib/server/auth";
import { db } from "@/lib/server/db";
import { setStaffActive, setStaffRole } from "../actions";
import ConfirmButton from "@/app/components/ConfirmButton";
import { CreateStaffForm, ResetPasswordForm } from "./StaffForms";

export default async function StaffPage() {
  const me = await requireAdmin();
  // Explicit columns: password_hash never leaves the server.
  const { data: staff } = await db
    .from("staff")
    .select("id, username, display_name, role, is_active, created_at")
    .order("is_active", { ascending: false })
    .order("username");

  return (
    <div className="max-w-4xl">
      <h1 className="mb-4 text-xl font-semibold">Staff accounts</h1>

      <details className="card mb-6">
        <summary className="cursor-pointer font-medium">Add a staff account</summary>
        <div className="mt-4"><CreateStaffForm /></div>
      </details>

      <div className="card p-0">
        <div className="hidden grid-cols-[1.5fr_0.7fr_0.7fr_2fr] gap-4 border-b border-stone-100 bg-stone-50 px-4 py-2 text-sm font-medium text-stone-500 md:grid">
          <span>Name</span><span>Role</span><span>Status</span><span>Actions</span>
        </div>
        <ul className="divide-y divide-stone-100">
          {(staff ?? []).map((s) => {
            const self = s.id === me.id;
            return (
              <li key={s.id} className="grid gap-3 px-4 py-3 text-sm md:grid-cols-[1.5fr_0.7fr_0.7fr_2fr] md:items-start md:gap-4">
                <div className="flex items-start justify-between gap-3 md:block">
                  <div className="min-w-0">
                    <p className="truncate font-medium">{s.display_name}{self && " (you)"}</p>
                    <p className="truncate text-stone-500">{s.username}</p>
                  </div>
                  {/* Role + status inline on phones */}
                  <div className="flex shrink-0 gap-1.5 md:hidden">
                    <Badge>{s.role}</Badge>
                    {!s.is_active && <Badge tone="red">disabled</Badge>}
                  </div>
                </div>
                <span className="hidden capitalize md:block">{s.role}</span>
                <span className="hidden md:block">
                  {s.is_active ? "Active" : <span className="text-red-600">Disabled</span>}
                </span>
                <div>
                  {self ? (
                    <span className="text-stone-400">Manage under “Your account”</span>
                  ) : (
                    <div className="flex flex-wrap items-start gap-2">
                      <form action={setStaffRole}>
                        <input type="hidden" name="staffId" value={s.id} />
                        <input type="hidden" name="role" value={s.role === "admin" ? "staff" : "admin"} />
                        <ConfirmButton className="btn-secondary"
                          message={s.role === "admin" ? `Remove admin rights from ${s.username}?` : `Make ${s.username} an admin? Admins can manage staff, menu and tables.`}>
                          {s.role === "admin" ? "Make staff" : "Make admin"}
                        </ConfirmButton>
                      </form>
                      <form action={setStaffActive}>
                        <input type="hidden" name="staffId" value={s.id} />
                        <input type="hidden" name="active" value={String(!s.is_active)} />
                        <ConfirmButton className={s.is_active ? "btn-danger" : "btn-primary"}
                          message={s.is_active ? `Disable ${s.username}? They'll be signed out right away.` : `Re-enable ${s.username}?`}>
                          {s.is_active ? "Disable" : "Enable"}
                        </ConfirmButton>
                      </form>
                      <ResetPasswordForm staffId={s.id} username={s.username} />
                    </div>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      </div>
      <p className="mt-3 text-xs text-stone-500">
        The last active admin can&apos;t be disabled or demoted, so the cafe can&apos;t be locked out.
      </p>
    </div>
  );
}

function Badge({ children, tone }) {
  return (
    <span className={`rounded-full px-2 py-0.5 text-xs capitalize ${tone === "red" ? "bg-red-100 text-red-700" : "bg-stone-100 text-stone-600"}`}>
      {children}
    </span>
  );
}
