import { getTranslations } from "next-intl/server";
import { getDb } from "@lib/db";
import { users } from "@shipyard/db/tenant";
import { desc } from "drizzle-orm";
import { requireAdmin } from "@lib/session";

export const dynamic = "force-dynamic";

const roleColors: Record<string, string> = {
  admin: "bg-amber-950/60 text-amber-400 border-amber-800/40",
  member: "bg-blue-950/60 text-blue-400 border-blue-800/40",
  viewer: "bg-zinc-800 text-zinc-400 border-zinc-700",
};

export default async function UsersPage() {
  await requireAdmin();
  const t = await getTranslations("users");
  const db = getDb();

  const allUsers = await db.select().from(users).orderBy(desc(users.createdAt));

  return (
    <div className="max-w-5xl">
      <div className="flex items-center justify-between mb-8">
        <h1 className="text-xl font-semibold">{t("title")}</h1>
        <a
          href="/dashboard/users/invite"
          className="text-sm font-medium bg-zinc-50 text-zinc-950 px-4 py-2 rounded-lg hover:bg-white transition-colors"
        >
          {t("invite")}
        </a>
      </div>

      <div className="bg-surface-1/20 border border-border/40 rounded-xl overflow-hidden">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-border/40">
              <th className="px-6 py-3 text-left text-[11px] font-medium text-text-dim uppercase tracking-widest">{t("email")}</th>
              <th className="px-6 py-3 text-left text-[11px] font-medium text-text-dim uppercase tracking-widest">{t("role")}</th>
              <th className="px-6 py-3 text-left text-[11px] font-medium text-text-dim uppercase tracking-widest">{t("status")}</th>
              <th className="px-6 py-3 text-left text-[11px] font-medium text-text-dim uppercase tracking-widest">{t("lastLogin")}</th>
            </tr>
          </thead>
          <tbody>
            {allUsers.map((user) => (
              <tr key={user.id} className="border-b border-border/20 hover:bg-surface-1/30 transition-colors">
                <td className="px-6 py-3 text-text-secondary">{user.email}</td>
                <td className="px-6 py-3">
                  <span className={`inline-flex items-center px-2 py-0.5 rounded-md text-[10px] font-medium border uppercase tracking-wider ${roleColors[user.role] || roleColors.member}`}>
                    {user.role}
                  </span>
                </td>
                <td className="px-6 py-3">
                  <span className={`inline-flex items-center gap-1.5 text-xs ${user.isVerified ? "text-emerald-400" : "text-text-dim"}`}>
                    <span className={`w-1.5 h-1.5 rounded-full ${user.isVerified ? "bg-emerald-400" : "bg-zinc-600"}`} />
                    {user.isVerified ? "Active" : "Pending"}
                  </span>
                </td>
                <td className="px-6 py-3 text-text-dim text-xs font-mono">
                  {user.lastLogin
                    ? new Date(user.lastLogin).toLocaleDateString()
                    : "—"}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
