import { NextResponse } from "next/server";
import { getDb } from "@lib/db";
import { config } from "@shipyard/db/tenant";
import { sql } from "drizzle-orm";

const startTime = Date.now();

export async function GET() {
  let dbStatus = "ok";

  try {
    const db = getDb();
    await db.select({ count: sql<number>`1` }).from(config).limit(1);
  } catch {
    dbStatus = "unreachable";
  }

  const status = dbStatus === "ok" ? "ok" : "error";
  const statusCode = status === "ok" ? 200 : 503;

  return NextResponse.json(
    {
      status,
      db: dbStatus,
      version: "1.0.0",
      slug: process.env.TENANT_SLUG || "unknown",
      uptime: Math.floor((Date.now() - startTime) / 1000),
    },
    { status: statusCode }
  );
}
