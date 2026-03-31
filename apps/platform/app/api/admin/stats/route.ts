import { NextResponse } from "next/server";
import { getPlatformDb } from "@shipyard/db/client";
import { tenants } from "@shipyard/db/platform";
import { getSession } from "@shipyard/auth";
import { eq, sql } from "drizzle-orm";

export async function GET() {
  const secret = process.env.JWT_SECRET;
  if (!secret) return NextResponse.json({ error: "Server error" }, { status: 500 });

  const session = await getSession(secret);
  if (!session || session.role !== "super_admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const db = getPlatformDb();

  const [total] = await db.select({ count: sql<number>`count(*)` }).from(tenants);
  const [active] = await db
    .select({ count: sql<number>`count(*)` })
    .from(tenants)
    .where(eq(tenants.status, "active"));
  const [suspended] = await db
    .select({ count: sql<number>`count(*)` })
    .from(tenants)
    .where(eq(tenants.status, "suspended"));

  const planBreakdown = await db
    .select({
      plan: tenants.plan,
      count: sql<number>`count(*)`,
    })
    .from(tenants)
    .groupBy(tenants.plan);

  return NextResponse.json({
    totalTenants: total.count,
    activeTenants: active.count,
    suspendedTenants: suspended.count,
    planBreakdown: Object.fromEntries(
      planBreakdown.map((p) => [p.plan, p.count])
    ),
  });
}
