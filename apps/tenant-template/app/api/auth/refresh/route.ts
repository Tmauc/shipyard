import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { getDb } from "@lib/db";
import { users, refreshTokens } from "@shipyard/db/tenant";
import { signAccessToken, generateRefreshToken, hashToken } from "@shipyard/auth";
import { eq, and, isNull } from "drizzle-orm";

export async function POST() {
  const cookieStore = await cookies();
  const rawRefresh = cookieStore.get("shipyard_refresh")?.value;

  if (!rawRefresh) {
    return NextResponse.json({ error: "No refresh token" }, { status: 401 });
  }

  const tokenHash = await hashToken(rawRefresh);
  const db = getDb();

  // Find valid token
  const found = await db
    .select()
    .from(refreshTokens)
    .where(and(eq(refreshTokens.tokenHash, tokenHash), isNull(refreshTokens.revokedAt)))
    .limit(1);

  if (found.length === 0) {
    return NextResponse.json({ error: "Invalid refresh token" }, { status: 401 });
  }

  const token = found[0];
  if (new Date(token.expiresAt) < new Date()) {
    return NextResponse.json({ error: "Refresh token expired" }, { status: 401 });
  }

  // Get user
  const userResult = await db
    .select()
    .from(users)
    .where(eq(users.id, token.userId))
    .limit(1);

  if (userResult.length === 0) {
    return NextResponse.json({ error: "User not found" }, { status: 401 });
  }

  const user = userResult[0];
  const secret = process.env.JWT_SECRET!;

  // Rotate: revoke old, create new
  await db
    .update(refreshTokens)
    .set({ revokedAt: new Date().toISOString() })
    .where(eq(refreshTokens.id, token.id));

  const newRawRefresh = generateRefreshToken();
  const newRefreshHash = await hashToken(newRawRefresh);

  await db.insert(refreshTokens).values({
    id: crypto.randomUUID(),
    userId: user.id,
    tokenHash: newRefreshHash,
    expiresAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString(),
    createdAt: new Date().toISOString(),
  });

  const accessToken = await signAccessToken(
    {
      sub: user.id,
      role: user.role,
      email: user.email,
      tenantSlug: process.env.TENANT_SLUG,
    },
    secret,
    "15m"
  );

  // Set new cookies
  cookieStore.set("shipyard_access", accessToken, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    maxAge: 15 * 60,
    path: "/",
  });
  cookieStore.set("shipyard_refresh", newRawRefresh, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    maxAge: 30 * 24 * 60 * 60,
    path: "/",
  });

  return NextResponse.json({ accessToken });
}
