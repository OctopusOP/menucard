import { requireAdmin } from "@/lib/server/auth";
import { db } from "@/lib/server/db";

export default async function AuditPage() {
  await requireAdmin();
  const { data: rows } = await db
    .from("audit_log")
    .select("id, action, details, ip, created_at, staff:staff_id (username)")
    .order("created_at", { ascending: false })
    .limit(300);

  return (
    <div>
      <h1 className="mb-1 text-xl font-semibold">Audit log</h1>
      <p className="mb-4 text-sm text-stone-500">Latest 300 staff and admin actions. Scroll sideways on small screens.</p>
      <div className="card overflow-x-auto p-0">
        <table className="w-full min-w-[720px] text-sm">
          <thead className="bg-stone-50 text-left text-stone-500">
            <tr>
              <th className="px-4 py-2 font-medium">When</th>
              <th className="px-4 py-2 font-medium">Who</th>
              <th className="px-4 py-2 font-medium">Action</th>
              <th className="px-4 py-2 font-medium">Details</th>
              <th className="px-4 py-2 font-medium">IP</th>
            </tr>
          </thead>
          <tbody>
            {(rows ?? []).map((r) => (
              <tr key={r.id} className="border-t border-stone-100 align-top">
                <td className="whitespace-nowrap px-4 py-2">{new Date(r.created_at).toLocaleString("en-IN")}</td>
                <td className="px-4 py-2">{r.staff?.username ?? "—"}</td>
                <td className="px-4 py-2 font-mono text-xs">{r.action}</td>
                <td className="max-w-md px-4 py-2 font-mono text-xs text-stone-600 break-all">
                  {JSON.stringify(r.details)}
                </td>
                <td className="px-4 py-2 text-xs text-stone-500">{r.ip}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
