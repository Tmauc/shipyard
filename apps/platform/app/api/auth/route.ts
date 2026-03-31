import { NextRequest, NextResponse } from "next/server";
import { getPlatformDb } from "@shipyard/db/client";
import { platformUsers } from "@shipyard/db/platform";
import { verifyPassword, signAccessToken, setAccessCookie } from "@shipyard/auth";
import { rateLimit } from "@lib/rate-limit";
import { eq } from "drizzle-orm";

export async function POST(req: NextRequest) {
  const ip = req.headers.get("x-forwarded-for") || "unknown";
  const { success } = rateLimit({ key: `auth:${ip}`, limit: 10, windowMs: 15 * 60_000 });
  if (!success) {
    return NextResponse.json(
      { error: "Too many login attempts", code: "RATE_LIMITED" },
      { status: 429, headers: { "Retry-After": "900" } }
    );
  }

  const { email, password } = await req.json();
  if (!email || !password) {
    return NextResponse.json(
      { error: "Email and password required", code: "VALIDATION_ERROR" },
      { status: 400 }
    );
  }

  const db = getPlatformDb();
  const users = await db
    .select()
    .from(platformUsers)
    .where(eq(platformUsers.email, email))
    .limit(1);

  if (users.length === 0) {
    return NextResponse.json(
      { error: "Invalid credentials", code: "UNAUTHORIZED" },
      { status: 401 }
    );
  }

  const user = users[0];
  const valid = await verifyPassword(password, user.passwordHash);
  if (!valid) {
    return NextResponse.json(
      { error: "Invalid credentials", code: "UNAUTHORIZED" },
      { status: 401 }
    );
  }

  const secret = process.env.JWT_SECRET;
  if (!secret) throw new Error("JWT_SECRET is required");

  const accessToken = await signAccessToken(
    { sub: user.id, role: user.role, email: user.email },
    secret,
    "7d"
  );

  await setAccessCookie(accessToken, { maxAge: 7 * 24 * 60 * 60 });

  return NextResponse.json({
    user: { id: user.id, email: user.email, role: user.role },
    accessToken,
  });
}
