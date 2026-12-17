import { getSession } from "@shipyard/auth";
import Link from "next/link";
import { redirect } from "next/navigation";

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const secret = process.env.JWT_SECRET;
  if (!secret) throw new Error("JWT_SECRET is required");

  const session = await getSession(secret);
  if (!session || session.role !== "super_admin") {
    redirect("/login");
  }

  return (
    <div className="min-h-screen bg-surface-0">
      {/* Admin header */}
      <header className="sticky top-0 z-40 border-b border-border-subtle bg-surface-0/90 backdrop-blur-xl">
        <div className="mx-auto max-w-7xl px-6 h-14 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Link href="/" className="flex items-center gap-2">
              <div className="w-6 h-6 rounded-md bg-accent flex items-center justify-center">
                <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2.5">
                  <path d="M12 2L2 7l10 5 10-5-10-5z" />
                  <path d="M2 17l10 5 10-5" />
                  <path d="M2 12l10 5 10-5" />
                </svg>
              </div>
              <span className="font-display text-sm font-bold">Shipyard</span>
            </Link>
            <span className="text-text-dim">/</span>
            <span className="text-xs font-medium text-text-muted uppercase tracking-wider">Admin</span>
          </div>

          <div className="flex items-center gap-4">
            <span className="text-xs text-text-dim font-mono">{session.email}</span>
            <form action="/api/auth/logout" method="POST">
              <button className="text-xs text-text-muted hover:text-text-primary transition-colors">
                Logout
              </button>
            </form>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-6 py-8">
        {children}
      </main>
    </div>
  );
}
