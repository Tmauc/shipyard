import { getDb } from "@lib/db";
import { auditLog } from "@shipyard/db/tenant";
import { desc } from "drizzle-orm";
import { requireAdmin } from "@lib/session";

export const dynamic = "force-dynamic";

export default async function AuditLogPage() {
  await requireAdmin();
  const db = getDb();

  const logs = await db
    .select()
    .from(auditLog)
    .orderBy(desc(auditLog.createdAt))
    .limit(100);

  return (
    <div className="max-w-5xl">
      <h1 className="text-xl font-semibold mb-8">Audit Log</h1>

      <div className="bg-surface-1/20 border border-border/40 rounded-xl overflow-hidden">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-border/40">
              <th className="px-6 py-3 text-left text-[11px] font-medium text-text-dim uppercase tracking-widest">Action</th>
              <th className="px-6 py-3 text-left text-[11px] font-medium text-text-dim uppercase tracking-widest">Target</th>
              <th className="px-6 py-3 text-left text-[11px] font-medium text-text-dim uppercase tracking-widest">IP</th>
              <th className="px-6 py-3 text-left text-[11px] font-medium text-text-dim uppercase tracking-widest">Time</th>
            </tr>
          </thead>
          <tbody>
            {logs.map((log) => (
              <tr key={log.id} className="border-b border-border/20 hover:bg-surface-1/30 transition-colors">
                <td className="px-6 py-3">
                  <span className="text-xs font-mono text-text-secondary">{log.action}</span>
                </td>
                <td className="px-6 py-3 text-text-muted text-xs">{log.target || "—"}</td>
                <td className="px-6 py-3 text-text-dim text-xs font-mono">{log.ipAddress || "—"}</td>
                <td className="px-6 py-3 text-text-dim text-xs">
                  {new Date(log.createdAt).toLocaleString()}
                </td>
              </tr>
            ))}
            {logs.length === 0 && (
              <tr>
                <td colSpan={4} className="px-6 py-12 text-center text-text-dim text-sm">
                  No audit events yet.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
