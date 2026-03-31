import { NextRequest, NextResponse } from "next/server";
import { getPlatformDb } from "@shipyard/db/client";
import { tenants } from "@shipyard/db/platform";
import { getSession } from "@shipyard/auth";
import { eq } from "drizzle-orm";

export async function POST(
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

  await db
    .update(tenants)
    .set({ status: "suspended", updatedAt: new Date().toISOString() })
    .where(eq(tenants.slug, slug));

  return NextResponse.json({ status: "suspended" });
}
