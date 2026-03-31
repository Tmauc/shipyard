import { requireAuth } from "@lib/session";
import { DashboardNav } from "./components/DashboardNav";

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await requireAuth();

  return (
    <div className="min-h-screen flex">
      {/* Sidebar */}
      <DashboardNav role={session.role} email={session.email || ""} />

      {/* Main content */}
      <main className="flex-1 min-w-0 p-8">
        {children}
      </main>
    </div>
  );
}
