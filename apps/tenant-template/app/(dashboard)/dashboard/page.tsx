import { getTranslations } from "next-intl/server";
import { getDb } from "@lib/db";
import { users, auditLog } from "@shipyard/db/tenant";
import { sql, eq } from "drizzle-orm";
import { requireAuth } from "@lib/session";

export const dynamic = "force-dynamic";

export default async function DashboardPage() {
  const session = await requireAuth();
  const t = await getTranslations("dashboard");
  const db = getDb();

  const [totalUsers] = await db.select({ count: sql<number>`count(*)` }).from(users);
  const [verifiedUsers] = await db
    .select({ count: sql<number>`count(*)` })
    .from(users)
    .where(eq(users.isVerified, true));
  const [auditCount] = await db.select({ count: sql<number>`count(*)` }).from(auditLog);

  const stats = [
    { label: t("totalUsers"), value: totalUsers.count },
    { label: t("activeUsers"), value: verifiedUsers.count },
    { label: t("auditEvents"), value: auditCount.count },
  ];

  return (
    <div className="max-w-5xl">
      <div className="mb-8">
        <h1 className="text-xl font-semibold">{t("title")}</h1>
        <p className="text-sm text-text-muted mt-1">
          {t("welcome")}, {session.email}
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        {stats.map((stat) => (
          <div
            key={stat.label}
            className="bg-surface-1/30 border border-border/40 rounded-xl p-5"
          >
            <p className="text-[11px] font-medium text-text-dim uppercase tracking-widest mb-2">
              {stat.label}
            </p>
            <p className="text-2xl font-bold text-text-primary font-mono">
              {stat.value}
            </p>
          </div>
        ))}
      </div>
    </div>
  );
}
