import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@lib/db";
import { config } from "@shipyard/db/tenant";
import { withAdmin } from "@lib/session";
import { eq } from "drizzle-orm";

const ALLOWED_PATCH_KEYS = new Set(["branding"]);

export const GET = withAdmin(async (req: NextRequest) => {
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
});

export const PATCH = withAdmin(async (req: NextRequest) => {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const { key, value } = (body ?? {}) as Record<string, unknown>;
  if (typeof key !== "string" || !ALLOWED_PATCH_KEYS.has(key) || value === undefined) {
    return NextResponse.json({ error: "Valid key and value required" }, { status: 400 });
  }

  const db = getDb();
  const now = new Date().toISOString();
  const serialized = typeof value === "string" ? value : JSON.stringify(value);

  // Upsert
  const existing = await db.select().from(config).where(eq(config.key, key)).limit(1);
  if (existing.length > 0) {
    await db
      .update(config)
      .set({ value: serialized, updatedAt: now })
      .where(eq(config.key, key));
  } else {
    await db.insert(config).values({
      key,
      value: serialized,
      updatedAt: now,
    });
  }

  return NextResponse.json({ ok: true });
});
