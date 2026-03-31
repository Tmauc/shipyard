import { NextRequest, NextResponse } from "next/server";
import { getPlatformDb } from "@shipyard/db/client";
import { tenants, provisioningLogs } from "@shipyard/db/platform";
import { getSession } from "@shipyard/auth";
import { eq, desc } from "drizzle-orm";

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ slug: string }> }
) {
  const secret = process.env.JWT_SECRET;
  if (!secret) return NextResponse.json({ error: "Server error" }, { status: 500 });

  const session = await getSession(secret);
  if (!session || session.role !== "super_admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { slug } = await params;
  const db = getPlatformDb();

  const tenant = await db
    .select()
    .from(tenants)
    .where(eq(tenants.slug, slug))
    .limit(1);

  if (tenant.length === 0) {
    return NextResponse.json({ error: "Tenant not found" }, { status: 404 });
  }

  const logs = await db
    .select()
    .from(provisioningLogs)
    .where(eq(provisioningLogs.tenantId, tenant[0].id))
    .orderBy(desc(provisioningLogs.createdAt));

  return NextResponse.json({
    ...tenant[0],
    provisioningLog: logs,
  });
}
