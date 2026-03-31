import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@lib/db";
import { users } from "@shipyard/db/tenant";
import { verifyPassword, signAccessToken, generateRefreshToken, hashToken } from "@shipyard/auth";
import { refreshTokens } from "@shipyard/db/tenant";
import { eq } from "drizzle-orm";
import { cookies } from "next/headers";

export async function POST(req: NextRequest) {
  const { email, password } = await req.json();
  if (!email || !password) {
    return NextResponse.json({ error: "Email and password required" }, { status: 400 });
  }

  const db = getDb();
  const found = await db.select().from(users).where(eq(users.email, email)).limit(1);
  if (found.length === 0) {
    return NextResponse.json({ error: "Invalid credentials" }, { status: 401 });
  }

  const user = found[0];
  const valid = await verifyPassword(password, user.passwordHash);
  if (!valid) {
    return NextResponse.json({ error: "Invalid credentials" }, { status: 401 });
  }

  const secret = process.env.JWT_SECRET;
  if (!secret) throw new Error("JWT_SECRET required");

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

  // Create refresh token
  const rawRefresh = generateRefreshToken();
  const refreshHash = await hashToken(rawRefresh);

  await db.insert(refreshTokens).values({
    id: crypto.randomUUID(),
    userId: user.id,
    tokenHash: refreshHash,
    expiresAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString(),
    createdAt: new Date().toISOString(),
  });

  // Update last login
  await db
    .update(users)
    .set({ lastLogin: new Date().toISOString(), updatedAt: new Date().toISOString() })
    .where(eq(users.id, user.id));

  // Set cookies
  const cookieStore = await cookies();
  cookieStore.set("shipyard_access", accessToken, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    maxAge: 15 * 60,
    path: "/",
  });
  cookieStore.set("shipyard_refresh", rawRefresh, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    maxAge: 30 * 24 * 60 * 60,
    path: "/",
  });

  return NextResponse.json({
    user: { id: user.id, email: user.email, role: user.role },
    accessToken,
  });
}
