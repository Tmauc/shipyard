"use client";

import { useTranslations } from "next-intl";
import { usePathname } from "next/navigation";

const navItems = [
  {
    key: "dashboard",
    href: "/dashboard",
    icon: (
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
        <rect x="3" y="3" width="7" height="7" rx="1" />
        <rect x="14" y="3" width="7" height="7" rx="1" />
        <rect x="3" y="14" width="7" height="7" rx="1" />
        <rect x="14" y="14" width="7" height="7" rx="1" />
      </svg>
    ),
  },
  {
    key: "users",
    href: "/dashboard/users",
    icon: (
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
        <path d="M17 21v-2a4 4 0 00-4-4H5a4 4 0 00-4 4v2" />
        <circle cx="9" cy="7" r="4" />
        <path d="M23 21v-2a4 4 0 00-3-3.87" />
        <path d="M16 3.13a4 4 0 010 7.75" />
      </svg>
    ),
    adminOnly: true,
  },
  {
    key: "settings",
    href: "/dashboard/settings",
    icon: (
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
        <circle cx="12" cy="12" r="3" />
        <path d="M19.4 15a1.65 1.65 0 00.33 1.82l.06.06a2 2 0 010 2.83 2 2 0 01-2.83 0l-.06-.06a1.65 1.65 0 00-1.82-.33 1.65 1.65 0 00-1 1.51V21a2 2 0 01-4 0v-.09A1.65 1.65 0 009 19.4a1.65 1.65 0 00-1.82.33l-.06.06a2 2 0 01-2.83 0 2 2 0 010-2.83l.06-.06A1.65 1.65 0 004.68 15a1.65 1.65 0 00-1.51-1H3a2 2 0 010-4h.09A1.65 1.65 0 004.6 9a1.65 1.65 0 00-.33-1.82l-.06-.06a2 2 0 012.83-2.83l.06.06A1.65 1.65 0 009 4.68a1.65 1.65 0 001-1.51V3a2 2 0 014 0v.09a1.65 1.65 0 001 1.51 1.65 1.65 0 001.82-.33l.06-.06a2 2 0 012.83 2.83l-.06.06A1.65 1.65 0 0019.4 9a1.65 1.65 0 001.51 1H21a2 2 0 010 4h-.09a1.65 1.65 0 00-1.51 1z" />
      </svg>
    ),
    adminOnly: true,
  },
  {
    key: "auditLog",
    href: "/dashboard/audit",
    icon: (
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
        <path d="M14 2H6a2 2 0 00-2 2v16a2 2 0 002 2h12a2 2 0 002-2V8z" />
        <path d="M14 2v6h6" />
        <path d="M16 13H8M16 17H8M10 9H8" />
      </svg>
    ),
    adminOnly: true,
  },
];

export function DashboardNav({ role, email }: { role: string; email: string }) {
  const t = useTranslations("nav");
  const pathname = usePathname();

  async function handleLogout() {
    await fetch("/api/auth/logout", { method: "POST" });
    window.location.assign("/login");
  }

  return (
    <aside className="w-56 shrink-0 border-r border-border-subtle bg-surface-0 flex flex-col">
      {/* Logo */}
      <div className="px-5 h-14 flex items-center border-b border-border-subtle">
        <span className="text-sm font-semibold text-text-primary tracking-tight">
          {process.env.NEXT_PUBLIC_APP_NAME || "Workspace"}
        </span>
      </div>

      {/* Nav items */}
      <nav className="flex-1 px-3 py-4 space-y-1">
        {navItems
          .filter((item) => !item.adminOnly || role === "admin")
          .map((item) => {
            const active = pathname === item.href || pathname.startsWith(item.href + "/");
            return (
              <a
                key={item.key}
                href={item.href}
                className={`flex items-center gap-3 px-3 py-2 rounded-lg text-sm transition-colors ${
                  active
                    ? "bg-surface-2 text-text-primary"
                    : "text-text-muted hover:text-text-secondary hover:bg-surface-1/50"
                }`}
              >
                <span className={active ? "text-accent" : ""}>{item.icon}</span>
                {t(item.key)}
              </a>
            );
          })}
      </nav>

      {/* User footer */}
      <div className="px-4 py-3 border-t border-border-subtle">
        <p className="text-xs text-text-dim truncate">{email}</p>
        <button
          type="button"
          onClick={handleLogout}
          className="text-[11px] text-text-dim hover:text-text-muted transition-colors mt-1 inline-block cursor-pointer"
        >
          {t("dashboard") === "Dashboard" ? "Sign out" : "Se déconnecter"}
        </button>
      </div>
    </aside>
  );
}
