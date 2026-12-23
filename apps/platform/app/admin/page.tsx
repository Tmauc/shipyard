import { getSession } from "@shipyard/auth";
import { getPlatformDb } from "@shipyard/db/client";
import { tenants } from "@shipyard/db/platform";
import { desc, eq, sql } from "drizzle-orm";
import type { Tenant } from "@shipyard/db/platform";
import { redirect } from "next/navigation";

export const dynamic = "force-dynamic";

const statusColors: Record<string, string> = {
  active: "bg-emerald-950/60 text-emerald-400 border-emerald-800/40",
  provisioning: "bg-amber-950/60 text-amber-400 border-amber-800/40",
  deploying: "bg-blue-950/60 text-blue-400 border-blue-800/40",
  suspended: "bg-red-950/60 text-red-400 border-red-800/40",
  cancelled: "bg-zinc-800 text-zinc-400 border-zinc-700",
  failed: "bg-red-950/60 text-red-400 border-red-800/40",
};

export default async function AdminDashboard() {
  const secret = process.env.JWT_SECRET;
  if (!secret) throw new Error("JWT_SECRET is required");

  const session = await getSession(secret);
  if (!session || session.role !== "super_admin") {
    redirect("/login");
  }

  const db = getPlatformDb();

  // Stats
  const [totalResult] = await db.select({ count: sql<number>`count(*)` }).from(tenants);
  const [activeResult] = await db.select({ count: sql<number>`count(*)` }).from(tenants).where(eq(tenants.status, "active"));
  const [provResult] = await db.select({ count: sql<number>`count(*)` }).from(tenants).where(eq(tenants.status, "provisioning"));
  const [suspResult] = await db.select({ count: sql<number>`count(*)` }).from(tenants).where(eq(tenants.status, "suspended"));

  const stats = [
    { label: "Total tenants", value: totalResult.count, color: "text-text-primary" },
    { label: "Active", value: activeResult.count, color: "text-emerald-400" },
    { label: "Provisioning", value: provResult.count, color: "text-amber-400" },
    { label: "Suspended", value: suspResult.count, color: "text-red-400" },
  ];

  // All tenants
  const allTenants = await db
    .select()
    .from(tenants)
    .orderBy(desc(tenants.createdAt))
    .limit(100);

  const activeTenants = allTenants.filter((t) => !["cancelled", "failed"].includes(t.status));
  const inactiveTenants = allTenants.filter((t) => ["cancelled", "failed"].includes(t.status));

  return (
    <div className="space-y-8">
      {/* Stats grid */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {stats.map((stat) => (
          <div
            key={stat.label}
            className="bg-surface-1/30 border border-border/40 rounded-xl p-5"
          >
            <p className="text-[11px] font-medium text-text-dim uppercase tracking-widest mb-2">
              {stat.label}
            </p>
            <p className={`font-display text-3xl font-bold ${stat.color}`}>
              {stat.value}
            </p>
          </div>
        ))}
      </div>

      {/* Active tenants table */}
      <div className="bg-surface-1/20 border border-border/40 rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-border/40">
          <h2 className="text-sm font-semibold text-text-primary">Active Tenants</h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-border/40">
                <th className="px-6 py-3 text-left text-[11px] font-medium text-text-dim uppercase tracking-widest">Slug</th>
                <th className="px-6 py-3 text-left text-[11px] font-medium text-text-dim uppercase tracking-widest">Email</th>
                <th className="px-6 py-3 text-left text-[11px] font-medium text-text-dim uppercase tracking-widest">Plan</th>
                <th className="px-6 py-3 text-left text-[11px] font-medium text-text-dim uppercase tracking-widest">Status</th>
                <th className="px-6 py-3 text-left text-[11px] font-medium text-text-dim uppercase tracking-widest">Created</th>
                <th className="px-6 py-3 text-right text-[11px] font-medium text-text-dim uppercase tracking-widest">Actions</th>
              </tr>
            </thead>
            <tbody>
              {activeTenants.map((tenant) => (
                <TenantRow key={tenant.id} tenant={tenant} />
              ))}
              {activeTenants.length === 0 && (
                <tr>
                  <td colSpan={6} className="px-6 py-12 text-center text-text-dim text-sm">
                    No tenants yet. They&apos;ll appear here after the first checkout.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Inactive tenants */}
      {inactiveTenants.length > 0 && (
        <details className="bg-surface-1/10 border border-border/30 rounded-xl overflow-hidden">
          <summary className="px-6 py-4 cursor-pointer text-sm font-medium text-text-muted hover:text-text-secondary transition-colors">
            Inactive tenants ({inactiveTenants.length})
          </summary>
          <div className="overflow-x-auto border-t border-border/30">
            <table className="w-full text-sm">
              <tbody>
                {inactiveTenants.map((tenant) => (
                  <TenantRow key={tenant.id} tenant={tenant} />
                ))}
              </tbody>
            </table>
          </div>
        </details>
      )}
    </div>
  );
}

function TenantRow({ tenant }: { tenant: Tenant }) {
  const created = new Date(tenant.createdAt).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });

  return (
    <tr className="border-b border-border/20 hover:bg-surface-1/30 transition-colors">
      <td className="px-6 py-3">
        <span className="font-mono text-xs text-text-secondary">{tenant.slug}</span>
      </td>
      <td className="px-6 py-3 text-text-muted">{tenant.email}</td>
      <td className="px-6 py-3">
        <span className="text-xs font-medium text-text-secondary uppercase">{tenant.plan}</span>
      </td>
      <td className="px-6 py-3">
        <span
          className={`inline-flex items-center px-2 py-0.5 rounded-md text-[10px] font-medium border uppercase tracking-wider ${
            statusColors[tenant.status] || statusColors.active
          }`}
        >
          {tenant.status}
        </span>
      </td>
      <td className="px-6 py-3 text-text-dim text-xs">{created}</td>
      <td className="px-6 py-3 text-right">
        <div className="flex items-center justify-end gap-2">
          {tenant.siteUrl && (
            <a
              href={tenant.siteUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="text-[11px] text-text-dim hover:text-accent transition-colors"
            >
              Visit
            </a>
          )}
          {tenant.vercelProjectId && (
            <a
              href={`https://vercel.com/project/${tenant.vercelProjectId}`}
              target="_blank"
              rel="noopener noreferrer"
              className="text-[11px] text-text-dim hover:text-accent transition-colors"
            >
              Vercel
            </a>
          )}
        </div>
      </td>
    </tr>
  );
}
