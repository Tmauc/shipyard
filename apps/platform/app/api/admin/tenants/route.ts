import { NextRequest, NextResponse } from "next/server";
import { getPlatformDb } from "@shipyard/db/client";
import { tenants } from "@shipyard/db/platform";
import { getSession } from "@shipyard/auth";
import { and, desc, eq, like, or, sql } from "drizzle-orm";

export async function GET(req: NextRequest) {
  const secret = process.env.JWT_SECRET;
  if (!secret) return NextResponse.json({ error: "Server error" }, { status: 500 });

  const session = await getSession(secret);
  if (!session || session.role !== "super_admin") {
    return NextResponse.json(
      { error: "Unauthorized", code: "UNAUTHORIZED" },
      { status: 401 }
    );
  }

  const url = new URL(req.url);
  const rawPage = Number.parseInt(url.searchParams.get("page") || "1", 10);
  const rawLimit = Number.parseInt(url.searchParams.get("limit") || "20", 10);
  const page = Number.isFinite(rawPage) ? Math.min(10_000, Math.max(1, rawPage)) : 1;
  const limit = Number.isFinite(rawLimit) ? Math.min(100, Math.max(1, rawLimit)) : 20;
  const status = url.searchParams.get("status");
  const plan = url.searchParams.get("plan");
  const q = url.searchParams.get("q");

  const db = getPlatformDb();

  // Apply filters
  const conditions = [];
  if (status) conditions.push(eq(tenants.status, status));
  if (plan) conditions.push(eq(tenants.plan, plan));
  if (q) {
    conditions.push(
      or(
        like(tenants.slug, `%${q}%`),
        like(tenants.email, `%${q}%`)
      )!
    );
  }
  const whereClause = conditions.length > 0 ? and(...conditions) : undefined;

  // Get total count
  const countResult = await db
    .select({ count: sql<number>`count(*)` })
    .from(tenants)
    .where(whereClause);
  const total = countResult[0]?.count || 0;

  // Get paginated results
  const results = await db
    .select()
    .from(tenants)
    .where(whereClause)
    .orderBy(desc(tenants.createdAt))
    .limit(limit)
    .offset((page - 1) * limit);

  return NextResponse.json({
    tenants: results,
    total,
    page,
    limit,
  });
}
