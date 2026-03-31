import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@lib/db";
import { config } from "@shipyard/db/tenant";
import { eq } from "drizzle-orm";

export async function GET(req: NextRequest) {
  const key = new URL(req.url).searchParams.get("key");
  const db = getDb();

  if (key) {
    const result = await db.select().from(config).where(eq(config.key, key)).limit(1);
    return NextResponse.json(result[0] || { key, value: null });
  }

  const all = await db.select().from(config);
  const configMap: Record<string, unknown> = {};
  for (const row of all) {
    try {
      configMap[row.key] = JSON.parse(row.value);
    } catch {
      configMap[row.key] = row.value;
    }
  }
  return NextResponse.json(configMap);
}

export async function PATCH(req: NextRequest) {
  const { key, value } = await req.json();
  if (!key || value === undefined) {
    return NextResponse.json({ error: "key and value required" }, { status: 400 });
  }

  const db = getDb();
  const now = new Date().toISOString();

  // Upsert
  const existing = await db.select().from(config).where(eq(config.key, key)).limit(1);
  if (existing.length > 0) {
    await db
      .update(config)
      .set({ value: typeof value === "string" ? value : JSON.stringify(value), updatedAt: now })
      .where(eq(config.key, key));
  } else {
    await db.insert(config).values({
      key,
      value: typeof value === "string" ? value : JSON.stringify(value),
      updatedAt: now,
    });
  }

  return NextResponse.json({ ok: true });
}
